import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAppCheck } from 'firebase-admin/app-check';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { getStorage } from 'firebase-admin/storage';
import { env } from './environment';

if (env.USE_FIREBASE_EMULATORS) {
  process.env.FIRESTORE_EMULATOR_HOST = env.FIRESTORE_EMULATOR_HOST;
  process.env.FIREBASE_AUTH_EMULATOR_HOST = env.FIREBASE_AUTH_EMULATOR_HOST;
  process.env.FIREBASE_STORAGE_EMULATOR_HOST = env.FIREBASE_STORAGE_EMULATOR_HOST;
}

function credential() {
  if (env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    try {
      return cert(JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_KEY));
    } catch {
      console.warn('Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY JSON. Falling back to applicationDefault()');
    }
  }
  return applicationDefault();
}

const app = getApps().find(candidate => candidate.name === '[DEFAULT]') ?? initializeApp({
  credential: credential(),
  projectId: env.FIREBASE_PROJECT_ID,
  storageBucket: env.FIREBASE_STORAGE_BUCKET,
});

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const messaging = getMessaging(app);
export const appCheck = getAppCheck(app);

try {
  db.settings({ ignoreUndefinedProperties: true });
} catch {
  // The SDK instance may already have been initialized by the host.
}
