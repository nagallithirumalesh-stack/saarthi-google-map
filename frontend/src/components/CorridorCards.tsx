"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Route } from "lucide-react";
import { api } from "@/lib/api";
import { getCorridorImage } from "@/lib/media";
import type { CorridorSummary } from "@/types";

interface CorridorCardsProps {
  mode: "link" | "select";
  onSelect?: (prompt: string, origin: string, destination: string, days: number) => void;
}

const REGIONS = ["All", "South", "West", "North", "East"];

export function CorridorCards({ mode, onSelect }: CorridorCardsProps) {
  const [corridors, setCorridors] = useState<CorridorSummary[]>([]);
  const [region, setRegion] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getCorridors()
      .then((res) => {
        if (active) setCorridors(res.corridors);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    scrollerRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  }, [region]);

  function scrollByCards(direction: "left" | "right") {
    const el = scrollerRef.current;
    if (!el) return;
    const offset = Math.max(280, el.clientWidth * 0.72);
    el.scrollBy({ left: direction === "left" ? -offset : offset, behavior: "smooth" });
  }

  const visible =
    region === "All"
      ? corridors
      : corridors.filter((c) => (c.region || "South").toLowerCase() === region.toLowerCase());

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
      {/* Compact single-row filter pills + desktop carousel arrows */}
      <div className="flex items-center justify-between gap-2">
        <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto">
          {REGIONS.map((reg) => {
            const active = region === reg;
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
              </button>
            );
          })}
          <span className="shrink-0 pl-1 text-[11px] font-semibold text-slate-400">
            {visible.length}
          </span>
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
