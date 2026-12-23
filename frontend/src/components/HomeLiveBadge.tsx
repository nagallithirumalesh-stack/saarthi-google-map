"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export function HomeLiveBadge() {
  const [text, setText] = useState("Live routes · Real-time weather");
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
      setText(`${modeLabel} · ${total} routes`);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/60 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
      <span
        className={`h-1.5 w-1.5 rounded-full ${isLive ? "bg-emerald-400" : "bg-amber-400"}`}
      />
      {text}
    </div>
  );
}
