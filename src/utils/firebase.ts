import { FirebaseApp, initializeApp } from 'firebase/app';
import { Auth, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, Firestore, getDocFromServer, getFirestore } from 'firebase/firestore';

export interface ClientFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

let firebaseApp: FirebaseApp | null = null;
let firebaseDb: Firestore | null = null;
let firebaseAuth: Auth | null = null;
let firebaseGoogleProvider: GoogleAuthProvider | null = null;
let initPromise: Promise<boolean> | null = null;

export let firebaseProjectId = '';
export let firebaseDatabaseId = '(default)';

export function isFirebaseReady(): boolean {
  return firebaseDb !== null && firebaseAuth !== null;
}

export function getFirebaseDb(): Firestore {
  if (!firebaseDb) {
    throw new Error('Firebase Firestore is not initialized yet.');
  }
  return firebaseDb;
}

export function getFirebaseAuth(): Auth {
  if (!firebaseAuth) {
    throw new Error('Firebase Auth is not initialized yet.');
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

/**
 * Loads Firebase Web SDK config strictly at runtime from the authenticated
 * backend endpoint (/api/firebase-config) so no keys or project IDs are
 * hardcoded or bundled into static frontend assets.
 */
export async function initFirebaseClient(
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
): Promise<boolean> {
  if (isFirebaseReady()) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const res = await authFetch('/api/firebase-config', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { config?: Partial<ClientFirebaseConfig> };
      const cfg = data.config;
      if (!cfg?.apiKey || !cfg?.projectId || !cfg?.appId) return false;

      const dbId = cfg.firestoreDatabaseId?.trim() || '(default)';
      firebaseApp = initializeApp({
        apiKey: cfg.apiKey,
        authDomain: cfg.authDomain || `${cfg.projectId}.firebaseapp.com`,
        projectId: cfg.projectId,
        storageBucket: cfg.storageBucket || `${cfg.projectId}.firebasestorage.app`,
        messagingSenderId: cfg.messagingSenderId || '',
        appId: cfg.appId,
      });
      firebaseDb = dbId === '(default)' ? getFirestore(firebaseApp) : getFirestore(firebaseApp, dbId);
      firebaseAuth = getAuth(firebaseApp);
      firebaseGoogleProvider = getGoogleProvider();
      firebaseProjectId = cfg.projectId;
      firebaseDatabaseId = dbId;
      return true;
    } catch {
      return false;
    } finally {
      if (!isFirebaseReady()) {
        initPromise = null;
      }
    }
  })();

  return initPromise;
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
