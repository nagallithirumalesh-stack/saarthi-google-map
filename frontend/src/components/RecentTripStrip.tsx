"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Clock, IndianRupee } from "lucide-react";
import { loadLocalTrips } from "@/lib/localStore";
import type { Trip } from "@/types";

export function RecentTripStrip() {
  const [recent, setRecent] = useState<Trip | null>(null);

  useEffect(() => {
    const trips = loadLocalTrips();
    if (trips.length > 0) setRecent(trips[0]);
  }, []);

  if (!recent) return null;

  return (
    <Link
      href={`/planner?tripId=${recent.id}`}
      className="group flex items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-white px-4 py-2.5 shadow-sm transition hover:border-brand-300 hover:shadow-card dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-brand-700 dark:bg-brand-900/40 dark:text-sky-300">
          Continue
        </span>
        <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
          {recent.origin} → {recent.destination}
        </span>
        <span className="hidden items-center gap-2 text-xs font-medium text-slate-500 sm:inline-flex">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {recent.duration_days}d
          </span>
          <span className="inline-flex items-center font-semibold text-slate-700 dark:text-slate-200">
            <IndianRupee className="h-3 w-3" />
            {Math.round(recent.budget_estimate).toLocaleString("en-IN")}
          </span>
        </span>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-brand-600 transition group-hover:translate-x-0.5 dark:text-sky-400">
        Resume
        <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </Link>
  );
}
