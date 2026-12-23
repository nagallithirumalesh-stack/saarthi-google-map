"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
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
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .suggestPlaces(value.trim())
        .then((res) => {
          if (!cancelled) setItems(res.places);
        })
        .catch(() => {
          if (!cancelled) setItems([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, open]);

  return (
    <div ref={wrapperRef} className={`relative min-w-0 flex-1 ${open ? "z-40" : "z-10"}`}>
      {label && !embedded && (
        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <span
          className={`pointer-events-none shrink-0 rounded-full ${dotColor} ${
            embedded ? "h-2.5 w-2.5 ml-3.5" : "absolute left-3 h-2.5 w-2.5"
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
              ? "w-full bg-transparent py-3 pl-3 pr-9 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none dark:text-white"
              : "w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-8 pr-8 text-sm font-semibold text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          }
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-slate-400" />
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          {items.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-slate-500">
              <Search className="h-3.5 w-3.5" />
              {loading ? "Searching live OpenStreetMap..." : "Type any city, town, or landmark"}
            </div>
          ) : (
            items.map((place) => (
              <button
                key={`${place.name}-${place.state}-${place.country}`}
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
