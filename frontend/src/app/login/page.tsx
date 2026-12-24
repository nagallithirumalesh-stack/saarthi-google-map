"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { sanitizeNextPath, setAuth } from "@/lib/auth";
import {
  formatFirebaseAuthError,
  isFirebaseConfigured,
  signInWithEmail,
  signInWithGoogle,
} from "@/lib/firebase";
import { AppSplashScreen } from "@/components/AppSplashScreen";
import { SaarthiLogo } from "@/components/SaarthiLogo";
import { CompassBadgeIllustration } from "@/components/TravelIllustrations";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/planner");
  const isTripGated = Boolean(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finishLogin = () => {
    setRedirecting(true);
    setTimeout(() => router.replace(nextPath), 650);
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const cleanEmail = email.trim().toLowerCase();

    try {
      if (isFirebaseConfigured) {
        const fb = await signInWithEmail(cleanEmail, password);
        try {
          const res = await api.firebaseLogin(fb.idToken);
          setAuth(res.access_token, res.user);
        } catch {
          setAuth("", {
            id: 0,
            email: fb.email || cleanEmail,
            full_name: fb.displayName || cleanEmail.split("@")[0] || "Saarthi Traveler",
            created_at: new Date().toISOString(),
          });
        }
        finishLogin();
        return;
      }

      const res = await api.login({ email: cleanEmail, password });
      setAuth(res.access_token, res.user);
      finishLogin();
    } catch (err) {
      if (isFirebaseConfigured) {
        setError(formatFirebaseAuthError(err));
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not reach the Saarthi server. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setGoogleLoading(true);
    setError(null);
    try {
      const fb = await signInWithGoogle();
      try {
        const res = await api.firebaseLogin(fb.idToken);
        setAuth(res.access_token, res.user);
      } catch {
        setAuth("", {
          id: 0,
          email: fb.email || "traveler@saarthi.app",
          full_name: fb.displayName || "Saarthi Traveler",
          created_at: new Date().toISOString(),
        });
      }
      finishLogin();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  }

  if (redirecting) {
    return (
      <AppSplashScreen
        title="Welcome aboard!"
        subtitle="Opening your personalized Saarthi trip workspace..."
        badge="Signed In"
      />
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f7fc] px-4 py-10 dark:bg-[#0b1120]">
      <div className="animate-fade-up w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <SaarthiLogo size="md" href="/" />
          <CompassBadgeIllustration className="h-10 w-10" />
        </div>

        <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {isTripGated ? "Sign in to start your trip" : "Welcome Back"}
        </h1>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
          {isTripGated
            ? "Your route is ready — sign in once to unlock live maps, AI itineraries, and cloud sync."
            : "Sign in to plan road trips, view live routes, and sync itineraries with Firebase."}
        </p>

        {isTripGated && (
          <div className="animate-pop-in mt-3 inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[11px] font-bold text-brand-700 dark:border-brand-800 dark:bg-brand-950/40 dark:text-sky-300">
            <Lock className="h-3 w-3" />
            Login required to start trip planning
          </div>
        )}

        {error && (
          <div className="animate-pop-in mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-brand-600 hover:underline dark:text-sky-400"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-10 text-sm font-medium text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 text-sm font-bold text-white shadow-glow transition hover:bg-brand-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {isFirebaseConfigured && (
          <>
            <div className="my-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span>or</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              disabled={googleLoading}
              className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800 shadow-sm transition hover:border-brand-300 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
            >
              {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
              {googleLoading ? "Connecting Google..." : "Continue with Google"}
            </button>
          </>
        )}

        <div className="mt-6 flex flex-col items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p>
            New to Saarthi?{" "}
            <Link
              href={isTripGated ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
              className="font-bold text-brand-600 hover:underline dark:text-sky-400"
            >
              Create an account
            </Link>
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1 font-semibold text-slate-500 transition hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="h-3 w-3" />
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AppSplashScreen
          title="Opening Sign In..."
          subtitle="Preparing your Saarthi traveler portal"
          badge="Saarthi Auth"
        />
      }
    >
      <LoginContent />
    </Suspense>
  );
}
