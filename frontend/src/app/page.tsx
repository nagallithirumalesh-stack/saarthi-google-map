import Link from "next/link";
import { ArrowRight, MapPin, Route, ShieldCheck } from "lucide-react";
import { CorridorCards } from "@/components/CorridorCards";
import { HeroBanner } from "@/components/HeroBanner";
import { Navbar } from "@/components/Navbar";
import { SpotlightDestinations } from "@/components/SpotlightDestinations";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#f4f7fc] dark:bg-[#0b1120]">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-8 px-4 pb-28 pt-4 sm:space-y-10 sm:px-6 sm:pt-6 lg:pb-14">
        {/* Commanding full-bleed hero with integrated live trip search */}
        <HeroBanner />

        {/* Open-canvas Trending Destinations (peeks cleanly above desktop fold) */}
        <section>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                Trending Destinations
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                Live weather right now — tap any place to launch an itinerary.
              </p>
            </div>
            <Link
              href="/planner"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-brand-600 transition hover:gap-1.5 hover:text-brand-700 sm:text-sm dark:text-sky-400"
            >
              Open Planner
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <SpotlightDestinations showSearch={false} />
        </section>

        {/* Open-canvas horizontal Road-Trip Corridors carousel */}
        <section>
          <div className="mb-4">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Popular Road Trips
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              Curated Indian highway corridors with real distances, stops, and cost estimates.
            </p>
          </div>
          <CorridorCards mode="link" />
        </section>

        {/* Quiet, refined bottom trust row (no loud boxy bar competing with hero) */}
        <footer className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-slate-200/80 pt-6 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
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
