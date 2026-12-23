"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Compass,
  Landmark,
  Loader2,
  LogOut,
  Mountain,
  Save,
  Sparkles,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { clearAuth, getStoredUser } from "@/lib/auth";
import { signOutFirebase } from "@/lib/firebase";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import type { BudgetTier, TravelStyle, User } from "@/types";

const BUDGET_TIERS: { value: BudgetTier; label: string; range: string }[] = [
  { value: "budget", label: "Budget", range: "₹1k–2k / night" },
  { value: "moderate", label: "Moderate", range: "₹2k–4k / night" },
  { value: "comfort", label: "Comfort", range: "₹4k–8k / night" },
  { value: "luxury", label: "Luxury", range: "₹10k+ / night" },
];

const TRAVEL_STYLES: { value: TravelStyle; label: string; hint: string; icon: typeof Mountain }[] = [
  { value: "adventure", label: "Adventure", hint: "Treks & thrills", icon: Mountain },
  { value: "relaxed", label: "Relaxed", hint: "Slow & scenic", icon: Sparkles },
  { value: "cultural", label: "Cultural", hint: "History & arts", icon: Landmark },
  { value: "balanced", label: "Balanced", hint: "Mix of both", icon: Compass },
  { value: "family", label: "Family", hint: "All ages", icon: Users },
  { value: "fast-paced", label: "Fast-Paced", hint: "Pack it all in", icon: Zap },
];

const INTEREST_OPTIONS = [
  "scenic",
  "nature",
  "heritage",
  "culture",
  "food",
  "adventure",
  "coffee",
  "beach",
  "waterfall",
  "temple",
  "sunset",
];

const CURRENCIES = [
  { code: "INR", symbol: "₹", label: "INR" },
  { code: "USD", symbol: "$", label: "USD" },
  { code: "EUR", symbol: "€", label: "EUR" },
];

export default function PreferencesPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [budgetTier, setBudgetTier] = useState<BudgetTier>("moderate");
  const [travelStyle, setTravelStyle] = useState<TravelStyle>("balanced");
  const [interests, setInterests] = useState<string[]>(["scenic", "food", "culture"]);
  const [currency, setCurrency] = useState("INR");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    setUser(getStoredUser());
    api
      .getPreferences()
      .then((pref) => {
        setBudgetTier(pref.budget_tier);
        setTravelStyle(pref.travel_style);
        setInterests(pref.interests);
        setCurrency(pref.preferred_currency);
      })
      .catch((err) => {
        setMessage({
          type: "error",
          text: err instanceof ApiError ? err.message : "Could not load preferences.",
        });
      })
      .finally(() => setLoading(false));
  }, []);

  function toggleInterest(tag: string) {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  function handleLogout() {
    clearAuth();
    void signOutFirebase();
    router.push("/login");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await api.updatePreferences({
        budget_tier: budgetTier,
        travel_style: travelStyle,
        interests,
        preferred_currency: currency,
      });
      setMessage({
        type: "success",
        text: "Saved — future Saarthi plans will adapt automatically.",
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to save preferences.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthGuard>
      <AppShell title="Profile & Preferences">
        <div className="mx-auto max-w-2xl space-y-4">
          {/* Clean Profile Summary Card */}
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white shadow-glow">
                {(user?.full_name || "S").charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-white">
                  {user?.full_name || "Saarthi Traveler"}
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {user?.email || "Signed in"}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 capitalize text-brand-700 dark:bg-brand-900/40 dark:text-sky-300">
                    {budgetTier}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {travelStyle}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {currency}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 sm:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </section>

          {/* Main Preferences Card */}
          {loading ? (
            <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-slate-900">
              <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
                ))}
              </div>
              <div className="h-4 w-1/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
                ))}
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-soft dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Budget Tier */}
              <div className="p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-brand-600" />
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Budget Tier
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Sets the default hotel and dining level for new trips.
                </p>

                <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {BUDGET_TIERS.map((tier) => {
                    const active = budgetTier === tier.value;
                    return (
                      <button
                        key={tier.value}
                        type="button"
                        onClick={() => setBudgetTier(tier.value)}
                        className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                          active
                            ? "border-brand-600 bg-brand-600 text-white shadow-glow"
                            : "border-slate-200 bg-slate-50/70 text-slate-800 hover:border-brand-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100"
                        }`}
                      >
                        <span className="text-xs font-extrabold">{tier.label}</span>
                        <span
                          className={`mt-0.5 text-[10px] font-medium ${
                            active ? "text-white/85" : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {tier.range}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Travel Style */}
              <div className="p-5 sm:p-6">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Travel Style
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Shapes daily pacing and the types of stops Saarthi prioritizes.
                </p>

                <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TRAVEL_STYLES.map((style) => {
                    const Icon = style.icon;
                    const active = travelStyle === style.value;
                    return (
                      <button
                        key={style.value}
                        type="button"
                        onClick={() => setTravelStyle(style.value)}
                        className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left transition ${
                          active
                            ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600 dark:bg-brand-900/30"
                            : "border-slate-200 bg-slate-50/70 hover:border-brand-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70"
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                            active
                              ? "bg-brand-600 text-white"
                              : "bg-white text-slate-600 shadow-sm dark:bg-slate-900 dark:text-slate-300"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                            {style.label}
                          </p>
                          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                            {style.hint}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interests */}
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Interests
                  </h2>
                  <span className="text-[11px] font-bold text-brand-600">
                    {interests.length} selected
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {INTEREST_OPTIONS.map((tag) => {
                    const active = interests.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleInterest(tag)}
                        className={`inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                          active
                            ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Currency */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Currency
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Preferred display currency for estimates.
                  </p>
                </div>
                <div className="inline-flex rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
                  {CURRENCIES.map((c) => {
                    const active = currency === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setCurrency(c.code)}
                        className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                          active
                            ? "bg-white text-brand-700 shadow-sm dark:bg-slate-900 dark:text-sky-300"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                        }`}
                      >
                        {c.symbol} {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Footer Action Row */}
              <div className="flex flex-col gap-3 bg-slate-50/70 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 dark:bg-slate-800/40">
                <div className="min-h-[1.25rem]">
                  {message && (
                    <p
                      className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                        message.type === "success" ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {message.type === "success" && <Check className="h-3.5 w-3.5" />}
                      {message.text}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-600 px-7 text-sm font-bold text-white shadow-glow transition hover:bg-brand-700 disabled:opacity-60 sm:w-auto"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {saving ? "Saving..." : "Save Preferences"}
                </button>
              </div>
            </form>
          )}
        </div>
      </AppShell>
    </AuthGuard>
  );
}
