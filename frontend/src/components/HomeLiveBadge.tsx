"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface HomeLiveBadgeProps {
  overlay?: boolean;
}

export function HomeLiveBadge({ overlay = false }: HomeLiveBadgeProps) {
  const [text, setText] = useState("Live OSM · Real-time weather");
  const [isLive, setIsLive] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.health(), api.getCorridors()]).then(([healthRes, corrRes]) => {
      if (!active) return;
      const health = healthRes.status === "fulfilled" ? healthRes.value : null;
      const corr = corrRes.status === "fulfilled" ? corrRes.value : null;
      const total = corr?.total_all ?? corr?.total ?? 24;
      const liveMode = health ? health.routing_mode !== "demo-offline" : true;
      setIsLive(liveMode);
      const modeLabel = !health
        ? "Live OSM"
        : health.routing_mode === "google-maps-live"
        ? "Live Google Maps"
        : health.routing_mode === "osm-osrm-live"
        ? "Live OSM + AI"
        : "Demo Mode";
      setText(`${modeLabel} · ${total} routes · Real-time weather`);
    });
    return () => {
      active = false;
    };
  }, []);

  if (overlay) {
    return (
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/25 bg-slate-950/40 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
        <span
          className={`h-2 w-2 rounded-full ${
            isLive ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-amber-400"
          }`}
        />
        {text}
      </span>
    );
  }

  return (
    <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/60 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
      <span
        className={`h-1.5 w-1.5 rounded-full ${isLive ? "bg-emerald-400" : "bg-amber-400"}`}
      />
      {text}
    </div>
  );
}
