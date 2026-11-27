import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, firestoreDb } from './firebase';
import type { ScholarshipItem, StudentProfile } from '../types/scholarship';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface FirestoreSavedScholarshipItem {
  id: string;
  uid: string;
  scholarshipId: number;
  slug: string;
  title: string;
  providerName: string;
  deadline: string;
  status: 'Saved' | 'Preparing' | 'Submitted' | 'Awarded';
  personalNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type SanctuaryMoodPreset = 'golden_campus' | 'evening_observatory' | 'dawn_courtyard';

export interface FirestoreFocusSession {
  id: string;
  uid: string;
  title: string;
  moodPreset: SanctuaryMoodPreset;
  durationMinutes: number;
  scholarshipSlug: string;
  completed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function clampText(value: string | null | undefined, maxLen: number, fallback = ''): string {
  const trimmed = String(value ?? fallback).trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function assertValidDocId(id: string): string {
  const sanitized = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!VALID_ID_RE.test(sanitized)) {
    throw new Error('Invalid Firestore document identifier.');
  }
  return sanitized;
}

export function canUseFirestoreForCurrentUser(): boolean {
  const fbUser = auth.currentUser;
  return Boolean(fbUser && fbUser.uid && fbUser.emailVerified);
}

export async function syncPrivateProfileToFirestore(params: {
  email: string;
  fullName: string;
  preferredLanguage: 'en' | 'kn';
  profile?: StudentProfile | null;
}): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const uid = assertValidDocId(fbUser.uid);
  const path = `users/${uid}/private/profile`;
  const docRef = doc(firestoreDb, 'users', uid, 'private', 'profile');

  const safePayload = {
    uid,
    email: clampText(params.email || fbUser.email || '', 160, 'student@example.com'),
    fullName: clampText(params.profile?.fullName || params.fullName || 'Student', 120, 'Student'),
    state: clampText(params.profile?.state || '', 80),
    educationLevel: clampText(params.profile?.educationLevel || '', 80),
    course: clampText(params.profile?.course || '', 120),
    completionPercentage: Math.max(
      0,
      Math.min(100, Math.round(Number(params.profile?.completionPercentage ?? 0)))
    ),
    preferredLanguage: params.preferredLanguage === 'kn' ? 'kn' : 'en',
  };

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        ...safePayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...safePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncSavedScholarshipToFirestore(
  scholarship: ScholarshipItem,
  status: 'Saved' | 'Preparing' | 'Submitted' | 'Awarded' = 'Saved',
  personalNote = ''
): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const uid = assertValidDocId(fbUser.uid);
  const key = assertValidDocId(`sch_${scholarship.id}`);
  const path = `users/${uid}/savedScholarships/${key}`;
  const docRef = doc(firestoreDb, 'users', uid, 'savedScholarships', key);

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        status,
        personalNote: clampText(personalNote, 500),
        deadline: clampText(scholarship.applicationDeadline, 32),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        uid,
        scholarshipId: Math.max(1, Math.round(scholarship.id)),
        slug: clampText(scholarship.slug, 140, `sch-${scholarship.id}`),
        title: clampText(scholarship.title, 180, 'Scholarship'),
        providerName: clampText(scholarship.providerName, 160),
        deadline: clampText(scholarship.applicationDeadline, 32),
        status,
        personalNote: clampText(personalNote, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeSavedScholarshipFromFirestore(scholarshipId: number): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const uid = assertValidDocId(fbUser.uid);
  const key = assertValidDocId(`sch_${scholarshipId}`);
  const path = `users/${uid}/savedScholarships/${key}`;

  try {
    await deleteDoc(doc(firestoreDb, 'users', uid, 'savedScholarships', key));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSavedScholarships(
  onData: (items: FirestoreSavedScholarshipItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    onData([]);
    return () => {};
  }
  const uid = assertValidDocId(fbUser.uid);
  const path = `users/${uid}/savedScholarships`;
  const q = query(collection(firestoreDb, 'users', uid, 'savedScholarships'), where('uid', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreSavedScholarshipItem, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function createFocusSessionInFirestore(input: {
  title: string;
  moodPreset: SanctuaryMoodPreset;
  durationMinutes: number;
  scholarshipSlug?: string;
}): Promise<string | null> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return null;

  const uid = assertValidDocId(fbUser.uid);
  const sessionId = assertValidDocId(`focus_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `users/${uid}/focusSessions/${sessionId}`;

  try {
    await setDoc(doc(firestoreDb, 'users', uid, 'focusSessions', sessionId), {
      uid,
      title: clampText(input.title, 140, 'Scholarship Essay Focus'),
      moodPreset: input.moodPreset,
      durationMinutes: Math.max(1, Math.min(240, Math.round(input.durationMinutes))),
      scholarshipSlug: clampText(input.scholarshipSlug || '', 140),
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return sessionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function completeFocusSessionInFirestore(sessionId: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const uid = assertValidDocId(fbUser.uid);
  const safeId = assertValidDocId(sessionId);
  const path = `users/${uid}/focusSessions/${safeId}`;

  try {
    await updateDoc(doc(firestoreDb, 'users', uid, 'focusSessions', safeId), {
      completed: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeFocusSessions(
  onData: (sessions: FirestoreFocusSession[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    onData([]);
    return () => {};
  }
  const uid = assertValidDocId(fbUser.uid);
  const path = `users/${uid}/focusSessions`;
  const q = query(collection(firestoreDb, 'users', uid, 'focusSessions'), where('uid', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreFocusSession, 'id'>),
      }));
      rows.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}
