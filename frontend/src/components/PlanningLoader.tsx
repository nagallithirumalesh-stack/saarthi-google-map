"use client";

import { useEffect, useState } from "react";
import { Bike, Bus, Car, Plane, TrainFront } from "lucide-react";
import { SaarthiLogo } from "@/components/SaarthiLogo";
import type { TravelMode, TripType } from "@/types";

interface PlanningLoaderProps {
  visible: boolean;
  origin: string;
  destination: string;
  days: number;
  travelers: number;
  travelMode: TravelMode;
  tripType: TripType;
  mood: string;
  budgetInr: number;
  stage: number;
}

const HUMAN_PHRASES = [
  "Finding the scenic way there...",
  "Checking the skies along the road...",
  "Picking stops worth pulling over for...",
  "Putting your itinerary together...",
];

function VehicleIcon({ mode }: { mode: TravelMode }) {
  const cls = "h-4 w-4 text-white";
  if (mode === "bike") return <Bike className={cls} />;
  if (mode === "train") return <TrainFront className={cls} />;
  if (mode === "bus") return <Bus className={cls} />;
  if (mode === "flight") return <Plane className={cls} />;
  return <Car className={cls} />;
}

export function PlanningLoader({
  visible,
  origin,
  destination,
  days,
  travelers,
  travelMode,
  stage,
}: PlanningLoaderProps) {
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    if (!visible) {
      setPhraseIdx(0);
      return;
    }
    const timer = setInterval(() => {
      setPhraseIdx((i) => (i + 1) % HUMAN_PHRASES.length);
    }, 3400);
    return () => clearInterval(timer);
  }, [visible]);

  if (!visible) return null;

  const activePhrase = HUMAN_PHRASES[Math.max(stage, phraseIdx) % HUMAN_PHRASES.length];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-sky-50 via-white to-white px-6 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950"
    >
      {/* Quiet brand mark floating gracefully above */}
      <div className="mb-10 opacity-90 sm:mb-12">
        <SaarthiLogo size="md" href="" />
      </div>

      {/* Borderless airy route curve with gliding vehicle */}
      <div className="relative w-full max-w-sm">
        <svg
          viewBox="0 0 340 112"
          className="mx-auto h-28 w-full overflow-visible"
          aria-hidden="true"
        >
          <path
            d="M 36 86 C 120 18, 220 118, 304 42"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="2.5"
            strokeDasharray="5 7"
            strokeLinecap="round"
            className="dark:stroke-slate-700"
          />
          <path
            d="M 36 86 C 120 18, 220 118, 304 42"
            fill="none"
            stroke="url(#saarthiMinimalGrad)"
            strokeWidth="4"
            strokeLinecap="round"
            className="animate-route-draw"
          />
          <defs>
            <linearGradient id="saarthiMinimalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="55%" stopColor="#1d6bf3" />
              <stop offset="100%" stopColor="#e11d48" />
            </linearGradient>
          </defs>

          <circle cx="36" cy="86" r="10" fill="#059669" fillOpacity="0.16" />
          <circle cx="36" cy="86" r="5" fill="#059669" stroke="#ffffff" strokeWidth="2" />

          <circle cx="304" cy="42" r="11" fill="#e11d48" fillOpacity="0.16" />
          <circle cx="304" cy="42" r="5.5" fill="#e11d48" stroke="#ffffff" strokeWidth="2" />
        </svg>

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative h-28 w-full">
            <span className="animate-vehicle-glide absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-brand-600 shadow-glow">
              <VehicleIcon mode={travelMode} />
            </span>
          </div>
        </div>
      </div>

      {/* Editorial headline */}
      <h2 className="mt-6 text-center text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
        {origin || "Start"} <span className="font-normal text-slate-300 dark:text-slate-600">→</span>{" "}
        {destination || "Destination"}
      </h2>

      {/* Subtle one-line meta */}
      <p className="mt-1.5 text-center text-xs font-medium text-slate-400">
        {days} {days === 1 ? "day" : "days"} · {travelers}{" "}
        {travelers === 1 ? "traveler" : "travelers"}
      </p>

      {/* Whisper-thin animated progress line */}
      <div className="mt-8 h-1 w-48 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
        <div className="animate-shimmer h-full w-2/3 rounded-full bg-gradient-to-r from-brand-500 via-sky-400 to-brand-600" />
      </div>

      {/* Calm rotating human message */}
      <p className="mt-5 min-h-[1.25rem] text-center text-sm font-medium text-slate-600 transition-opacity duration-500 dark:text-slate-300">
        {activePhrase}
      </p>
    </div>
  );
}
