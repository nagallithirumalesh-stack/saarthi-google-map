"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowRight, Calendar, Play } from "lucide-react";
import { HomeLiveBadge } from "@/components/HomeLiveBadge";
import { isAuthenticatedClient } from "@/lib/auth";
import { MEDIA } from "@/lib/media";

const QUICK_CHIPS = [
  { label: "Hyderabad → Goa", prompt: "Plan a 3-day relaxed trip from Hyderabad to Goa" },
  { label: "Bengaluru → Coorg", prompt: "Plan a 3-day scenic Bengaluru to Coorg drive" },
  { label: "Tirupati → Bengaluru", prompt: "Plan a 2-day Tirupati to Bengaluru road trip" },
];

export function HeroBanner() {
  const router = useRouter();
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [days, setDays] = useState(3);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const o = origin.trim();
    const d = destination.trim();
    const target = !o && !d
      ? "/planner"
      : `/planner?prompt=${encodeURIComponent(
          o && d
            ? `Plan a ${days}-day road trip from ${o} to ${d}`
            : `Plan a ${days}-day road trip to ${d || o}`
        )}`;
    if (!isAuthenticatedClient()) {
      router.push(`/login?next=${encodeURIComponent(target)}`);
      return;
    }
    router.push(target);
  }

  return (
    <section className="relative overflow-hidden rounded-3xl bg-slate-900 shadow-[0_18px_45px_-22px_rgba(15,23,42,0.45)]">
      {/* Full-bleed vibrant coastal highway + jet — object position keeps tailfin & wings unclipped */}
      <img
        src={MEDIA.hero}
        alt="Coastal mountain highway under bright blue sky with passenger jet"
        className="absolute inset-0 h-full w-full object-cover object-[78%_14%] sm:object-[right_18%]"
      />
      {/* Valid Tailwind v3 directional scrim: bold contrast on left, crystal-clear jet on right */}
      <div className="pointer-events-none absolute inset-0 bg-slate-950/45 sm:bg-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/55 to-slate-950/15" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/10" />

      <div className="relative z-10 flex min-h-[258px] flex-col justify-between px-5 py-5 sm:min-h-[296px] sm:px-8 sm:py-6 lg:px-10">
        {/* Top row: single live status badge */}
        <div className="flex items-center justify-between gap-2">
          <HomeLiveBadge overlay />
        </div>

        {/* Center-bottom headline + Google-Flights-style From/To/Days command pill */}
        <div className="mt-4 max-w-2xl sm:mt-5">
          <h1 className="text-[1.85rem] font-extrabold leading-[1.06] tracking-tight text-white drop-shadow-sm sm:text-4xl lg:text-[2.75rem]">
            Plan Smart. Travel <span className="text-sky-300">Better.</span>
          </h1>
          <p className="mt-1.5 max-w-lg text-xs font-medium text-white/85 sm:text-[13px]">
            Real OSRM road routes, live Open-Meteo weather, and instant day-by-day plans.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-3.5 grid grid-cols-1 gap-1.5 rounded-2xl border border-white/25 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl sm:grid-cols-[1fr_1fr_auto_auto] sm:items-center sm:gap-1 dark:bg-slate-900/95"
          >
            <div className="relative flex items-center border-b border-slate-200/80 sm:border-b-0 sm:border-r dark:border-slate-700">
              <span className="ml-3 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="From city"
                aria-label="Origin city"
                className="h-9 w-full bg-transparent px-2.5 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none dark:text-white"
              />
            </div>

            <div className="relative flex items-center border-b border-slate-200/80 sm:border-b-0 sm:border-r dark:border-slate-700">
              <span className="ml-3 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="To destination"
                aria-label="Destination city"
                className="h-9 w-full bg-transparent px-2.5 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none dark:text-white"
              />
            </div>

            <div className="flex h-9 items-center gap-2 px-3 sm:px-2.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                aria-label="Trip duration"
                className="w-full cursor-pointer border-0 bg-transparent text-xs font-extrabold leading-normal text-slate-800 outline-none sm:w-auto dark:text-white"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d} className="text-slate-900">
                    {d} {d === 1 ? "Day" : "Days"}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-5 text-xs font-extrabold text-white shadow-glow transition hover:bg-brand-700 sm:text-sm"
            >
              Plan Trip
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          {/* Compact single-line quick chips + Live Demo */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {QUICK_CHIPS.map((chip) => (
              <Link
                key={chip.label}
                href={`/planner?prompt=${encodeURIComponent(chip.prompt)}`}
                className="rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md transition hover:bg-white/25"
              >
                {chip.label}
              </Link>
            ))}
            <Link
              href="/planner?demo=1"
              className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-slate-950/40 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-md transition hover:bg-slate-950/60"
            >
              <Play className="h-2.5 w-2.5 fill-current" />
              Live Demo
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
