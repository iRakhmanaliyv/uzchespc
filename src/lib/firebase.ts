import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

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

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase Firestore is offline or misconfigured.');
      return false;
    }
    // Reaching server and getting permission-denied proves live connectivity
    return true;
  }
}

export async function registerWithEmail(
  fullName: string,
  username: string,
  email: string,
  password: string
): Promise<User> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanUsername = username.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  await updateProfile(cred.user, { displayName: fullName.trim() });

  // Register username -> email lookup for username sign-in
  try {
    await fetch('/api/auth/register-alias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: cleanUsername, email: cleanEmail }),
    });
  } catch {
    // Non-blocking
  }
  return cred.user;
}

export async function loginWithEmailOrUsername(
  identifier: string,
  password: string
): Promise<User> {
  const clean = identifier.trim();
  let emailToUse = clean;

  if (!clean.includes('@')) {
    const resp = await fetch('/api/auth/resolve-username', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: clean.toLowerCase() }),
    });
    if (!resp.ok) {
      const payload = await resp.json().catch(() => ({}));
      throw new Error(payload.error || 'Username topilmadi. Email orqali kiring.');
    }
    const payload = await resp.json();
    emailToUse = payload.email;
  }

  const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
  return cred.user;
}

export async function resetPasswordByEmail(emailOrUsername: string): Promise<void> {
  const clean = emailOrUsername.trim();
  let targetEmail = clean;

  if (!clean.includes('@')) {
    const resp = await fetch('/api/auth/resolve-username', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: clean.toLowerCase() }),
    });
    if (!resp.ok) {
      throw new Error('Parolni tiklash uchun roʻyxatdan oʻtgan email manzilingizni kiriting.');
    }
    const payload = await resp.json();
    targetEmail = payload.email;
  }

  await sendPasswordResetEmail(auth, targetEmail);
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}
