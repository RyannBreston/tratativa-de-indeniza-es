import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';

interface FirebaseClientConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

type ConfigModule = FirebaseClientConfig & { default?: FirebaseClientConfig };

const localConfigModules = import.meta.glob<ConfigModule>(
  '../firebase-applet-config.json',
  { eager: true }
);
const rawModule = localConfigModules['../firebase-applet-config.json'];
const localConfig: FirebaseClientConfig = rawModule?.default || rawModule || {};

const readEnv = (value: string | undefined): string => (value || '').trim();

const firebaseConfig = {
  apiKey: readEnv(import.meta.env.VITE_FIREBASE_API_KEY) || readEnv(localConfig.apiKey),
  authDomain: readEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) || readEnv(localConfig.authDomain),
  projectId: readEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID) || readEnv(localConfig.projectId),
  storageBucket:
    readEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) || readEnv(localConfig.storageBucket),
  messagingSenderId:
    readEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
    readEnv(localConfig.messagingSenderId),
  appId: readEnv(import.meta.env.VITE_FIREBASE_APP_ID) || readEnv(localConfig.appId),
  ...(readEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) || readEnv(localConfig.measurementId)
    ? {
        measurementId:
          readEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) ||
          readEnv(localConfig.measurementId),
      }
    : {}),
};

const firestoreDatabaseId =
  readEnv(import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID) ||
  readEnv(localConfig.firestoreDatabaseId) ||
  '(default)';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain
);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let initError: string | null = null;

if (isFirebaseConfigured) {
  try {
    appInstance = initializeApp(firebaseConfig);
    dbInstance = getFirestore(appInstance, firestoreDatabaseId);
    authInstance = getAuth(appInstance);
  } catch (error) {
    initError = error instanceof Error ? error.message : String(error);
    console.error('Firebase initialization error:', initError);
  }
} else {
  initError =
    'Configuração do Firebase ausente. Adicione as variáveis VITE_FIREBASE_* no Netlify (ou restaure firebase-applet-config.json localmente).';
}

export const firebaseInitError: string | null = initError;
export const db = dbInstance as Firestore;
export const auth = authInstance as Auth;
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
  const currentUser = authInstance?.currentUser;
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

async function testConnection() {
  if (!isFirebaseConfigured || !dbInstance) return;
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
