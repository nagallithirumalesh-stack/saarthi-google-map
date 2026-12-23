"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Route, Search } from "lucide-react";
import { api } from "@/lib/api";
import { getCorridorImage } from "@/lib/media";
import type { CorridorSummary } from "@/types";

interface CorridorCardsProps {
  mode: "link" | "select";
  onSelect?: (prompt: string, origin: string, destination: string, days: number) => void;
}

const FALLBACK_CORRIDORS: CorridorSummary[] = [
  { id: "tirupati-bengaluru", title: "Tirupati to Bengaluru", origin: "Tirupati", destination: "Bengaluru", distance_km: 252, drive_duration_hours: 4.8, recommended_days: 2, highway: "NH 716 & NH 75", region: "South" },
  { id: "bengaluru-coorg", title: "Bengaluru to Coorg", origin: "Bengaluru", destination: "Coorg", distance_km: 265, drive_duration_hours: 5.5, recommended_days: 3, highway: "NH 275", region: "South" },
  { id: "chennai-pondicherry", title: "Chennai to Pondicherry", origin: "Chennai", destination: "Pondicherry", distance_km: 155, drive_duration_hours: 3.3, recommended_days: 2, highway: "East Coast Road (ECR)", region: "South" },
  { id: "hyderabad-goa", title: "Hyderabad to Goa", origin: "Hyderabad", destination: "Goa", distance_km: 630, drive_duration_hours: 11.5, recommended_days: 3, highway: "NH 65 & NH 52", region: "West" },
  { id: "kochi-munnar", title: "Kochi to Munnar", origin: "Kochi", destination: "Munnar", distance_km: 127, drive_duration_hours: 4.0, recommended_days: 3, highway: "NH 85", region: "South" },
  { id: "bengaluru-mysuru", title: "Bengaluru to Mysuru", origin: "Bengaluru", destination: "Mysuru", distance_km: 145, drive_duration_hours: 2.8, recommended_days: 2, highway: "NH 275 Expressway", region: "South" },
  { id: "vizag-araku", title: "Visakhapatnam to Araku Valley", origin: "Visakhapatnam", destination: "Araku Valley", distance_km: 114, drive_duration_hours: 3.5, recommended_days: 2, highway: "SH 39", region: "South" },
  { id: "bengaluru-ooty", title: "Bengaluru to Ooty", origin: "Bengaluru", destination: "Ooty", distance_km: 272, drive_duration_hours: 6.5, recommended_days: 3, highway: "NH 275 & NH 766", region: "South" },
  { id: "mumbai-lonavala", title: "Mumbai to Lonavala", origin: "Mumbai", destination: "Lonavala", distance_km: 83, drive_duration_hours: 2.2, recommended_days: 2, highway: "Mumbai–Pune Expressway", region: "West" },
  { id: "delhi-jaipur", title: "New Delhi to Jaipur", origin: "New Delhi", destination: "Jaipur", distance_km: 280, drive_duration_hours: 5.0, recommended_days: 3, highway: "NE 4", region: "North" },
  { id: "delhi-agra", title: "New Delhi to Agra", origin: "New Delhi", destination: "Agra", distance_km: 233, drive_duration_hours: 3.8, recommended_days: 2, highway: "Yamuna Expressway", region: "North" },
  { id: "kolkata-darjeeling", title: "Kolkata to Darjeeling", origin: "Kolkata", destination: "Darjeeling", distance_km: 615, drive_duration_hours: 12.5, recommended_days: 4, highway: "NH 12 & NH 27", region: "East" },
];

function buildRegionCounts(list: CorridorSummary[]): { regions: string[]; counts: Record<string, number> } {
  const counts: Record<string, number> = { All: list.length };
  const regions: string[] = ["All"];
  for (const c of list) {
    const r = c.region || "South";
    if (!(r in counts)) {
      counts[r] = 0;
      regions.push(r);
    }
    counts[r] += 1;
  }
  return { regions, counts };
}

const FALLBACK_META = buildRegionCounts(FALLBACK_CORRIDORS);

export function CorridorCards({ mode, onSelect }: CorridorCardsProps) {
  const [corridors, setCorridors] = useState<CorridorSummary[]>(FALLBACK_CORRIDORS);
  const [regions, setRegions] = useState<string[]>(FALLBACK_META.regions);
  const [regionCounts, setRegionCounts] = useState<Record<string, number>>(FALLBACK_META.counts);
  const [region, setRegion] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.race([
      api.getCorridors(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 2500)
      ),
    ])
      .then((res) => {
        if (!active || !res.corridors?.length) return;
        setCorridors(res.corridors);
        setError(false);
        if (res.regions && res.regions.length > 0) {
          setRegions(res.regions);
        } else {
          const derived = buildRegionCounts(res.corridors);
          setRegions(derived.regions);
        }
        if (res.region_counts) {
          setRegionCounts(res.region_counts);
        } else {
          setRegionCounts(buildRegionCounts(res.corridors).counts);
        }
      })
      .catch(() => {
        // Keep instant built-in corridor cards visible when backend is asleep/offline
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    scrollerRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  }, [region, searchQuery]);

  function scrollByCards(direction: "left" | "right") {
    const el = scrollerRef.current;
    if (!el) return;
    const offset = Math.max(280, el.clientWidth * 0.72);
    el.scrollBy({ left: direction === "left" ? -offset : offset, behavior: "smooth" });
  }

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const visible = corridors.filter((c) => {
    const matchesRegion =
      region === "All" || (c.region || "South").toLowerCase() === region.toLowerCase();
    const matchesSearch =
      !trimmedQuery ||
      `${c.origin} ${c.destination} ${c.title} ${c.highway} ${c.region || ""}`
        .toLowerCase()
        .includes(trimmedQuery);
    return matchesRegion && matchesSearch;
  });

  if (loading) {
    return (
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="w-[250px] shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white sm:w-[272px] dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="h-28 animate-pulse bg-slate-200 dark:bg-slate-800" />
            <div className="space-y-2 p-3">
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error || corridors.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/50">
        Search any origin and destination above to plan a real-time trip worldwide.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Compact dynamic region filter pills + live route search + carousel arrows */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto">
          {regions.map((reg) => {
            const active = region === reg;
            const count = regionCounts[reg];
            return (
              <button
                key={reg}
                type="button"
                onClick={() => setRegion(reg)}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                  active
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-300 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {reg}
                {typeof count === "number" ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-48 sm:flex-none">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter routes..."
              aria-label="Filter corridors"
              className="h-8 w-full rounded-full border border-slate-200 bg-slate-50 pl-8 pr-3 text-[11px] font-semibold text-slate-800 outline-none transition focus:border-brand-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollByCards("left")}
              aria-label="Scroll routes left"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards("right")}
              aria-label="Scroll routes right"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty filter fallback: instant 1-click dynamic live planning for ANY place */}
      {visible.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-brand-200 bg-brand-50/50 px-4 py-4 text-xs dark:border-brand-800 dark:bg-brand-950/30">
          <span className="font-medium text-slate-700 dark:text-slate-200">
            No preset corridor matched &ldquo;{searchQuery.trim()}&rdquo; — plan it dynamically with live OSM &amp; AI!
          </span>
          {mode === "link" ? (
            <Link
              href={`/planner?prompt=${encodeURIComponent(`Plan a 3-day road trip to ${searchQuery.trim()}`)}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3.5 py-1.5 font-bold text-white hover:bg-brand-700"
            >
              Plan {searchQuery.trim()}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() =>
                onSelect?.(
                  `Plan a 3-day road trip to ${searchQuery.trim()}`,
                  "",
                  searchQuery.trim(),
                  3
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3.5 py-1.5 font-bold text-white hover:bg-brand-700"
            >
              Plan {searchQuery.trim()}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Horizontal snap-scrolling carousel — saves ~80% vertical space */}
      <div
        ref={scrollerRef}
        className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-1 pb-2"
      >
        {visible.map((c) => {
          const daysLabel = `${c.recommended_days} ${c.recommended_days === 1 ? "day" : "days"}`;
          const prompt = `Plan a ${c.recommended_days}-day road trip from ${c.origin} to ${c.destination}`;
          const inner = (
            <>
              <div className="relative h-28 w-full overflow-hidden sm:h-32">
                <img
                  src={getCorridorImage(c.origin, c.destination)}
                  alt={`${c.origin} to ${c.destination}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/45 to-transparent" />
                {c.region && (
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-white/92 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-sm backdrop-blur">
                    {c.region}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-extrabold text-slate-900 group-hover:text-brand-600 dark:text-white">
                    {c.origin} → {c.destination}
                  </p>
                  <p className="mt-0.5 flex items-center gap-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Route className="h-3 w-3 text-brand-600" />
                      {c.distance_km} km
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {daysLabel}
                    </span>
                  </p>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white dark:bg-slate-800">
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </>
          );

          const cardClasses =
            "group w-[240px] shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card sm:w-[268px] dark:border-slate-700 dark:bg-slate-800/80";

          if (mode === "link") {
            return (
              <Link
                key={c.id}
                href={`/planner?prompt=${encodeURIComponent(prompt)}`}
                className={cardClasses}
              >
                {inner}
              </Link>
            );
          }

          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect?.(prompt, c.origin, c.destination, c.recommended_days)}
              className={cardClasses}
            >
              {inner}
            </button>
          );
        })}
      </div>
    </div>
  );
}
