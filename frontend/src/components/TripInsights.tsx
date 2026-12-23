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

interface ModeEstimate {
  id: TravelMode;
  label: string;
  costInr: number;
  hours: number;
  icon: typeof Car;
}

function computeAllModes(
  oneWayKm: number,
  travelers: number,
  tripType: TripType
): ModeEstimate[] {
  const mult = tripType === "round_trip" ? 2 : 1;
  const dist = Math.max(10, oneWayKm) * mult;
  const cars = Math.max(1, Math.ceil(travelers / 4));
  const bikes = Math.max(1, Math.ceil(travelers / 2));

  return [
    {
      id: "car",
      label: "Car",
      costInr: Math.round((dist * 7.8 + dist * 1.2) * cars),
      hours: Number((dist / 58).toFixed(1)),
      icon: Car,
    },
    {
      id: "bike",
      label: "Bike",
      costInr: Math.round(dist * 3.4 * bikes),
      hours: Number((dist / 52).toFixed(1)),
      icon: Bike,
    },
    {
      id: "train",
      label: "Train",
      costInr: Math.round(dist * 1.45 * travelers),
      hours: Number((dist / 64 + 1).toFixed(1)),
      icon: TrainFront,
    },
    {
      id: "bus",
      label: "Bus",
      costInr: Math.round(dist * 2.15 * travelers),
      hours: Number((dist / 50 + 0.5).toFixed(1)),
      icon: Bus,
    },
    {
      id: "flight",
      label: "Flight",
      costInr: Math.round((1850 * mult + dist * 4.8) * travelers),
      hours: Number((Math.max(1.0, dist / 650) + 2.0 * mult).toFixed(1)),
      icon: Plane,
    },
  ];
}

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
    tips.push("Great single-leg drive distance — ideal for relaxed sightseeing stops along the way.");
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
  const modes = computeAllModes(oneWayDistanceKm, travelers, tripType);
  const cheapest = modes.reduce((a, b) => (a.costInr < b.costInr ? a : b));
  const fastest = modes.reduce((a, b) => (a.hours < b.hours ? a : b));
  const advisories = deriveAdvisories(distanceKm, liveWeather);
  const forecast = liveWeather?.destination?.forecast ?? [];

  return (
    <div className="space-y-3 rounded-3xl border border-slate-200/90 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900">
      {/* 1. First-Principles Travel Mode Comparison */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            <Compass className="h-3.5 w-3.5 text-brand-600" />
            Compare All Modes ({travelers} {travelers > 1 ? "people" : "person"})
          </h3>
          <span className="text-[10px] font-semibold text-slate-400">
            {tripType === "round_trip" ? "Round Trip Estimate" : "One-Way Estimate"}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {modes.map((m) => {
            const Icon = m.icon;
            const isActive = m.id === activeMode;
            const isCheapest = m.id === cheapest.id;
            const isFastest = m.id === fastest.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode?.(m.id)}
                className={`relative flex flex-col items-start rounded-2xl border p-2.5 text-left transition ${
                  isActive
                    ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600 dark:bg-brand-900/30"
                    : "border-slate-200 bg-slate-50/60 hover:border-brand-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white">
                    <Icon className="h-3.5 w-3.5 text-brand-600" />
                    {m.label}
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                  ₹{m.costInr.toLocaleString("en-IN")}
                </p>
                <p className="text-[10px] text-slate-500">~{m.hours} hrs</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {isCheapest && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">
                      <TrendingDown className="h-2.5 w-2.5" /> Best Value
                    </span>
                  )}
                  {isFastest && !isCheapest && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-100 px-1.5 py-0.5 text-[9px] font-bold text-brand-800">
                      <Zap className="h-2.5 w-2.5" /> Fastest
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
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
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-center dark:border-slate-700 dark:bg-slate-800/70"
                >
                  <p className="text-[10px] font-bold text-slate-500">{dateLabel}</p>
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
                  <p className="text-[10px] text-slate-500">{day.rain_chance_pct}% rain</p>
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
