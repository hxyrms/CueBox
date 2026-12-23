import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  FocusReview,
  FocusSession,
  ReviewPeriod,
  SparkCategory,
  SparkDraft,
  SparkItem,
  SparkStatus,
  UserProfile,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function createSafeId(prefix = 'sp'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function clip(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function tsToMs(val: unknown): number {
  if (val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}/profile/info`;
  const ref = doc(db, 'users', user.uid, 'profile', 'info');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        ownerId: user.uid,
        displayName: clip(data.displayName, 80) || user.displayName || '拾匣用户',
        dailyFocusGoalMin: Number(data.dailyFocusGoalMin) || 120,
        defaultFocusMin: Number(data.defaultFocusMin) || 25,
      };
    }
    const payload = {
      ownerId: user.uid,
      displayName: clip(user.displayName || '拾匣用户', 80),
      dailyFocusGoalMin: 120,
      defaultFocusMin: 25,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ownerId: user.uid,
      displayName: payload.displayName,
      dailyFocusGoalMin: payload.dailyFocusGoalMin,
      defaultFocusMin: payload.defaultFocusMin,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'dailyFocusGoalMin' | 'defaultFocusMin'>>
): Promise<void> {
  const path = `users/${uid}/profile/info`;
  const ref = doc(db, 'users', uid, 'profile', 'info');
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.displayName === 'string') {
      payload.displayName = clip(updates.displayName, 80) || '拾匣用户';
    }
    if (typeof updates.dailyFocusGoalMin === 'number') {
      payload.dailyFocusGoalMin = Math.min(720, Math.max(10, Math.round(updates.dailyFocusGoalMin)));
    }
    if (typeof updates.defaultFocusMin === 'number') {
      payload.defaultFocusMin = Math.min(120, Math.max(5, Math.round(updates.defaultFocusMin)));
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeSparks(
  uid: string,
  onData: (items: SparkItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/sparks`;
  const q = query(
    collection(db, 'users', uid, 'sparks'),
    where('ownerId', '==', uid),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: SparkItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          category: (data.category || 'note') as SparkCategory,
          title: String(data.title || '未命名卡片'),
          summary: String(data.summary || ''),
          primaryCode: String(data.primaryCode || ''),
          secondaryInfo: String(data.secondaryInfo || ''),
          location: String(data.location || ''),
          provider: String(data.provider || ''),
          seatOrSlot: String(data.seatOrSlot || ''),
          timeText: String(data.timeText || ''),
          expiresText: String(data.expiresText || ''),
          priority: data.priority === 'low' || data.priority === 'high' ? data.priority : 'normal',
          status:
            data.status === 'completed' || data.status === 'archived' ? data.status : 'active',
          pinned: Boolean(data.pinned),
          tags: Array.isArray(data.tags) ? data.tags.map((t) => String(t)).slice(0, 8) : [],
          rawText: String(data.rawText || ''),
          sourceType:
            data.sourceType === 'image' ||
            data.sourceType === 'voice' ||
            data.sourceType === 'manual' ||
            data.sourceType === 'sample'
              ? data.sourceType
              : 'text',
          actionLabel: String(data.actionLabel || '查看详情'),
          focusMinutes: Number(data.focusMinutes) || 0,
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createSpark(uid: string, draft: SparkDraft): Promise<string> {
  const id = createSafeId('sp');
  const path = `users/${uid}/sparks/${id}`;
  const cleanTags = (draft.tags || [])
    .map((t) => clip(t, 32))
    .filter((t) => t.length > 0)
    .slice(0, 8);
  const autoPin =
    typeof draft.pinned === 'boolean'
      ? draft.pinned
      : ['pickup_parcel', 'pickup_food', 'parking', 'ride', 'queue', 'urgent'].includes(draft.category);

  const payload = {
    ownerId: uid,
    category: draft.category,
    title: clip(draft.title, 120) || '未命名卡片',
    summary: clip(draft.summary, 500),
    primaryCode: clip(draft.primaryCode, 80),
    secondaryInfo: clip(draft.secondaryInfo, 160),
    location: clip(draft.location, 160),
    provider: clip(draft.provider, 80),
    seatOrSlot: clip(draft.seatOrSlot, 80),
    timeText: clip(draft.timeText, 80),
    expiresText: clip(draft.expiresText, 80),
    priority: draft.priority === 'low' || draft.priority === 'high' ? draft.priority : 'normal',
    status: 'active' as SparkStatus,
    pinned: autoPin,
    tags: cleanTags,
    rawText: clip(draft.rawText, 2000),
    sourceType: draft.sourceType || 'text',
    actionLabel: clip(draft.actionLabel, 40) || '查看详情',
    focusMinutes: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'sparks', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleSparkStatusPin(
  uid: string,
  sparkId: string,
  patch: { status?: SparkStatus; pinned?: boolean }
): Promise<void> {
  const path = `users/${uid}/sparks/${sparkId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'sparks', sparkId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addSparkFocusMinutes(
  uid: string,
  sparkId: string,
  nextTotalMinutes: number
): Promise<void> {
  const path = `users/${uid}/sparks/${sparkId}`;
  const bounded = Math.min(10000, Math.max(0, Math.round(nextTotalMinutes)));
  try {
    await updateDoc(doc(db, 'users', uid, 'sparks', sparkId), {
      focusMinutes: bounded,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSparkDetails(
  uid: string,
  sparkId: string,
  draft: Partial<SparkDraft> & { status?: SparkStatus; pinned?: boolean }
): Promise<void> {
  const path = `users/${uid}/sparks/${sparkId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (draft.category) payload.category = draft.category;
  if (draft.title !== undefined) payload.title = clip(draft.title, 120) || '未命名卡片';
  if (draft.summary !== undefined) payload.summary = clip(draft.summary, 500);
  if (draft.primaryCode !== undefined) payload.primaryCode = clip(draft.primaryCode, 80);
  if (draft.secondaryInfo !== undefined) payload.secondaryInfo = clip(draft.secondaryInfo, 160);
  if (draft.location !== undefined) payload.location = clip(draft.location, 160);
  if (draft.provider !== undefined) payload.provider = clip(draft.provider, 80);
  if (draft.seatOrSlot !== undefined) payload.seatOrSlot = clip(draft.seatOrSlot, 80);
  if (draft.timeText !== undefined) payload.timeText = clip(draft.timeText, 80);
  if (draft.expiresText !== undefined) payload.expiresText = clip(draft.expiresText, 80);
  if (draft.priority) payload.priority = draft.priority;
  if (draft.status) payload.status = draft.status;
  if (typeof draft.pinned === 'boolean') payload.pinned = draft.pinned;
  if (draft.actionLabel !== undefined) payload.actionLabel = clip(draft.actionLabel, 40);
  if (Array.isArray(draft.tags)) {
    payload.tags = draft.tags
      .map((t) => clip(t, 32))
      .filter((t) => t.length > 0)
      .slice(0, 8);
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'sparks', sparkId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeSpark(uid: string, sparkId: string): Promise<void> {
  const path = `users/${uid}/sparks/${sparkId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sparks', sparkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeFocusSessions(
  uid: string,
  onData: (sessions: FocusSession[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/focusSessions`;
  const q = query(
    collection(db, 'users', uid, 'focusSessions'),
    where('ownerId', '==', uid),
    limit(300)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: FocusSession[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          sparkId: String(data.sparkId || ''),
          taskTitle: String(data.taskTitle || '自由专注'),
          category: String(data.category || 'todo'),
          durationMinutes: Number(data.durationMinutes) || 1,
          mode: data.mode === 'stopwatch' ? 'stopwatch' : 'countdown',
          dateKey: String(data.dateKey || ''),
          note: String(data.note || ''),
          createdAtMs: tsToMs(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createFocusSession(
  uid: string,
  input: Omit<FocusSession, 'id' | 'ownerId' | 'createdAtMs'>
): Promise<string> {
  const id = createSafeId('fs');
  const path = `users/${uid}/focusSessions/${id}`;
  const payload = {
    ownerId: uid,
    sparkId: clip(input.sparkId, 128),
    taskTitle: clip(input.taskTitle, 120) || '自由专注',
    category: clip(input.category, 32) || 'todo',
    durationMinutes: Math.min(480, Math.max(1, Math.round(input.durationMinutes))),
    mode: input.mode === 'stopwatch' ? 'stopwatch' : 'countdown',
    dateKey: input.dateKey,
    note: clip(input.note, 300),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'focusSessions', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeFocusSession(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/focusSessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'focusSessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeFocusReviews(
  uid: string,
  onData: (reviews: FocusReview[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/reviews`;
  const q = query(
    collection(db, 'users', uid, 'reviews'),
    where('ownerId', '==', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: FocusReview[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          period: (data.period === 'week' || data.period === 'month' ? data.period : 'day') as ReviewPeriod,
          periodKey: String(data.periodKey || ''),
          totalMinutes: Number(data.totalMinutes) || 0,
          sessionCount: Number(data.sessionCount) || 0,
          reflection: String(data.reflection || ''),
          createdAtMs: tsToMs(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createFocusReview(
  uid: string,
  input: Omit<FocusReview, 'id' | 'ownerId' | 'createdAtMs'>
): Promise<string> {
  const id = createSafeId('rv');
  const path = `users/${uid}/reviews/${id}`;
  const payload = {
    ownerId: uid,
    period: input.period,
    periodKey: clip(input.periodKey, 32),
    totalMinutes: Math.min(50000, Math.max(0, Math.round(input.totalMinutes))),
    sessionCount: Math.min(10000, Math.max(0, Math.round(input.sessionCount))),
    reflection: clip(input.reflection, 800),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'reviews', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
