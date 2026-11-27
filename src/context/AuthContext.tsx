import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { apiFetch, setApiToken } from '../lib/api';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  canUseFirestoreForCurrentUser,
  syncPrivateProfileToFirestore,
} from '../lib/firestoreSync';
import type { StudentProfile, UserAccount } from '../types/scholarship';

interface AuthContextValue {
  user: UserAccount | null;
  profile: StudentProfile | null;
  loading: boolean;
  adminClaimAvailable: boolean;
  theme: 'light' | 'dark';
  language: 'en' | 'kn';
  toggleTheme: () => void;
  setLanguage: (lang: 'en' | 'kn') => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ verificationPreviewCode?: string }>;
  verifyEmailCode: (code: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  setProfile: (profile: StudentProfile) => void;
  claimAdminAccess: (passcode: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [profile, setProfileState] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminClaimAvailable, setAdminClaimAvailable] = useState(false);
  const [authMode, setAuthMode] = useState<'none' | 'firebase' | 'custom'>('none');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [language, setLanguageState] = useState<'en' | 'kn'>('en');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const data = await apiFetch<{
        user: UserAccount;
        profile: StudentProfile;
        adminClaimAvailable: boolean;
      }>('/api/auth/me');
      setUser(data.user);
      setProfileState(data.profile);
      setAdminClaimAvailable(data.adminClaimAvailable);
      const nextLang = data.user.preferredLanguage === 'kn' ? 'kn' : 'en';
      if (data.user.preferredLanguage === 'kn' || data.user.preferredLanguage === 'en') {
        setLanguageState(nextLang);
      }
      if (canUseFirestoreForCurrentUser()) {
        void syncPrivateProfileToFirestore({
          email: data.user.email,
          fullName: data.user.fullName,
          preferredLanguage: nextLang,
          profile: data.profile,
        }).catch((err) => console.error('Firestore profile sync warning:', err));
      }
    } catch {
      // Token invalid or missing
    }
  }, []);

  const setProfile = useCallback(
    (nextProfile: StudentProfile) => {
      setProfileState(nextProfile);
      if (user && canUseFirestoreForCurrentUser()) {
        void syncPrivateProfileToFirestore({
          email: user.email,
          fullName: nextProfile.fullName || user.fullName,
          preferredLanguage: language,
          profile: nextProfile,
        }).catch((err) => console.error('Firestore profile update sync warning:', err));
      }
    },
    [user, language]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          setApiToken(idToken);
          setAuthMode('firebase');
          await refreshSession();
        } catch (err) {
          console.error('Firebase session sync error:', err);
        } finally {
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, [refreshSession]);

  const signInWithGoogle = useCallback(async () => {
    const result = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await result.user.getIdToken();
    setApiToken(idToken);
    setAuthMode('firebase');
    await refreshSession();
  }, [refreshSession]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{
      token: string;
      user: UserAccount;
      profile: StudentProfile;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setApiToken(data.token);
    setAuthMode('custom');
    setUser(data.user);
    setProfileState(data.profile);
    if (data.user.preferredLanguage === 'kn' || data.user.preferredLanguage === 'en') {
      setLanguageState(data.user.preferredLanguage);
    }
  }, []);

  const registerWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      const data = await apiFetch<{
        token: string;
        user: UserAccount;
        profile: StudentProfile;
        verificationPreviewCode?: string;
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password }),
      });
      setApiToken(data.token);
      setAuthMode('custom');
      setUser(data.user);
      setProfileState(data.profile);
      return { verificationPreviewCode: data.verificationPreviewCode };
    },
    []
  );

  const verifyEmailCode = useCallback(async (code: string) => {
    const data = await apiFetch<{ verified: boolean; user: UserAccount }>(
      '/api/auth/verify-email',
      {
        method: 'POST',
        body: JSON.stringify({ code }),
      }
    );
    setUser(data.user);
  }, []);

  const setLanguage = useCallback(
    async (lang: 'en' | 'kn') => {
      setLanguageState(lang);
      if (user) {
        try {
          const data = await apiFetch<{ user: UserAccount }>('/api/auth/preferences', {
            method: 'PATCH',
            body: JSON.stringify({ preferredLanguage: lang }),
          });
          setUser(data.user);
          if (canUseFirestoreForCurrentUser()) {
            void syncPrivateProfileToFirestore({
              email: data.user.email,
              fullName: data.user.fullName,
              preferredLanguage: lang,
              profile,
            }).catch(() => {});
          }
        } catch {
          // Keep UI language preference
        }
      }
    },
    [user, profile]
  );

  const claimAdminAccess = useCallback(async (passcode: string) => {
    const data = await apiFetch<{ user: UserAccount; token: string }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
    if (data.token) {
      setApiToken(data.token);
    }
    setUser(data.user);
    setAdminClaimAvailable(false);
  }, []);

  const logout = useCallback(async () => {
    if (authMode === 'firebase') {
      await signOut(auth);
    }
    setApiToken(null);
    setAuthMode('none');
    setUser(null);
    setProfileState(null);
  }, [authMode]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        adminClaimAvailable,
        theme,
        language,
        toggleTheme,
        setLanguage,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        verifyEmailCode,
        refreshSession,
        setProfile,
        claimAdminAccess,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
