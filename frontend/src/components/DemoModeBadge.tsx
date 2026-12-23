"use client";

import { AlertTriangle, Radio } from "lucide-react";

interface DemoModeBadgeProps {
  compact?: boolean;
  isLive?: boolean;
  label?: string;
}

export function DemoModeBadge({
  compact = false,
  isLive = false,
  label,
}: DemoModeBadgeProps) {
  if (isLive) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 font-semibold text-emerald-800 ${
          compact ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-xs sm:text-sm"
        }`}
        title="Live routing and AI generation active"
      >
        <Radio className="h-3.5 w-3.5 text-emerald-600" />
        <span>{label || "Live Production Mode"}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 font-medium text-amber-900 ${
        compact ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-xs sm:text-sm"
      }`}
      title="Using offline simulated corridor data."
    >
      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
      <span>{label || "Demo Mode — Simulated Map Data"}</span>
    </span>
  );
}
