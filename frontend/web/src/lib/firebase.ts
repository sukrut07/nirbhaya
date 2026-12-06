import { initializeApp, getApps } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';

const explicitEmulatorFlag = import.meta.env.VITE_FIREBASE_USE_EMULATORS;
const isBrowserLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

// Never connect a production Vercel deployment to a loopback Auth Emulator.
const useEmulators = import.meta.env.PROD
  ? explicitEmulatorFlag === 'true' && isBrowserLocalhost
  : explicitEmulatorFlag !== 'false';

const rawProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '';
const rawApiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '';
const rawAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '';
const rawStorageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '';
const rawMessagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '';
const rawAppId = import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '';

const hasLiveFirebaseConfig = Boolean(
  rawProjectId &&
    rawApiKey &&
    !/^(placeholder|demo-|your-)/i.test(rawProjectId) &&
    !/^(placeholder|demo-|your-)/i.test(rawApiKey)
);

const projectId = rawProjectId || (useEmulators ? 'demo-nirbhaya' : 'nirbhaya-unconfigured');
const apiKey = rawApiKey || (useEmulators ? 'demo-nirbhaya-emulator-key' : 'unconfigured-firebase-web-key');
const authDomain = rawAuthDomain || `${projectId}.firebaseapp.com`;

const firebaseApp =
  getApps()[0] ??
  initializeApp({
    apiKey,
    authDomain,
    projectId,
    ...(rawStorageBucket ? { storageBucket: rawStorageBucket } : {}),
    ...(rawMessagingSenderId ? { messagingSenderId: rawMessagingSenderId } : {}),
    ...(rawAppId ? { appId: rawAppId } : {}),
  });

export const firebaseAuth = getAuth(firebaseApp);

let emulatorConnected = false;
if (useEmulators && !emulatorConnected) {
  const host = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL?.trim() || 'http://127.0.0.1:9099';
  try {
    connectAuthEmulator(firebaseAuth, host, { disableWarnings: true });
    emulatorConnected = true;
  } catch {
    // Already connected on HMR reload
  }
}

export const isFirebaseEmulatorMode = useEmulators;
export const isFirebaseConfigured = useEmulators || hasLiveFirebaseConfig;
export const isGoogleSignInEnabled = useEmulators
  || (hasLiveFirebaseConfig && import.meta.env.VITE_FIREBASE_ENABLE_GOOGLE_AUTH === 'true');

export const DEMO_USERS = {
  commuter: {
    email: 'aarohi@nirbhaya.local',
    password: 'NirbhayaDemo!2026',
    label: 'Aarohi Deshmukh · Pune Commuter',
    role: 'Consumer member',
  },
  civic: {
    email: 'kiran.civic@nirbhaya.local',
    password: 'NirbhayaCivic!2026',
    label: 'Kiran Joshi · West Ward Officer & Admin',
    role: 'Institutional steward',
  },
} as const;
