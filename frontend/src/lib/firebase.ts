import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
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

export function getFirebaseUid(): string | null {
  return getFirebaseAuth()?.currentUser?.uid ?? null;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{
  idToken: string;
  uid: string;
  email: string | null;
  displayName: string | null;
}> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase is not configured. Check NEXT_PUBLIC_FIREBASE_* in .env.local.");
  }
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const idToken = await credential.user.getIdToken();
  return {
    idToken,
    uid: credential.user.uid,
    email: credential.user.email,
    displayName: credential.user.displayName,
  };
}

export async function registerWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<{
  idToken: string;
  uid: string;
  email: string | null;
  displayName: string | null;
}> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase is not configured. Check NEXT_PUBLIC_FIREBASE_* in .env.local.");
  }
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  if (fullName.trim()) {
    await updateProfile(credential.user, { displayName: fullName.trim() });
  }
  const idToken = await credential.user.getIdToken();
  return {
    idToken,
    uid: credential.user.uid,
    email: credential.user.email,
    displayName: fullName.trim() || credential.user.displayName,
  };
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase is not configured. Check NEXT_PUBLIC_FIREBASE_* in .env.local.");
  }
  await sendPasswordResetEmail(auth, email);
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code || "")
      : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/weak-password":
      return "Password should be at least 6 characters.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/popup-closed-by-user":
      return "Sign-in window closed.";
    case "auth/operation-not-allowed":
      return "Enable this sign-in method in Firebase Console → Authentication → Sign-in method.";
    case "auth/unauthorized-domain":
      return "Add this domain in Firebase Console → Authentication → Settings → Authorized domains.";
    default:
      return err instanceof Error ? err.message : "Authentication failed. Please try again.";
  }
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
