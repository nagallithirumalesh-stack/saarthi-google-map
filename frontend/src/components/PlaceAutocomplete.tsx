"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { api } from "@/lib/api";
import type { CityEntry } from "@/types";

interface PlaceAutocompleteProps {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  dotColor?: string;
  embedded?: boolean;
}

interface NominatimResult {
  name?: string;
  display_name?: string;
  lat: string;
  lon: string;
  type?: string;
  addresstype?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
  };
}

async function fetchNominatimDirect(query: string, signal: AbortSignal): Promise<CityEntry[]> {
  if (query.trim().length < 2) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=7&q=${encodeURIComponent(query.trim())}`;
  const resp = await fetch(url, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as NominatimResult[];
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const out: CityEntry[] = [];
  for (const row of data) {
    const name =
      row.name?.trim() ||
      row.address?.city ||
      row.address?.town ||
      row.address?.village ||
      row.display_name?.split(",")[0]?.trim() ||
      "";
    const state = row.address?.state || "";
    const country = row.address?.country || "";
    const key = `${name}|${state}|${country}`.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      state,
      country,
      region: country === "India" ? "India" : "Global",
      category: (row.addresstype || row.type || "place").replace(/_/g, " "),
      lat: Number(row.lat) || 0,
      lng: Number(row.lon) || 0,
      source: "osm-direct",
    });
  }
  return out;
}

export function PlaceAutocomplete({
  label,
  value,
  onChange,
  placeholder,
  dotColor = "bg-brand-600",
  embedded = false,
}: PlaceAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CityEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setItems([]);
      setLoading(false);
      setSearched(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    const timer = setTimeout(async () => {
      setLoading(true);
      setSearched(false);
      try {
        // Race backend suggestion API against a fast 2.2s timeout
        const res = await Promise.race([
          api.suggestPlaces(trimmed),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("timeout")), 2200)
          ),
        ]);
        if (!cancelled) {
          if (res.places && res.places.length > 0) {
            setItems(res.places);
          } else {
            const direct = await fetchNominatimDirect(trimmed, controller.signal);
            if (!cancelled) setItems(direct);
          }
        }
      } catch {
        // Seamless CORS direct fallback to live OpenStreetMap Nominatim when backend is asleep/offline
        try {
          const direct = await fetchNominatimDirect(trimmed, controller.signal);
          if (!cancelled) setItems(direct);
        } catch {
          if (!cancelled) setItems([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setSearched(true);
        }
      }
    }, 260);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [value, open]);

  return (
    <div ref={wrapperRef} className={`relative min-w-0 flex-1 ${open ? "z-[60]" : "z-10"}`}>
      {label && !embedded && (
        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <span
          className={`pointer-events-none shrink-0 rounded-full ${dotColor} ${
            embedded ? "ml-3.5 h-2.5 w-2.5" : "absolute left-3 h-2.5 w-2.5"
          }`}
        />
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className={
            embedded
              ? "w-full bg-transparent py-3 pl-3 pr-16 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none sm:pr-9 dark:text-white"
              : "w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-8 pr-9 text-sm font-semibold text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          }
        />
        {loading && (
          <Loader2
            className={`pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-brand-500 ${
              embedded ? "right-12 sm:right-3" : "right-3"
            }`}
          />
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full z-[70] mt-2 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          {items.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-slate-500">
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-500" />
                  <span>Searching OpenStreetMap...</span>
                </>
              ) : searched ? (
                <>
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>No matches found — press Plan Trip to search &ldquo;{value.trim()}&rdquo;</span>
                </>
              ) : (
                <>
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <span>Type any city, town, or landmark</span>
                </>
              )}
            </div>
          ) : (
            items.map((place, idx) => (
              <button
                key={`${place.name}-${place.state}-${place.country}-${idx}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(place.name);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition hover:bg-brand-50 dark:hover:bg-slate-800"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {place.name}
                  </p>
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {place.state ? `${place.state}, ` : ""}
                    {place.country}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {place.category}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
