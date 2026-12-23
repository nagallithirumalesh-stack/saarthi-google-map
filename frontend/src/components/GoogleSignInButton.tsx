"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { setAuth } from "@/lib/auth";
import { isFirebaseConfigured, signInWithGoogle } from "@/lib/firebase";

interface GoogleSignInButtonProps {
  onError?: (message: string) => void;
  label?: string;
}

export function GoogleSignInButton({
  onError,
  label = "Continue with Google",
}: GoogleSignInButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleGoogle() {
    if (!isFirebaseConfigured) {
      onError?.("Firebase is not configured yet.");
      return;
    }

    setLoading(true);
    try {
      const fb = await signInWithGoogle();
      const res = await api.firebaseLogin(fb.idToken);
      setAuth(res.access_token, res.user);
      router.push("/planner");
    } catch (err: unknown) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";

      if (code === "auth/popup-closed-by-user") {
        // User dismissed popup — no loud error needed
      } else if (code === "auth/operation-not-allowed") {
        onError?.(
          "Enable Google Sign-In in Firebase Console → Authentication → Sign-in method → Google."
        );
      } else if (code === "auth/unauthorized-domain") {
        onError?.(
          "Add localhost to Firebase Console → Authentication → Settings → Authorized domains."
        );
      } else if (err instanceof ApiError) {
        onError?.(err.message);
      } else if (err instanceof Error) {
        onError?.(err.message);
      } else {
        onError?.("Google Sign-In failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleGoogle()}
      disabled={loading}
      className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-brand-300 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
      ) : (
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            fill="#4285F4"
          />
          <path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
          />
          <path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            fill="#FBBC05"
          />
          <path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            fill="#EA4335"
          />
        </svg>
      )}
      {loading ? "Signing in..." : label}
    </button>
  );
}
