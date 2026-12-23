import type { TravelPreference, Trip } from "@/types";

const TRIPS_KEY = "saarthi_saved_trips_v1";
const PREFS_KEY = "saarthi_preferences_v1";

export const DEFAULT_PREFS: TravelPreference = {
  id: 0,
  user_id: 0,
  budget_tier: "moderate",
  interests: ["scenic", "food", "culture"],
  travel_style: "balanced",
  preferred_currency: "INR",
  updated_at: new Date().toISOString(),
};

export function loadLocalTrips(): Trip[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TRIPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Trip[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalTrips(trips: Trip[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TRIPS_KEY, JSON.stringify(trips.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertLocalTrip(trip: Trip): Trip[] {
  const existing = loadLocalTrips().filter((t) => t.id !== trip.id);
  const next = [trip, ...existing];
  saveLocalTrips(next);
  return next;
}

export function removeLocalTrip(id: number): Trip[] {
  const next = loadLocalTrips().filter((t) => t.id !== id);
  saveLocalTrips(next);
  return next;
}

export function loadLocalPreferences(): TravelPreference {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<TravelPreference>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveLocalPreferences(pref: Partial<TravelPreference>): TravelPreference {
  const next: TravelPreference = {
    ...loadLocalPreferences(),
    ...pref,
    updated_at: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
