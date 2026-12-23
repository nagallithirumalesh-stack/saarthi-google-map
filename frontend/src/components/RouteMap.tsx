"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Clock, Layers, Navigation } from "lucide-react";
import { DemoModeBadge } from "@/components/DemoModeBadge";
import type { ItineraryStop, RouteGeoJSON } from "@/types";

interface RouteMapProps {
  stops: ItineraryStop[];
  routeGeoJson: RouteGeoJSON | null;
  selectedOrder: number | null;
  onSelectStop?: (stop: ItineraryStop) => void;
  distanceKm?: number;
  driveDurationHours?: number;
  isDemoMode?: boolean;
}

const INDIA_CENTER: [number, number] = [12.75, 78.2];

const TILE_LAYERS = {
  street: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
  },
  terrain: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri World Imagery",
  },
};

function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function hasVisibleSize(map: L.Map): boolean {
  const size = map.getSize();
  return Number.isFinite(size.x) && Number.isFinite(size.y) && size.x > 10 && size.y > 10;
}

export default function RouteMap({
  stops,
  routeGeoJson,
  selectedOrder,
  onSelectStop,
  distanceKm,
  driveDurationHours,
  isDemoMode = true,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());
  const boundsPointsRef = useRef<[number, number][]>([]);
  const selectedOrderRef = useRef<number | null>(selectedOrder);
  const [mapStyle, setMapStyle] = useState<"street" | "terrain">("street");

  selectedOrderRef.current = selectedOrder;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: INDIA_CENTER,
      zoom: 7,
      zoomControl: false,
    });

    L.control.zoom({ position: "topright" }).addTo(map);

    tileRef.current = L.tileLayer(TILE_LAYERS.street.url, {
      attribution: TILE_LAYERS.street.attribution,
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      if (!mapRef.current) return;
      map.invalidateSize({ animate: false });
      if (!hasVisibleSize(map)) return;
      const sel = selectedOrderRef.current;
      if (sel !== null) {
        const marker = markersRef.current.get(sel);
        if (marker) {
          const ll = marker.getLatLng();
          if (isValidCoord(ll.lat, ll.lng)) {
            map.setView(ll, Math.max(Number.isFinite(map.getZoom()) ? map.getZoom() : 11, 11), {
              animate: false,
            });
          }
          return;
        }
      }
      if (boundsPointsRef.current.length > 0) {
        try {
          map.fitBounds(L.latLngBounds(boundsPointsRef.current), { padding: [52, 52], maxZoom: 12 });
        } catch {
          // Ignore transient bounds errors while resizing
        }
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const cfg = TILE_LAYERS[mapStyle];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);
  }, [mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersRef.current.clear();

    const boundsPoints: [number, number][] = [];

    if (routeGeoJson && Array.isArray(routeGeoJson.features)) {
      for (const feat of routeGeoJson.features) {
        if (feat.geometry.type === "LineString") {
          const coords = feat.geometry.coordinates as number[][];
          const latLngs: [number, number][] = coords
            .filter((pair) => Array.isArray(pair) && isValidCoord(pair[1], pair[0]))
            .map(([lng, lat]) => [lat, lng]);
          if (latLngs.length >= 2) {
            L.polyline(latLngs, {
              color: "#ffffff",
              weight: 8,
              opacity: 0.9,
              lineJoin: "round",
            }).addTo(group);
            L.polyline(latLngs, {
              color: "#1d6bf3",
              weight: 5,
              opacity: 0.95,
              lineJoin: "round",
            }).addTo(group);
            boundsPoints.push(...latLngs);
          }
        }
      }
    }

    const validStops = stops.filter((s) => isValidCoord(s.lat, s.lng));
    validStops.forEach((stop, index) => {
      const isSelected = selectedOrder === stop.order;
      const isEndpoint = index === 0 || index === validStops.length - 1;
      const isFood = stop.kind === "restaurant" || stop.category === "food";
      const size = isSelected ? 38 : isEndpoint ? 34 : 30;
      const variantClass = isEndpoint
        ? "numbered-pin--endpoint"
        : isFood
        ? "numbered-pin--food"
        : "numbered-pin--stop";

      const icon = L.divIcon({
        className: "custom-numbered-pin-wrapper",
        html: `<div class="numbered-pin ${variantClass} ${
          isSelected ? "numbered-pin--active" : ""
        }" style="width:${size}px;height:${size}px">${stop.order}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2],
      });

      const marker = L.marker([stop.lat, stop.lng], { icon })
        .bindPopup(
          `<div style="min-width:190px;font-family:Plus Jakarta Sans,system-ui,sans-serif">
            <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:${
              isEndpoint ? "#e11d48" : isFood ? "#ea580c" : "#1d6bf3"
            };margin-bottom:2px">Stop #${stop.order} · ${stop.category}</div>
            <div style="font-size:13px;font-weight:800;color:#0f172a;margin-bottom:4px">${stop.name}</div>
            <div style="font-size:11px;color:#475569;margin-bottom:6px;line-height:1.4">${stop.description}</div>
            <div style="font-size:11px;color:#334155"><strong>${stop.best_time}</strong> &nbsp;•&nbsp; ${
              stop.estimated_cost_inr > 0 ? `₹${stop.estimated_cost_inr}` : "Free"
            }</div>
          </div>`
        )
        .addTo(group);

      marker.on("click", () => onSelectStop?.(stop));
      markersRef.current.set(stop.order, marker);
      boundsPoints.push([stop.lat, stop.lng]);
    });

    boundsPointsRef.current = boundsPoints;

    if (boundsPoints.length > 0 && selectedOrder === null && hasVisibleSize(map)) {
      try {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [52, 52], maxZoom: 12 });
      } catch {
        // Ignore transient bounds errors
      }
    }
  }, [stops, routeGeoJson, selectedOrder, onSelectStop]);

  // Safe pan/zoom — NEVER crashes when map container is hidden (0x0px) on mobile tab switch
  useEffect(() => {
    if (selectedOrder === null) return;
    const map = mapRef.current;
    const marker = markersRef.current.get(selectedOrder);
    if (!map || !marker || !hasVisibleSize(map)) return;

    const ll = marker.getLatLng();
    if (!isValidCoord(ll.lat, ll.lng)) return;

    const currentZoom = map.getZoom();
    const targetZoom = Number.isFinite(currentZoom) ? Math.max(currentZoom, 11) : 11;
    try {
      map.flyTo(ll, targetZoom, { duration: 0.45 });
      marker.openPopup();
    } catch {
      map.setView(ll, targetZoom, { animate: false });
      marker.openPopup();
    }
  }, [selectedOrder]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-100 shadow-card dark:border-slate-700 dark:bg-slate-800">
      <div ref={containerRef} className="h-full min-h-[320px] w-full sm:min-h-[430px]" />

      {/* Top-left Demo/Live badge + Layer toggle */}
      <div className="pointer-events-auto absolute left-2.5 top-2.5 z-[400] flex flex-col items-start gap-1.5 sm:left-3 sm:top-3 sm:flex-row sm:items-center sm:gap-2">
        {isDemoMode && <DemoModeBadge compact />}
        <button
          type="button"
          onClick={() => setMapStyle((s) => (s === "street" ? "terrain" : "street"))}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-md backdrop-blur transition hover:bg-white sm:px-3 sm:text-xs"
        >
          <Layers className="h-3.5 w-3.5 text-brand-600" />
          {mapStyle === "street" ? "Satellite" : "Street Map"}
        </button>
      </div>

      {/* Floating glassmorphic Distance / Duration card */}
      {typeof distanceKm === "number" && distanceKm > 0 && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-2xl border border-white/80 bg-white/94 p-2.5 shadow-lg backdrop-blur-md sm:bottom-4 sm:left-4 sm:p-3.5">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:h-8 sm:w-8">
              <Navigation className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500 sm:text-[10px]">
                Total Distance
              </p>
              <p className="text-xs font-extrabold text-slate-900 sm:text-sm">{distanceKm} km</p>
            </div>
          </div>
          <div className="my-1.5 border-t border-slate-100 sm:my-2" />
          <div className="flex items-center gap-2 sm:gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 sm:h-8 sm:w-8">
              <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500 sm:text-[10px]">
                Estimated Time
              </p>
              <p className="text-xs font-extrabold text-slate-900 sm:text-sm">
                {driveDurationHours ?? 0} hrs
              </p>
            </div>
          </div>
        </div>
      )}

      {stops.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-[350] flex items-center justify-center bg-white/65 backdrop-blur-[2px]">
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-center shadow-soft">
            <p className="text-sm font-bold text-slate-900">Your interactive map awaits</p>
            <p className="mt-1 text-xs text-slate-500">
              Pick a popular route or describe your drive to plot numbered pins &amp; polylines.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
