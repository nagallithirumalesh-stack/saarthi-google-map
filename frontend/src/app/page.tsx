import Link from "next/link";
import { ArrowRight, MapPin, Route, ShieldCheck } from "lucide-react";
import { CorridorCards } from "@/components/CorridorCards";
import { HeroBanner } from "@/components/HeroBanner";
import { Navbar } from "@/components/Navbar";
import { RecentTripStrip } from "@/components/RecentTripStrip";
import { SpotlightDestinations } from "@/components/SpotlightDestinations";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#f4f7fc] dark:bg-[#0b1120]">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-4 px-4 pb-24 pt-3 sm:space-y-5 sm:px-6 sm:pt-4 lg:pb-8">
        {/* Commanding compact hero with From → To → Days command bar */}
        <div className="animate-fade-up">
          <HeroBanner />
        </div>

        {/* Zero-clutter 1-click resume bar (renders only when a user has a saved trip) */}
        <div className="animate-fade-up anim-delay-1">
          <RecentTripStrip />
        </div>

        {/* Open-canvas Trending Destinations with live weather + distance pills */}
        <section className="animate-fade-up anim-delay-2">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                Trending Destinations
              </h2>
              <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 sm:inline-block dark:bg-emerald-950/40 dark:text-emerald-300">
                Live Weather
              </span>
            </div>
            <Link
              href="/planner"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-brand-600 transition hover:gap-1.5 hover:text-brand-700 dark:text-sky-400"
            >
              Open Planner
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <SpotlightDestinations showSearch={false} />
        </section>

        {/* Open-canvas horizontal Road-Trip Corridors carousel */}
        <section className="animate-fade-up anim-delay-3">
          <div className="mb-2 flex items-baseline gap-2.5">
            <h2 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg dark:text-white">
              Popular Road Trips
            </h2>
            <span className="hidden text-xs font-medium text-slate-500 sm:inline dark:text-slate-400">
              Curated highways with distances &amp; cost estimates
            </span>
          </div>
          <CorridorCards mode="link" />
        </section>

        {/* Quiet, refined single-row footer */}
        <footer className="animate-fade-up anim-delay-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-slate-200/80 pt-3.5 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Route className="h-3.5 w-3.5 text-brand-600" />
            Saarthi-Powered Travel Plans
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-rose-500" />
            Real OpenStreetMap &amp; OSRM Routing
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            100% Free &amp; Instant Access
          </span>
        </footer>
      </main>
    </div>
  );
}
