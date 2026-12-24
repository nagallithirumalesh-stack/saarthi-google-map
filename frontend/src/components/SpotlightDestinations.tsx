"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, CloudSun, Search } from "lucide-react";
import { api } from "@/lib/api";
import { DestinationDetailModal } from "@/components/DestinationDetailModal";
import { MEDIA } from "@/lib/media";
import { fetchOpenMeteoBatch, wmoCondition } from "@/lib/weather";
import type { SpotlightDestination } from "@/types";

const FALLBACK_SPOTS: SpotlightDestination[] = [
  {
    id: "jaipur",
    name: "Jaipur",
    state: "Rajasthan",
    image_key: "jaipur",
    lat: 26.9124,
    lng: 75.7873,
    recommended_days: 3,
    prompt: "Plan a 3-day trip from New Delhi to Jaipur",
    temperature_c: null,
    condition: null,
    is_live: false,
  },
  {
    id: "mysuru",
    name: "Mysuru",
    state: "Karnataka",
    image_key: "mysuru",
    lat: 12.2958,
    lng: 76.6394,
    recommended_days: 2,
    prompt: "Plan a 2-day trip from Bengaluru to Mysuru",
    temperature_c: null,
    condition: null,
    is_live: false,
  },
  {
    id: "goa",
    name: "Goa",
    state: "Goa",
    image_key: "goa",
    lat: 15.2993,
    lng: 74.124,
    recommended_days: 3,
    prompt: "Plan a 3-day relaxed trip from Hyderabad to Goa",
    temperature_c: null,
    condition: null,
    is_live: false,
  },
  {
    id: "kerala",
    name: "Kerala",
    state: "Munnar Hills",
    image_key: "munnar",
    lat: 10.0889,
    lng: 77.0595,
    recommended_days: 3,
    prompt: "Plan a 3-day trip from Kochi to Munnar",
    temperature_c: null,
    condition: null,
    is_live: false,
  },
];

const SPOT_META: Record<string, { km: string; from: string }> = {
  jaipur: { km: "280 km", from: "Delhi" },
  mysuru: { km: "145 km", from: "Bengaluru" },
  goa: { km: "630 km", from: "Hyderabad" },
  kerala: { km: "127 km", from: "Kochi" },
};

function resolveSpotImage(key: string): string {
  const map: Record<string, string> = {
    jaipur: MEDIA.jaipur,
    mysuru: MEDIA.mysuru,
    goa: MEDIA.goa,
    munnar: MEDIA.munnar,
  };
  return map[key] || MEDIA.hero;
}

export function SpotlightDestinations({ showSearch = true }: { showSearch?: boolean }) {
  const router = useRouter();
  const [spots, setSpots] = useState<SpotlightDestination[]>(FALLBACK_SPOTS);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [quickQuery, setQuickQuery] = useState("");
  const [selectedSpot, setSelectedSpot] = useState<SpotlightDestination | null>(null);

  useEffect(() => {
    let active = true;

    async function loadLiveSpotlight() {
      try {
        const res = await Promise.race([
          api.getSpotlight(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("timeout")), 2200)
          ),
        ]);
        if (active && res.destinations?.some((d) => d.temperature_c !== null)) {
          setSpots(res.destinations);
          return;
        }
      } catch {
        // Fall through to direct browser Open-Meteo call
      }

      try {
        const batch = await fetchOpenMeteoBatch(
          FALLBACK_SPOTS.map((s) => ({ lat: s.lat, lng: s.lng }))
        );
        if (!active) return;
        setSpots(
          FALLBACK_SPOTS.map((spot, idx) => {
            const w = batch[idx];
            if (!w) return spot;
            return {
              ...spot,
              temperature_c: w.temperature_c,
              condition: wmoCondition(w.weather_code),
              is_live: true,
            };
          })
        );
      } catch {
        // Keep clean fallback cards without crashing
      } finally {
        if (active) setWeatherLoading(false);
      }
    }

    void loadLiveSpotlight();
    return () => {
      active = false;
    };
  }, []);

  function handleQuickPlan(e: FormEvent) {
    e.preventDefault();
    const cleaned = quickQuery.trim();
    if (cleaned.length < 2) return;
    const prompt =
      cleaned.toLowerCase().includes(" to ") || cleaned.toLowerCase().startsWith("plan ")
        ? cleaned
        : `Plan a 3-day road trip to ${cleaned}`;
    router.push(`/planner?prompt=${encodeURIComponent(prompt)}`);
  }

  return (
    <div className="space-y-4">
      {/* Compact anywhere-on-Earth live search launcher */}
      {showSearch && (
        <form
          onSubmit={handleQuickPlan}
          className="flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/80 p-1.5 sm:flex-row sm:items-center dark:border-slate-700 dark:bg-slate-800/60"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search any route or city (e.g. Hyderabad to Goa, Leh, Paris)..."
              aria-label="Quick trip search"
              className="h-10 w-full rounded-xl bg-transparent pl-9 pr-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700"
          >
            Plan Live
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {/* Spotlight cards with real-time Open-Meteo weather + route distance hierarchy */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3.5">
        {spots.map((dest, idx) => {
          const meta = SPOT_META[dest.id];
          return (
            <button
              key={dest.id}
              type="button"
              onClick={() => setSelectedSpot(dest)}
              style={{ animationDelay: `${idx * 65}ms` }}
              className="animate-fade-up card-interactive group relative aspect-[16/10] w-full overflow-hidden rounded-2xl text-left shadow-sm hover:shadow-card focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <img
                src={resolveSpotImage(dest.image_key)}
                alt={dest.name}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />

              {dest.temperature_c !== null ? (
                <span className="animate-pop-in absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-slate-950/65 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                  <CloudSun className="h-3 w-3 text-amber-300" />
                  {dest.temperature_c}°C
                </span>
              ) : weatherLoading ? (
                <span className="skeleton absolute right-2 top-2 h-4 w-11 rounded-full opacity-70" aria-hidden="true" />
              ) : null}

              <div className="absolute bottom-2 left-2.5 right-2.5 text-white sm:bottom-2.5 sm:left-3">
                <p className="text-[13px] font-extrabold leading-tight drop-shadow sm:text-sm">
                  {dest.name}
                </p>
                <p className="mt-0.5 flex items-center justify-between gap-1 truncate text-[10px] font-medium text-white/85">
                  <span className="truncate">
                    {dest.condition ? `${dest.condition} · ${dest.recommended_days}d` : dest.state}
                  </span>
                  {meta && (
                    <span className="hidden shrink-0 rounded bg-white/20 px-1.5 py-px text-[9px] font-bold text-white backdrop-blur sm:inline">
                      {meta.km}
                    </span>
                  )}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive live destination info modal */}
      <DestinationDetailModal
        destination={selectedSpot}
        imageSrc={selectedSpot ? resolveSpotImage(selectedSpot.image_key) : MEDIA.hero}
        onClose={() => setSelectedSpot(null)}
      />
    </div>
  );
}
