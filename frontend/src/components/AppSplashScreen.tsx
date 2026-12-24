"use client";

import { SaarthiLogo } from "@/components/SaarthiLogo";

interface AppSplashScreenProps {
  title?: string;
  subtitle?: string;
  badge?: string;
}

/**
 * Full-screen branded 2D flat-vector loading splash for Saarthi.
 * Used during route transitions, auth verification, and sign-in handoff.
 */
export function AppSplashScreen({
  title = "Preparing your journey...",
  subtitle = "Connecting live maps, weather & your travel workspace",
  badge = "Saarthi Travel Pass",
}: AppSplashScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-sky-50 via-white to-slate-50 px-6 text-center dark:from-slate-950 dark:via-slate-900 dark:to-slate-950"
    >
      {/* Subtle decorative sky glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 h-72 w-72 rounded-full bg-brand-200/40 blur-3xl dark:bg-brand-900/25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 h-64 w-64 rounded-full bg-sky-200/40 blur-3xl dark:bg-sky-900/20"
      />

      <div className="relative flex w-full max-w-sm flex-col items-center">
        {/* Brand mark with gentle float */}
        <div className="animate-gentle-float mb-4">
          <SaarthiLogo size="lg" href="" />
        </div>

        {/* Crisp pill badge */}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200/80 bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-700 shadow-sm dark:border-brand-800 dark:bg-slate-800 dark:text-sky-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {badge}
        </span>

        {/* 2D flat-vector scenic highway arc with gliding dot */}
        <div className="relative mt-6 w-full max-w-[320px]">
          <svg
            viewBox="0 0 340 112"
            fill="none"
            className="mx-auto h-28 w-full overflow-visible"
            aria-hidden="true"
          >
            {/* Sun */}
            <circle cx="272" cy="24" r="14" fill="#FDE68A" />
            <circle cx="272" cy="24" r="8.5" fill="#FBBF24" />
            {/* Drifting cloud */}
            <g className="animate-drift-slow">
              <rect x="64" y="18" width="44" height="12" rx="6" fill="#DBEAFE" className="dark:fill-slate-700" />
              <circle cx="80" cy="18" r="8" fill="#DBEAFE" className="dark:fill-slate-700" />
            </g>
            {/* Rolling hills */}
            <path
              d="M12 104 C58 54, 114 60, 168 88 C218 112, 268 58, 328 104 Z"
              fill="#DBEAFE"
              fillOpacity="0.85"
              className="dark:fill-slate-800"
            />
            <path
              d="M4 108 C76 74, 152 80, 224 98 C272 110, 304 90, 336 108 Z"
              fill="#BFDBFE"
              fillOpacity="0.65"
              className="dark:fill-slate-700"
            />
            {/* Soft dashed track */}
            <path
              d="M 36 86 C 120 18, 220 118, 304 42"
              stroke="#CBD5E1"
              strokeWidth="2.5"
              strokeDasharray="5 7"
              strokeLinecap="round"
              className="dark:stroke-slate-600"
            />
            {/* Animated gradient route stroke */}
            <path
              d="M 36 86 C 120 18, 220 118, 304 42"
              stroke="url(#saarthiSplashGrad)"
              strokeWidth="4"
              strokeLinecap="round"
              className="animate-route-draw"
            />
            {/* Origin & Destination pins */}
            <circle cx="36" cy="86" r="6.5" fill="#059669" stroke="#FFFFFF" strokeWidth="2.5" />
            <circle cx="304" cy="42" r="7" fill="#E11D48" stroke="#FFFFFF" strokeWidth="2.5" />
            <defs>
              <linearGradient id="saarthiSplashGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#059669" />
                <stop offset="50%" stopColor="#1D6BF3" />
                <stop offset="100%" stopColor="#E11D48" />
              </linearGradient>
            </defs>
          </svg>

          {/* Gliding dot matching PlanningLoader motion path */}
          <div className="pointer-events-none absolute inset-0">
            <span
              className="animate-vehicle-glide flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 shadow-glow ring-2 ring-white dark:ring-slate-900"
              style={{ position: "absolute", top: 0, left: 0 }}
            />
          </div>
        </div>

        {/* Crisp title + subtitle */}
        <h2 className="mt-4 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          {subtitle}
        </p>

        {/* Sleek shimmer progress bar */}
        <div className="relative mt-6 h-1.5 w-52 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
          <div className="animate-shimmer absolute inset-y-0 left-0 w-2/3 rounded-full bg-gradient-to-r from-brand-500 via-sky-400 to-brand-600" />
        </div>
      </div>
    </div>
  );
}
