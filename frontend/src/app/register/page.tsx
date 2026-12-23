"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Loader2, Lock, Mail, User, UserPlus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { setAuth } from "@/lib/auth";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { SaarthiLogo } from "@/components/SaarthiLogo";
import { MEDIA } from "@/lib/media";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      errors.fullName = "Full name must be at least 2 characters.";
    }
    if (!email.trim() || !email.includes("@")) {
      errors.email = "Please enter a valid email address.";
    }
    if (password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match.";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    setApiError(null);
    try {
      const res = await api.register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      setAuth(res.access_token, res.user);
      router.push("/planner");
    } catch (err) {
      setApiError(err instanceof ApiError ? err.message : "Unable to register.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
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
            Create Your Account
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Start planning smart Indian road trips for free
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-3.5">
          {apiError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
              {apiError}
            </div>
          )}

          <div>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className={`w-full rounded-xl border bg-slate-50/80 py-3 pl-10 pr-4 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-brand-500/25 dark:bg-slate-800 dark:text-white ${
                  fieldErrors.fullName ? "border-red-400" : "border-slate-200 focus:border-brand-500 dark:border-slate-700"
                }`}
              />
            </div>
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName}</p>
            )}
          </div>

          <div>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className={`w-full rounded-xl border bg-slate-50/80 py-3 pl-10 pr-4 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-brand-500/25 dark:bg-slate-800 dark:text-white ${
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
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 8 characters)"
                className={`w-full rounded-xl border bg-slate-50/80 py-3 pl-10 pr-4 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-brand-500/25 dark:bg-slate-800 dark:text-white ${
                  fieldErrors.password ? "border-red-400" : "border-slate-200 focus:border-brand-500 dark:border-slate-700"
                }`}
              />
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm Password"
                className={`w-full rounded-xl border bg-slate-50/80 py-3 pl-10 pr-4 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-brand-500/25 dark:bg-slate-800 dark:text-white ${
                  fieldErrors.confirmPassword
                    ? "border-red-400"
                    : "border-slate-200 focus:border-brand-500 dark:border-slate-700"
                }`}
              />
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.confirmPassword}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-glow transition hover:bg-brand-700 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-xs font-medium text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          <span>or</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        </div>

        <GoogleSignInButton onError={(msg) => setApiError(msg)} label="Sign up with Google" />

        <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-brand-600 hover:underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
