import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
} from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

function isRealEnvValue(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return Boolean(trimmed) && !trimmed.startsWith("<") && !trimmed.endsWith(">");
}

export const isFirebaseConfigured = Boolean(
  isRealEnvValue(firebaseConfig.apiKey) &&
    isRealEnvValue(firebaseConfig.projectId) &&
    isRealEnvValue(firebaseConfig.appId)
);

let cachedApp: FirebaseApp | null = null;
let cachedAnalytics: Analytics | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  if (cachedApp) return cachedApp;
  const existing = getApps();
  cachedApp = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) cachedAuth = getAuth(app);
  return cachedAuth;
}

export function getFirebaseDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedDb) cachedDb = getFirestore(app);
  return cachedDb;
}

export async function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined") return null;
  if (cachedAnalytics) return cachedAnalytics;

  const app = getFirebaseApp();
  if (!app || !isRealEnvValue(firebaseConfig.measurementId)) return null;

  try {
    const supported = await isSupported();
    if (!supported) return null;
    cachedAnalytics = getAnalytics(app);
    return cachedAnalytics;
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<{
  idToken: string;
  uid: string;
  email: string | null;
  displayName: string | null;
}> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase is not configured. Check NEXT_PUBLIC_FIREBASE_* in .env.local.");
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  const credential = await signInWithPopup(auth, provider);
  const idToken = await credential.user.getIdToken();

  return {
    idToken,
    uid: credential.user.uid,
    email: credential.user.email,
    displayName: credential.user.displayName,
  };
}

export async function signOutFirebase(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth || !auth.currentUser) return;
  try {
    await signOut(auth);
  } catch {
    // Ignore client-side sign-out errors
  }
}
