"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CloudRain,
  CloudSun,
  Compass,
  ExternalLink,
  IndianRupee,
  Landmark,
  MapPin,
  Sun,
  TrainFront,
  Utensils,
  X,
} from "lucide-react";
import { isAuthenticatedClient } from "@/lib/auth";
import { wmoCondition } from "@/lib/weather";
import type { SpotlightDestination } from "@/types";

export interface DestinationGuide {
  id: string;
  tagline: string;
  overview: string;
  bestSeason: string;
  idealBudget2People: string;
  gettingThere: string;
  fromRoute: string;
  topPlaces: string[];
  mustTryFood: string[];
  wikiTitle: string;
}

export const DESTINATION_GUIDES: Record<string, DestinationGuide> = {
  jaipur: {
    id: "jaipur",
    tagline: "The Pink City of Rajasthan — forts, royal palaces, and vibrant bazaars",
    overview:
      "Jaipur is the historic capital of Rajasthan, founded in 1727 by Maharaja Sawai Jai Singh II. Known for its terracotta-pink walled old city, UNESCO-listed hill forts, astronomical observatory, and lively textile and gemstone markets.",
    bestSeason: "Oct – Mar",
    idealBudget2People: "₹12,000 – ₹18,000",
    gettingThere: "Jaipur Jn (JP) · Jaipur Intl Airport (JAI) · NE 4 / NH 48",
    fromRoute: "280 km from New Delhi (~5 hrs)",
    topPlaces: [
      "Amber Fort",
      "Hawa Mahal",
      "City Palace",
      "Jantar Mantar",
      "Nahargarh Fort",
      "Jal Mahal",
    ],
    mustTryFood: ["Dal Baati Churma", "Pyaz Kachori", "Ghewar", "Laal Maas"],
    wikiTitle: "Jaipur",
  },
  mysuru: {
    id: "mysuru",
    tagline: "Karnataka’s cultural capital — illuminated palaces, silk, and calm boulevards",
    overview:
      "Mysuru (Mysore) is famed for the opulent Wadiyar dynasty palace, heritage temples, lush botanical gardens, and serene tree-lined streets. It makes an effortless weekend escape from Bengaluru via the expressway.",
    bestSeason: "Oct – Feb",
    idealBudget2People: "₹7,500 – ₹12,500",
    gettingThere: "Mysuru Jn (MYS) · Mandakalli Airport (MYQ) · NH 275 Expressway",
    fromRoute: "145 km from Bengaluru (~2.8 hrs)",
    topPlaces: [
      "Mysore Palace",
      "Chamundi Hill",
      "Brindavan Gardens",
      "St. Philomena’s Cathedral",
      "Mysuru Zoo",
      "Devaraja Market",
    ],
    mustTryFood: ["Mysore Pak", "Mylari Benne Dosa", "Filter Coffee", "Bisi Bele Bath"],
    wikiTitle: "Mysore",
  },
  goa: {
    id: "goa",
    tagline: "Sun-drenched beaches, Portuguese heritage lanes, and relaxed coastal roads",
    overview:
      "India’s coastal favourite pairs golden beaches and cliffside viewpoints with centuries-old Indo-Portuguese churches, Latin Quarter architecture in Fontainhas, spice plantations, and fresh Konkani seafood.",
    bestSeason: "Nov – Feb",
    idealBudget2People: "₹14,000 – ₹22,000",
    gettingThere: "Madgaon / Thivim Rail · GOI & GOX Airports · NH 65 / NH 52",
    fromRoute: "630 km from Hyderabad (~11 hrs)",
    topPlaces: [
      "Fort Aguada",
      "Baga & Calangute Beach",
      "Basilica of Bom Jesus",
      "Fontainhas Latin Quarter",
      "Chapora Fort",
      "Palolem Beach",
    ],
    mustTryFood: ["Goan Fish Curry", "Bebinca", "Prawn Balchão", "Poi & Ros Omelette"],
    wikiTitle: "Goa",
  },
  kerala: {
    id: "kerala",
    tagline: "Emerald tea estates, misty Western Ghats peaks, and cool mountain air",
    overview:
      "Munnar sits high in Kerala’s Western Ghats at 1,600 m, wrapped in sweeping tea plantations, shola forests, and winding hairpin drives. It is one of South India’s most refreshing hill-station getaways.",
    bestSeason: "Sep – Mar",
    idealBudget2People: "₹10,000 – ₹16,000",
    gettingThere: "Aluva / Ernakulam Rail · Cochin Intl Airport (COK) · NH 85",
    fromRoute: "127 km from Kochi (~4 hrs)",
    topPlaces: [
      "Eravikulam National Park",
      "Tea Museum",
      "Mattupetty Dam",
      "Top Station Viewpoint",
      "Echo Point",
      "Attukad Waterfalls",
    ],
    mustTryFood: ["Appam & Stew", "Kerala Parotta", "Nilgiri Tea", "Banana Chips"],
    wikiTitle: "Munnar",
  },
};

interface LiveDayForecast {
  date: string;
  maxC: number;
  minC: number;
  rainPct: number;
  code: number;
}

interface DestinationDetailModalProps {
  destination: SpotlightDestination | null;
  imageSrc: string;
  onClose: () => void;
}

export function DestinationDetailModal({
  destination,
  imageSrc,
  onClose,
}: DestinationDetailModalProps) {
  const router = useRouter();
  const [wikiExtract, setWikiExtract] = useState<string | null>(null);
  const [wikiUrl, setWikiUrl] = useState<string | null>(null);
  const [forecast, setForecast] = useState<LiveDayForecast[]>([]);
  const [liveWeatherText, setLiveWeatherText] = useState<string | null>(null);
  const [liveTemp, setLiveTemp] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const guide = destination ? DESTINATION_GUIDES[destination.id] : null;

  useEffect(() => {
    if (!destination) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [destination, onClose]);

  useEffect(() => {
    if (!destination || !guide) return;
    let active = true;
    setWikiExtract(null);
    setWikiUrl(null);
    setForecast([]);
    setLiveTemp(destination.temperature_c);
    setLiveWeatherText(destination.condition);

    // 1. Live Wikipedia REST summary (zero key, CORS-friendly)
    fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(guide.wikiTitle)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (typeof data.extract === "string" && data.extract.length > 40) {
          setWikiExtract(data.extract);
        }
        const pageUrl = data.content_urls?.desktop?.page;
        if (typeof pageUrl === "string") setWikiUrl(pageUrl);
      })
      .catch(() => {});

    // 2. Live Open-Meteo current + 3-day forecast directly in browser
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${destination.lat}&longitude=${destination.lng}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&timezone=auto`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.current && typeof data.current.temperature_2m === "number") {
          setLiveTemp(Math.round(data.current.temperature_2m));
          setLiveWeatherText(wmoCondition(Number(data.current.weather_code ?? 0)));
        }
        if (data.daily && Array.isArray(data.daily.time)) {
          const days: LiveDayForecast[] = data.daily.time.slice(0, 3).map((d: string, i: number) => ({
            date: d,
            maxC: Math.round(Number(data.daily.temperature_2m_max?.[i] ?? 0)),
            minC: Math.round(Number(data.daily.temperature_2m_min?.[i] ?? 0)),
            rainPct: Math.round(Number(data.daily.precipitation_probability_max?.[i] ?? 0)),
            code: Number(data.daily.weather_code?.[i] ?? 0),
          }));
          setForecast(days);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [destination, guide]);

  if (!mounted || !destination || !guide) return null;

  const plannerTarget = `/planner?prompt=${encodeURIComponent(destination.prompt)}`;

  function handlePlanClick() {
    onClose();
    if (!isAuthenticatedClient()) {
      router.push(`/login?next=${encodeURIComponent(plannerTarget)}`);
      return;
    }
    router.push(plannerTarget);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dest-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-pop-in flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200/80 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Full-bleed scenic photo header */}
        <div className="relative h-48 w-full shrink-0 overflow-hidden sm:h-56">
          <img
            src={imageSrc}
            alt={destination.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/20" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close destination details"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/60 text-white backdrop-blur-md transition hover:bg-slate-950/85"
          >
            <X className="h-4 w-4" />
          </button>

          {liveTemp !== null && (
            <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-slate-950/65 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
              <CloudSun className="h-3.5 w-3.5 text-amber-300" />
              {liveTemp}°C{liveWeatherText ? ` · ${liveWeatherText}` : ""}
            </span>
          )}

          <div className="absolute bottom-3.5 left-4 right-4 text-white sm:bottom-4 sm:left-5 sm:right-5">
            <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-sky-300">
              <MapPin className="h-3 w-3" />
              {destination.state}, India
            </p>
            <h2
              id="dest-modal-title"
              className="mt-0.5 text-2xl font-extrabold leading-tight sm:text-3xl"
            >
              {destination.name}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-white/85 sm:text-[13px]">
              {guide.tagline}
            </p>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Quick stats row */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-700 dark:bg-slate-800/70">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Calendar className="h-3 w-3 text-brand-600" /> Best Time
              </p>
              <p className="mt-0.5 text-xs font-extrabold text-slate-900 dark:text-white">
                {guide.bestSeason}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-700 dark:bg-slate-800/70">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Compass className="h-3 w-3 text-brand-600" /> Ideal Stay
              </p>
              <p className="mt-0.5 text-xs font-extrabold text-slate-900 dark:text-white">
                {destination.recommended_days} Days
              </p>
            </div>
            <div className="col-span-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2.5 sm:col-span-1 dark:border-slate-700 dark:bg-slate-800/70">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <IndianRupee className="h-3 w-3 text-emerald-600" /> Est. Budget (2 ppl)
              </p>
              <p className="mt-0.5 text-xs font-extrabold text-slate-900 dark:text-white">
                {guide.idealBudget2People}
              </p>
            </div>
          </div>

          {/* Live Overview (Wikipedia + graceful fallback) */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                About {destination.name}
              </h3>
              {wikiUrl && (
                <a
                  href={wikiUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-brand-600 hover:underline dark:text-sky-400"
                >
                  Wikipedia · Live <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>
            <p className="text-xs leading-relaxed text-slate-600 sm:text-[13px] dark:text-slate-300">
              {wikiExtract || guide.overview}
            </p>
          </div>

          {/* Live 3-day Open-Meteo Forecast */}
          {forecast.length > 0 && (
            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                <CloudSun className="h-3.5 w-3.5 text-amber-500" />
                Live 3-Day Forecast
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {forecast.map((d) => {
                  const rainy = d.rainPct >= 35;
                  const label = new Date(`${d.date}T00:00:00`).toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  });
                  return (
                    <div
                      key={d.date}
                      className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-2.5 text-center dark:border-slate-700 dark:bg-slate-800/70"
                    >
                      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {label}
                      </p>
                      <div className="my-1 flex justify-center">
                        {rainy ? (
                          <CloudRain className="h-4 w-4 text-brand-600" />
                        ) : (
                          <Sun className="h-4 w-4 text-amber-500" />
                        )}
                      </div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {d.maxC}° / <span className="font-medium text-slate-400">{d.minC}°</span>
                      </p>
                      <p className="text-[10px] text-slate-500">{d.rainPct}% rain</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Top Places to Visit */}
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <Landmark className="h-3.5 w-3.5 text-brand-600" />
              Top Places to Visit
            </h3>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {guide.topPlaces.map((place) => (
                <div
                  key={place}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-[11px] font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <MapPin className="h-3 w-3 shrink-0 text-rose-500" />
                  <span className="truncate">{place}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Must-Try Food */}
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <Utensils className="h-3.5 w-3.5 text-orange-500" />
              Must-Try Local Food
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {guide.mustTryFood.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-orange-200/80 bg-orange-50/70 px-3 py-1 text-[11px] font-bold text-orange-800 dark:border-orange-900/50 dark:bg-orange-950/30 dark:text-orange-300"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* How to Reach */}
          <div className="rounded-2xl border border-brand-100 bg-brand-50/55 p-3 text-xs dark:border-brand-900/50 dark:bg-brand-950/30">
            <p className="flex items-center gap-1.5 font-extrabold text-brand-800 dark:text-sky-300">
              <TrainFront className="h-3.5 w-3.5" />
              Getting There · {guide.fromRoute}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {guide.gettingThere}
            </p>
          </div>
        </div>

        {/* Sticky action bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/80 px-4 py-3 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePlanClick}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-brand-600 px-6 text-xs font-extrabold text-white shadow-glow transition hover:bg-brand-700 sm:flex-none"
          >
            Plan Trip to {destination.name}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
