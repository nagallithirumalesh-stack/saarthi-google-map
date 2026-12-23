"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowRight, Play, Search } from "lucide-react";
import Link from "next/link";
import { HomeLiveBadge } from "@/components/HomeLiveBadge";
import { MEDIA } from "@/lib/media";

const QUICK_CHIPS = [
  { label: "Hyderabad → Goa", prompt: "Plan a 3-day relaxed trip from Hyderabad to Goa" },
  { label: "Bengaluru → Coorg", prompt: "Plan a 3-day scenic Bengaluru to Coorg drive" },
  { label: "Tirupati → Bengaluru", prompt: "Plan a 2-day Tirupati to Bengaluru road trip" },
];

export function HeroBanner() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) {
      router.push("/planner");
      return;
    }
    const prompt =
      cleaned.toLowerCase().includes(" to ") || cleaned.toLowerCase().startsWith("plan ")
        ? cleaned
        : `Plan a 3-day road trip to ${cleaned}`;
    router.push(`/planner?prompt=${encodeURIComponent(prompt)}`);
  }

  return (
    <section className="relative overflow-hidden rounded-3xl bg-slate-900 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.35)]">
      {/* Full-bleed crisp photography — airplane stays clear in upper-right sky */}
      <img
        src={MEDIA.hero}
        alt="Coastal mountain highway under bright blue sky with passenger jet"
        className="absolute inset-0 h-full w-full object-cover object-[78%_30%] sm:object-right"
      />
      {/* Valid Tailwind v3 directional scrim: crisp white text contrast on both mobile & desktop */}
      <div className="pointer-events-none absolute inset-0 bg-slate-950/45 sm:bg-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/50 to-slate-950/15" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/15" />

      <div className="relative z-10 flex min-h-[260px] flex-col justify-between px-5 py-5 sm:min-h-[295px] sm:px-9 sm:py-7 lg:min-h-[310px]">
        {/* Top single clean live badge */}
        <HomeLiveBadge overlay />

        {/* Headline + Integrated Search Bar */}
        <div className="mt-5 max-w-xl sm:mt-6">
          <h1 className="text-[1.95rem] font-extrabold leading-[1.06] tracking-tight text-white drop-shadow-sm sm:text-4xl lg:text-[2.95rem]">
            Plan Smart. Travel <span className="text-sky-300">Better.</span>
          </h1>

          <p className="mt-2 max-w-md text-xs font-medium leading-relaxed text-white/85 sm:text-sm">
            Real road routes, live weather, and personalized itineraries — instant, no login needed.
          </p>

          {/* Integrated glassy command search bar */}
          <form
            onSubmit={handleSubmit}
            className="mt-4 flex flex-col gap-1.5 rounded-2xl border border-white/25 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl sm:flex-row sm:items-center dark:bg-slate-900/95"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search city or route (e.g. Goa, Leh)..."
                aria-label="Search any route or destination"
                className="h-10 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-5 text-sm font-bold text-white shadow-glow transition hover:bg-brand-700"
            >
              Start Planning
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Subtle quick-launch chips + Live Demo link */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {QUICK_CHIPS.map((chip) => (
              <Link
                key={chip.label}
                href={`/planner?prompt=${encodeURIComponent(chip.prompt)}`}
                className="rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md transition hover:bg-white/25"
              >
                {chip.label}
              </Link>
            ))}
            <Link
              href="/planner?demo=1"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-slate-950/35 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md transition hover:bg-slate-950/55"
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
