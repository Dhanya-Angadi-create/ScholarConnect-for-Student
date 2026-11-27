import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { apiFetch } from './lib/api';
import type {
  AppView,
  NotificationItem,
  ScholarshipApplication,
  ScholarshipItem,
  StudentDocument,
} from './types/scholarship';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ApplicationsTrackerView } from './components/ApplicationsTrackerView';
import { AuthModal } from './components/AuthModal';
import { CampusObservatory3D } from './components/CampusObservatory3D';
import { CompareView } from './components/CompareView';
import { DashboardView } from './components/DashboardView';
import { DiscoveryPage } from './components/DiscoveryPage';
import { DocumentsView } from './components/DocumentsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { Navbar } from './components/Navbar';
import { ProfileWizard } from './components/ProfileWizard';
import { ScholarBotDrawer } from './components/ScholarBotDrawer';
import { ScholarshipDetailModal } from './components/ScholarshipDetailModal';
import {
  canUseFirestoreForCurrentUser,
  removeSavedScholarshipFromFirestore,
  subscribeSavedScholarships,
  syncSavedScholarshipToFirestore,
  type FirestoreSavedScholarshipItem,
} from './lib/firestoreSync';

function ScholarConnectShell() {
  const { user, loading: authLoading, adminClaimAvailable, claimAdminAccess } = useAuth();
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [categorySeed, setCategorySeed] = useState<string | undefined>(undefined);

  const [scholarships, setScholarships] = useState<ScholarshipItem[]>([]);
  const [scholarshipsLoading, setScholarshipsLoading] = useState(true);
  const [documents, setDocuments] = useState<StudentDocument[]>([]);
  const [applications, setApplications] = useState<ScholarshipApplication[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | null>(null);
  const [selectedScholarship, setSelectedScholarship] = useState<ScholarshipItem | null>(null);
  const [openApplyOnDetail, setOpenApplyOnDetail] = useState(false);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [botOpen, setBotOpen] = useState(false);
  const [botFocusScholarship, setBotFocusScholarship] = useState<ScholarshipItem | null>(null);
  const [, setFirestoreSaved] = useState<FirestoreSavedScholarshipItem[]>([]);

  // Admin first-run claim modal state (for non-owner preview users when ADMIN_PASSCODE isn't set)
  const [adminClaimPasscode, setAdminClaimPasscode] = useState('');
  const [adminClaimError, setAdminClaimError] = useState<string | null>(null);

  const loadPublicScholarships = useCallback(async () => {
    setScholarshipsLoading(true);
    try {
      const data = await apiFetch<{ scholarships: ScholarshipItem[] }>('/api/scholarships');
      setScholarships(data.scholarships);
      setSelectedScholarship((prev) =>
        prev ? data.scholarships.find((s) => s.id === prev.id) || prev : null
      );
    } catch (err) {
      console.error('Failed to load scholarships:', err);
    } finally {
      setScholarshipsLoading(false);
    }
  }, []);

  const loadStudentWorkspace = useCallback(async () => {
    if (!user) {
      setDocuments([]);
      setApplications([]);
      setNotifications([]);
      return;
    }
    try {
      const [docsRes, appsRes, notifsRes] = await Promise.all([
        apiFetch<{ documents: StudentDocument[] }>('/api/documents'),
        apiFetch<{ applications: ScholarshipApplication[] }>('/api/applications'),
        apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
      ]);
      setDocuments(docsRes.documents);
      setApplications(appsRes.applications);
      setNotifications(notifsRes.notifications);
    } catch (err) {
      console.error('Failed to load student workspace:', err);
    }
  }, [user]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadPublicScholarships(), loadStudentWorkspace()]);
  }, [loadPublicScholarships, loadStudentWorkspace]);

  useEffect(() => {
    if (!authLoading) {
      refreshAll();
    }
  }, [authLoading, user?.id, refreshAll]);

  useEffect(() => {
    if (user && activeView === 'landing') {
      setActiveView('dashboard');
    }
  }, [user, activeView]);

  useEffect(() => {
    if (!user || !canUseFirestoreForCurrentUser()) {
      setFirestoreSaved([]);
      return;
    }
    const unsub = subscribeSavedScholarships(
      (items) => setFirestoreSaved(items),
      (err) => console.error('Firestore savedScholarships listener warning:', err)
    );
    return () => unsub();
  }, [user]);

  const handleNavigate = (view: AppView, anchorId?: string) => {
    if (
      !user &&
      ['dashboard', 'documents', 'applications', 'profile', 'admin'].includes(view)
    ) {
      setAuthModalMode('login');
      return;
    }
    setCategorySeed(undefined);
    setActiveView(view);
    if (view === 'landing' && anchorId) {
      setTimeout(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleToggleSave = async (scholarshipId: number) => {
    if (!user) {
      setAuthModalMode('login');
      return;
    }
    const target = scholarships.find((s) => s.id === scholarshipId);
    const wasSaved = Boolean(target?.isSaved);
    await apiFetch(`/api/saved/${scholarshipId}`, { method: 'POST' });
    if (target && canUseFirestoreForCurrentUser()) {
      if (wasSaved) {
        await removeSavedScholarshipFromFirestore(scholarshipId).catch((err) =>
          console.error('Firestore unsave warning:', err)
        );
      } else {
        await syncSavedScholarshipToFirestore(target, 'Saved', '').catch((err) =>
          console.error('Firestore save warning:', err)
        );
      }
    }
    await refreshAll();
  };

  const handleToggleCompare = (scholarshipId: number) => {
    setCompareIds((prev) => {
      if (prev.includes(scholarshipId)) {
        return prev.filter((id) => id !== scholarshipId);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), scholarshipId];
      }
      return [...prev, scholarshipId];
    });
  };

  const handleMarkNotificationRead = async (id: number) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleMarkAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminClaimError(null);
    try {
      await claimAdminAccess(adminClaimPasscode);
      setAdminClaimPasscode('');
      setActiveView('admin');
    } catch (err) {
      setAdminClaimError(err instanceof Error ? err.message : 'Admin verification failed.');
    }
  };

  const comparedScholarships = scholarships.filter((s) => compareIds.includes(s.id));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenAuth={(mode) => setAuthModalMode(mode)}
        onOpenBot={() => {
          setBotFocusScholarship(null);
          setBotOpen(true);
        }}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllRead}
        compareCount={compareIds.length}
      />

      <main className="flex-1">
        {activeView === 'landing' && (
          <LandingPage
            scholarships={scholarships}
            onFindForMe={() => {
              if (!user) {
                setAuthModalMode('signup');
              } else {
                setActiveView('match');
              }
            }}
            onExplore={(cat) => {
              setCategorySeed(cat);
              setActiveView('discover');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onViewScholarship={(s) => {
              setOpenApplyOnDetail(false);
              setSelectedScholarship(s);
            }}
            onOpenAuth={(m) => setAuthModalMode(m)}
            onOpenBot={() => {
              setBotFocusScholarship(null);
              setBotOpen(true);
            }}
            onNavigate={handleNavigate}
          />
        )}

        {activeView === 'dashboard' && user && (
          <DashboardView
            scholarships={scholarships}
            applications={applications}
            documents={documents}
            onNavigate={handleNavigate}
            onViewScholarship={(s) => {
              setOpenApplyOnDetail(false);
              setSelectedScholarship(s);
            }}
          />
        )}

        {(activeView === 'discover' || activeView === 'match') && (
          <DiscoveryPage
            mode={activeView === 'match' ? 'match' : 'discover'}
            scholarships={scholarships}
            loading={scholarshipsLoading}
            initialCategory={categorySeed}
            compareIds={compareIds}
            onToggleCompare={handleToggleCompare}
            onOpenCompare={() => setActiveView('compare')}
            onToggleSave={handleToggleSave}
            onViewDetails={(s) => {
              setOpenApplyOnDetail(false);
              setSelectedScholarship(s);
            }}
            onApply={(s) => {
              setOpenApplyOnDetail(true);
              setSelectedScholarship(s);
            }}
            onSwitchMode={(m) => setActiveView(m)}
            onOpenAuth={(m) => setAuthModalMode(m)}
            onGoProfile={() => setActiveView('profile')}
          />
        )}

        {activeView === 'documents' && user && (
          <DocumentsView documents={documents} onRefresh={refreshAll} />
        )}

        {activeView === 'applications' && user && (
          <ApplicationsTrackerView
            applications={applications}
            scholarships={scholarships}
            onRefresh={refreshAll}
            onExplore={() => setActiveView('discover')}
            onViewScholarshipById={(id) => {
              const found = scholarships.find((s) => s.id === id);
              if (found) {
                setOpenApplyOnDetail(false);
                setSelectedScholarship(found);
              }
            }}
          />
        )}

        {activeView === 'compare' && (
          <CompareView
            scholarships={comparedScholarships}
            onRemoveCompare={(id) =>
              setCompareIds((prev) => prev.filter((item) => item !== id))
            }
            onBack={() => setActiveView('discover')}
            onViewDetails={(s) => {
              setOpenApplyOnDetail(false);
              setSelectedScholarship(s);
            }}
          />
        )}

        {activeView === 'profile' && user && (
          <div className="space-y-6">
            <ProfileWizard
              onCompleteAndFind={async () => {
                await refreshAll();
                setActiveView('match');
              }}
            />

            {/* Optional Admin Access Claim / Unlock for Workspace Maintainers */}
            {user.role !== 'admin' && (
              <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
                <form
                  onSubmit={handleClaimAdmin}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {adminClaimAvailable
                        ? 'First-Run Administrator Setup'
                        : 'Administrator Console Access'}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {adminClaimAvailable
                        ? 'No workspace admin passcode has been claimed yet. Set a 6+ character passcode to unlock the Admin Console.'
                        : 'Enter the workspace administrator passcode to manage verified scholarship listings.'}
                    </p>
                    {adminClaimError && (
                      <p className="text-red-600 dark:text-red-400 mt-1">{adminClaimError}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="password"
                      minLength={6}
                      required
                      value={adminClaimPasscode}
                      onChange={(e) => setAdminClaimPasscode(e.target.value)}
                      placeholder="Admin passcode"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white font-semibold"
                    >
                      {adminClaimAvailable ? 'Claim Admin' : 'Unlock'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {activeView === 'sanctuary' && (
          <CampusObservatory3D
            scholarships={scholarships}
            onBack={() => setActiveView(user ? 'dashboard' : 'landing')}
            onSelectScholarship={(s) => {
              setOpenApplyOnDetail(false);
              setSelectedScholarship(s);
            }}
            onToggleSave={handleToggleSave}
          />
        )}

        {activeView === 'admin' && user?.role === 'admin' && (
          <AdminDashboardView
            scholarships={scholarships}
            onRefreshScholarships={refreshAll}
          />
        )}
      </main>

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={async (isNew) => {
            setAuthModalMode(null);
            await refreshAll();
            setActiveView(isNew ? 'profile' : 'dashboard');
          }}
        />
      )}

      {selectedScholarship && (
        <ScholarshipDetailModal
          scholarship={selectedScholarship}
          initialApplyOpen={openApplyOnDetail}
          onClose={() => setSelectedScholarship(null)}
          onGoDocuments={() => {
            setSelectedScholarship(null);
            setActiveView('documents');
          }}
          onOpenAuth={(m) => {
            setSelectedScholarship(null);
            setAuthModalMode(m);
          }}
          onRefreshData={refreshAll}
          onAskScholarBot={(s) => {
            setBotFocusScholarship(s);
            setBotOpen(true);
          }}
        />
      )}

      <ScholarBotDrawer
        open={botOpen}
        focusedScholarship={botFocusScholarship}
        onClose={() => setBotOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ScholarConnectShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
