import Link from "next/link";
import { ArrowRight, MapPin, Play, Route, ShieldCheck, Sparkles } from "lucide-react";
import { CorridorCards } from "@/components/CorridorCards";
import { Navbar } from "@/components/Navbar";
import { MEDIA } from "@/lib/media";

const SPOTLIGHT_DESTINATIONS = [
  { name: "Jaipur", image: MEDIA.jaipur, prompt: "Plan a 3-day trip from New Delhi to Jaipur" },
  { name: "Mysuru", image: MEDIA.mysuru, prompt: "Plan a 2-day trip from Bengaluru to Mysuru" },
  { name: "Goa", image: MEDIA.goa, prompt: "Plan a 3-day relaxed trip from Hyderabad to Goa" },
  { name: "Kerala", image: MEDIA.munnar, prompt: "Plan a 3-day trip from Kochi to Munnar" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#f4f7fc] dark:bg-[#0b1120]">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-5 px-4 pb-28 pt-4 sm:space-y-7 sm:px-6 sm:pt-6 lg:pb-12">
        {/* Editorial Hero Card: zero washed-out fog, zero text colliding with airplane */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-soft lg:grid lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
          {/* Copy Column */}
          <div className="flex flex-col justify-center px-5 pb-5 pt-6 sm:px-8 sm:py-10 lg:col-span-6 lg:px-12 lg:py-14">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-[11px] font-bold text-brand-700 dark:border-brand-900/50 dark:bg-brand-900/30 dark:text-sky-300">
              <Sparkles className="h-3 w-3" />
              Powered by Google Maps AI
            </span>

            <h1 className="mt-4 text-[2rem] font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Plan Smart.
              <br />
              Travel <span className="google-ai-gradient">Better.</span>
            </h1>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-500 sm:text-base dark:text-slate-400">
              Real road routes, live weather, and personalized day-by-day itineraries — built for
              every trip.
            </p>

            {/* Tight, confident side-by-side CTAs (no puffy full-width sausage stacks) */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-7">
              <Link
                href="/planner"
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand-600 px-5 text-sm font-bold text-white shadow-glow transition hover:-translate-y-0.5 hover:bg-brand-700 sm:h-12 sm:flex-none sm:px-7"
              >
                Start Planning
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/planner?demo=1"
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-slate-800 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700 sm:h-12 sm:flex-none sm:px-6 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-brand-500">
                  <Play className="h-2.5 w-2.5 fill-current" />
                </span>
                Live Demo
              </Link>
            </div>
          </div>

          {/* Crystal-clear vibrant scenic photography column */}
          <div className="relative mx-4 mb-4 h-44 overflow-hidden rounded-2xl sm:mx-8 sm:mb-8 sm:h-64 lg:col-span-6 lg:m-0 lg:h-full lg:min-h-[380px] lg:rounded-none">
            <img
              src={MEDIA.hero}
              alt="Coastal mountain highway under bright blue sky with passenger jet"
              className="h-full w-full object-cover object-right"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent lg:bg-gradient-to-r lg:from-white/15 lg:via-transparent lg:to-transparent" />
            <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/55 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Real-time routes · 24+ corridors
            </div>
          </div>
        </section>

        {/* Perfectly balanced single-row trust strip (replaces uneven boxy pastel cards) */}
        <section className="grid grid-cols-3 divide-x divide-slate-200/80 rounded-2xl border border-slate-200/80 bg-white py-3 shadow-sm sm:py-4 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col items-center justify-center gap-1 px-2 text-center sm:flex-row sm:gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900/40">
              <Route className="h-3.5 w-3.5" />
            </span>
            <span className="text-[11px] font-bold leading-tight text-slate-800 sm:text-sm dark:text-slate-100">
              Saarthi Plans
            </span>
          </div>

          <div className="flex flex-col items-center justify-center gap-1 px-2 text-center sm:flex-row sm:gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
              <ShieldCheck className="h-3.5 w-3.5" />
            </span>
            <span className="text-[11px] font-bold leading-tight text-slate-800 sm:text-sm dark:text-slate-100">
              Free &amp; Secure
            </span>
          </div>

          <div className="flex flex-col items-center justify-center gap-1 px-2 text-center sm:flex-row sm:gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-950/40">
              <MapPin className="h-3.5 w-3.5" />
            </span>
            <span className="text-[11px] font-bold leading-tight text-slate-800 sm:text-sm dark:text-slate-100">
              Live Maps
            </span>
          </div>
        </section>

        {/* "Where do you want to go?" — Spotlight Tiles + Horizontal 24-Route Carousel */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                <MapPin className="h-4.5 w-4.5 shrink-0 text-brand-600 sm:h-5 sm:w-5" />
                Where do you want to go?
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                Pick a destination or plan anywhere on Earth.
              </p>
            </div>
            <Link
              href="/planner"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 transition hover:bg-brand-600 hover:text-white dark:bg-slate-800 dark:text-sky-300"
            >
              Explore <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-4">
            {SPOTLIGHT_DESTINATIONS.map((dest) => (
              <Link
                key={dest.name}
                href={`/planner?prompt=${encodeURIComponent(dest.prompt)}`}
                className="group relative aspect-[3/4] overflow-hidden rounded-2xl shadow-sm transition hover:-translate-y-0.5 hover:shadow-card sm:aspect-[4/3]"
              >
                <img
                  src={dest.image}
                  alt={dest.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent" />
                <span className="absolute bottom-2 left-2 text-[11px] font-extrabold text-white drop-shadow sm:bottom-3 sm:left-3.5 sm:text-sm">
                  {dest.name}
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <CorridorCards mode="link" />
          </div>
        </section>
      </main>
    </div>
  );
}
