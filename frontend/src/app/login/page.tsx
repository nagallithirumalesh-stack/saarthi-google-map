"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { Eye, EyeOff, Loader2, Lock, LogIn, Mail } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { setAuth } from "@/lib/auth";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { SaarthiLogo } from "@/components/SaarthiLogo";
import { MEDIA } from "@/lib/media";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionExpired = searchParams.get("expired") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errors: { email?: string; password?: string } = {};
    if (!email.trim() || !email.includes("@")) {
      errors.email = "Please enter a valid email address.";
    }
    if (!password) {
      errors.password = "Password is required.";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    setApiError(null);
    try {
      const res = await api.login({ email: email.trim(), password });
      setAuth(res.access_token, res.user);
      router.push("/planner");
    } catch (err) {
      setApiError(err instanceof ApiError ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      {/* Scenic soft-blue blurred backdrop matching TripVista auth card */}
      <img
        src={MEDIA.hero}
        alt=""
        className="absolute inset-0 h-full w-full scale-105 object-cover blur-[2px]"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-sky-100/85 via-white/75 to-blue-200/80 dark:from-slate-950/90 dark:via-slate-900/85 dark:to-brand-900/70" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/80 bg-white/92 p-6 shadow-2xl backdrop-blur-xl sm:p-8 dark:border-slate-700 dark:bg-slate-900/92">
        <div className="flex flex-col items-center text-center">
          <SaarthiLogo size="lg" href="/" />
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900 dark:text-white">
            Welcome Back!
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sign in to continue your journey
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {sessionExpired && !apiError && (
            <div className="rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-sm font-medium text-brand-800">
              Your session expired or was reset. Please sign in again to continue.
            </div>
          )}
          {apiError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
              {apiError}
            </div>
          )}

          <div>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className={`w-full rounded-xl border bg-slate-50/80 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-2 focus:ring-brand-500/25 dark:bg-slate-800 dark:text-white ${
                  fieldErrors.email ? "border-red-400" : "border-slate-200 focus:border-brand-500 dark:border-slate-700"
                }`}
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                type={showPwd ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className={`w-full rounded-xl border bg-slate-50/80 py-3 pl-10 pr-10 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-2 focus:ring-brand-500/25 dark:bg-slate-800 dark:text-white ${
                  fieldErrors.password ? "border-red-400" : "border-slate-200 focus:border-brand-500 dark:border-slate-700"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Toggle password visibility"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
            )}
            <div className="mt-2 flex justify-end">
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-brand-600 hover:underline dark:text-sky-400"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-glow transition hover:bg-brand-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs font-medium text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          <span>or</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        </div>

        <div className="space-y-2.5">
          <GoogleSignInButton onError={(msg) => setApiError(msg)} />
          <Link
            href="/register"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Create New Account
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4f7fc]" />}>
      <LoginForm />
    </Suspense>
  );
}
