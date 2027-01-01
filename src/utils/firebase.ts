import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, Firestore, getDocFromServer, getFirestore } from 'firebase/firestore';

const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim();
const authDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim();
const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '').trim();
const storageBucket = (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim();
const messagingSenderId = (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim();
const appId = (import.meta.env.VITE_FIREBASE_APP_ID ?? '').trim();
const rawDatabaseId = (import.meta.env.VITE_FIREBASE_DATABASE_ID ?? '').trim();
const namedDatabaseId =
  rawDatabaseId && rawDatabaseId !== 'default' && rawDatabaseId !== '(default)'
    ? rawDatabaseId
    : '';

const requiredEnvEntries: Array<[string, string]> = [
  ['VITE_FIREBASE_API_KEY', apiKey],
  ['VITE_FIREBASE_AUTH_DOMAIN', authDomain],
  ['VITE_FIREBASE_PROJECT_ID', projectId],
  ['VITE_FIREBASE_STORAGE_BUCKET', storageBucket],
  ['VITE_FIREBASE_MESSAGING_SENDER_ID', messagingSenderId],
  ['VITE_FIREBASE_APP_ID', appId],
];

export const missingFirebaseEnvVars: string[] = requiredEnvEntries
  .filter(([, value]) => !value)
  .map(([name]) => name);

export const isFirebaseConfigured = Boolean(apiKey && projectId && appId);

export const firebaseProjectId = projectId;
export const firebaseDatabaseId = namedDatabaseId || '(default)';

let firebaseApp: FirebaseApp | null = null;
let firebaseDb: Firestore | null = null;
let firebaseAuth: Auth | null = null;
let firebaseGoogleProvider: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  const config = {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: storageBucket || `${projectId}.firebasestorage.app`,
    messagingSenderId,
    appId,
  };

  firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(config);
  firebaseDb = namedDatabaseId
    ? getFirestore(firebaseApp, namedDatabaseId)
    : getFirestore(firebaseApp);
  firebaseAuth = getAuth(firebaseApp);
  firebaseGoogleProvider = new GoogleAuthProvider();
  firebaseGoogleProvider.setCustomParameters({ prompt: 'select_account' });
}

export function isFirebaseReady(): boolean {
  return firebaseDb !== null && firebaseAuth !== null;
}

export function getFirebaseDb(): Firestore {
  if (!firebaseDb) {
    throw new Error(
      'Firebase Firestore is not configured. Add the VITE_FIREBASE_* environment variables.',
    );
  }
  return firebaseDb;
}

export function getFirebaseAuth(): Auth {
  if (!firebaseAuth) {
    throw new Error(
      'Firebase Authentication is not configured. Add the VITE_FIREBASE_* environment variables.',
    );
  }
  return firebaseAuth;
}

export function getGoogleProvider(): GoogleAuthProvider {
  if (!firebaseGoogleProvider) {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    firebaseGoogleProvider = provider;
  }
  return firebaseGoogleProvider;
}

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
  path: string | null,
): never {
  const currentUser = firebaseAuth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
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

export async function testConnection(): Promise<boolean> {
  if (!firebaseDb) return false;
  try {
    await getDocFromServer(doc(firebaseDb, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // permission-denied means we reached Firestore successfully.
    return true;
  }
}
