"use client";

import {
  Bike,
  Bus,
  Car,
  CloudRain,
  CloudSun,
  Compass,
  Plane,
  ShieldAlert,
  Sun,
  TrainFront,
  TrendingDown,
  Zap,
} from "lucide-react";
import { estimateAllModes } from "@/lib/pricing";
import type { LiveWeatherBundle, TravelMode, TripType } from "@/types";

interface TripInsightsProps {
  distanceKm: number;
  oneWayDistanceKm: number;
  travelers: number;
  activeMode: TravelMode;
  tripType: TripType;
  liveWeather?: LiveWeatherBundle | null;
  onSelectMode?: (mode: TravelMode) => void;
}

const MODE_ICONS: Record<TravelMode, typeof Car> = {
  car: Car,
  bike: Bike,
  train: TrainFront,
  bus: Bus,
  flight: Plane,
};

function deriveAdvisories(
  distanceKm: number,
  liveWeather?: LiveWeatherBundle | null
): string[] {
  const tips: string[] = [];
  const dest = liveWeather?.destination;
  const maxRain = Math.max(0, ...(dest?.forecast?.map((d) => d.rain_chance_pct) ?? [0]));
  const maxTemp = Math.max(0, ...(dest?.forecast?.map((d) => d.max_c ?? 0) ?? [dest?.temperature_c ?? 0]));

  if (maxRain >= 40) {
    tips.push(`Rain likely (${maxRain}% chance) at ${dest?.place} — pack rain gear and add buffer time.`);
  }
  if (maxTemp >= 33) {
    tips.push(`Warm weather (${Math.round(maxTemp)}°C peak) — carry water, sunscreen, and start drives early.`);
  }
  if (distanceKm >= 450) {
    tips.push("Long-distance corridor — plan a 15-min rest break every 2.5 hours and depart before 7 AM.");
  } else if (distanceKm > 0) {
    tips.push("Comfortable single-leg distance — ideal for relaxed sightseeing stops along the way.");
  }
  return tips;
}

export function TripInsights({
  distanceKm,
  oneWayDistanceKm,
  travelers,
  activeMode,
  tripType,
  liveWeather,
  onSelectMode,
}: TripInsightsProps) {
  const modes = estimateAllModes(oneWayDistanceKm, travelers, tripType);
  const cheapest = modes.reduce((a, b) => (a.cost < b.cost ? a : b));
  const fastest = modes.reduce((a, b) => (a.hours < b.hours ? a : b));
  const maxCost = Math.max(...modes.map((m) => m.cost), 1);
  const advisories = deriveAdvisories(distanceKm, liveWeather);
  const forecast = liveWeather?.destination?.forecast ?? [];

  return (
    <div className="space-y-3.5 rounded-3xl border border-slate-200/90 bg-white p-4 shadow-soft sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      {/* 1. Balanced Mode Comparison — stacked horizontal rows on mobile, 5 even columns on desktop (ZERO orphan cards!) */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
            <Compass className="h-3.5 w-3.5 text-brand-600" />
            Compare All Modes ({travelers} {travelers > 1 ? "People" : "Person"})
          </h3>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {tripType === "round_trip" ? "Round Trip" : "One-Way"} · India Est.
          </span>
        </div>

        {/* Mobile & Small Tablet: Crisp horizontal comparison rows */}
        <div className="mt-2.5 space-y-2 md:hidden">
          {modes.map((m) => {
            const Icon = MODE_ICONS[m.id];
            const isActive = m.id === activeMode;
            const isCheapest = m.id === cheapest.id;
            const isFastest = m.id === fastest.id;
            const pct = Math.max(10, Math.round((m.cost / maxCost) * 100));

            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode?.(m.id)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition ${
                  isActive
                    ? "border-brand-600 bg-brand-50/80 ring-1 ring-brand-600/70 dark:bg-brand-900/30"
                    : "border-slate-200/80 bg-slate-50/60 hover:border-brand-300 dark:border-slate-700 dark:bg-slate-800/60"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                    isActive
                      ? "bg-brand-600 text-white shadow-sm"
                      : "bg-white text-brand-600 shadow-sm dark:bg-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {m.label}
                    </span>
                    {isCheapest && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <TrendingDown className="h-2.5 w-2.5" /> Best Value
                      </span>
                    )}
                    {isFastest && !isCheapest && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-100 px-1.5 py-0.5 text-[9px] font-bold text-brand-800 dark:bg-brand-950/60 dark:text-sky-300">
                        <Zap className="h-2.5 w-2.5" /> Fastest
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {m.subtitle} · ~{m.hours} hrs
                  </p>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCheapest ? "bg-emerald-500" : isActive ? "bg-brand-600" : "bg-slate-400"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    ₹{m.cost.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    ₹{m.perPerson.toLocaleString("en-IN")}/person
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Desktop: Clean 5 equal-width cards in one symmetrical row */}
        <div className="mt-2.5 hidden gap-2.5 md:grid md:grid-cols-5">
          {modes.map((m) => {
            const Icon = MODE_ICONS[m.id];
            const isActive = m.id === activeMode;
            const isCheapest = m.id === cheapest.id;
            const isFastest = m.id === fastest.id;
            const pct = Math.max(12, Math.round((m.cost / maxCost) * 100));

            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode?.(m.id)}
                className={`card-interactive flex flex-col justify-between rounded-2xl border p-3 text-left ${
                  isActive
                    ? "border-brand-600 bg-brand-50/75 ring-1 ring-brand-600 dark:bg-brand-900/30"
                    : "border-slate-200/90 bg-slate-50/60 hover:border-brand-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                      <Icon className="h-3.5 w-3.5 text-brand-600" />
                      {m.label}
                    </span>
                    {isCheapest && (
                      <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Best
                      </span>
                    )}
                    {isFastest && !isCheapest && (
                      <span className="rounded-full bg-brand-100 px-1.5 py-0.5 text-[9px] font-bold text-brand-800 dark:bg-brand-950/60 dark:text-sky-300">
                        Fastest
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {m.subtitle}
                  </p>
                </div>

                <div className="mt-2.5">
                  <p className="text-sm font-extrabold leading-tight text-slate-900 dark:text-white">
                    ₹{m.cost.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    ₹{m.perPerson.toLocaleString("en-IN")}/person · ~{m.hours}h
                  </p>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCheapest ? "bg-emerald-500" : isActive ? "bg-brand-600" : "bg-slate-400"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="mt-2 text-[10px] font-medium text-slate-400 dark:text-slate-500">
          Indicative India fares (petrol ~₹102/L + highway tolls, SL/3AC train, AC bus, economy flight). Tap any mode to recalculate total trip budget.
        </p>
      </div>

      {/* 2. Live 3-Day Forecast (Open-Meteo) */}
      {forecast.length > 0 && (
        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <p className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            <CloudSun className="h-3.5 w-3.5 text-amber-500" />
            Live 3-Day Forecast · {liveWeather?.destination?.place}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {forecast.map((day) => {
              const isRainy = day.rain_chance_pct >= 35;
              const dateLabel = new Date(`${day.date}T00:00:00`).toLocaleDateString("en-IN", {
                weekday: "short",
                day: "numeric",
                month: "short",
              });
              return (
                <div
                  key={day.date}
                  className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-2.5 text-center dark:border-slate-700 dark:bg-slate-800/70"
                >
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{dateLabel}</p>
                  <div className="my-1 flex justify-center">
                    {isRainy ? (
                      <CloudRain className="h-4 w-4 text-brand-600" />
                    ) : (
                      <Sun className="h-4 w-4 text-amber-500" />
                    )}
                  </div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {day.max_c !== null ? `${Math.round(day.max_c)}°` : "--"} /{" "}
                    <span className="font-medium text-slate-400">
                      {day.min_c !== null ? `${Math.round(day.min_c)}°` : "--"}
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">{day.rain_chance_pct}% rain</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Smart Weather & Route Advisories */}
      {advisories.length > 0 && (
        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="space-y-1.5">
            {advisories.map((tip, i) => (
              <div
                key={i}
                className="flex items-start gap-2 rounded-xl bg-amber-50/70 px-3 py-2 text-[11px] font-medium text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
              >
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{tip}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
