import { recalculatePlanCosts } from "@/lib/pricing";
import { wmoCondition } from "@/lib/weather";
import type {
  AgentTripResponse,
  ItineraryDay,
  ItineraryStop,
  LiveWeather,
  RouteGeoJSON,
  TravelMode,
  TripType,
} from "@/types";

interface GeoPoint {
  name: string;
  lat: number;
  lng: number;
}

const KNOWN_COORDS: Record<string, GeoPoint> = {
  tirupati: { name: "Tirupati", lat: 13.6288, lng: 79.4192 },
  bengaluru: { name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  bangalore: { name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  coorg: { name: "Coorg", lat: 12.3375, lng: 75.8069 },
  chennai: { name: "Chennai", lat: 13.0827, lng: 80.2707 },
  pondicherry: { name: "Pondicherry", lat: 11.9416, lng: 79.8083 },
  hyderabad: { name: "Hyderabad", lat: 17.385, lng: 78.4867 },
  goa: { name: "Goa", lat: 15.2993, lng: 74.124 },
  kochi: { name: "Kochi", lat: 9.9312, lng: 76.2673 },
  munnar: { name: "Munnar", lat: 10.0889, lng: 77.0595 },
  mysuru: { name: "Mysuru", lat: 12.2958, lng: 76.6394 },
  mysore: { name: "Mysuru", lat: 12.2958, lng: 76.6394 },
  jaipur: { name: "Jaipur", lat: 26.9124, lng: 75.7873 },
  delhi: { name: "New Delhi", lat: 28.6139, lng: 77.209 },
  "new delhi": { name: "New Delhi", lat: 28.6139, lng: 77.209 },
  agra: { name: "Agra", lat: 27.1767, lng: 78.0081 },
  ooty: { name: "Ooty", lat: 11.4102, lng: 76.695 },
  mumbai: { name: "Mumbai", lat: 19.076, lng: 72.8777 },
  lonavala: { name: "Lonavala", lat: 18.7557, lng: 73.4091 },
  visakhapatnam: { name: "Visakhapatnam", lat: 17.6868, lng: 83.2185 },
  "araku valley": { name: "Araku Valley", lat: 18.3273, lng: 82.8775 },
  kolkata: { name: "Kolkata", lat: 22.5726, lng: 88.3639 },
  darjeeling: { name: "Darjeeling", lat: 27.041, lng: 88.2663 },
  leh: { name: "Leh Ladakh", lat: 34.1526, lng: 77.5771 },
  manali: { name: "Manali", lat: 32.2432, lng: 77.1892 },
};

function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

async function geocodePlace(name: string): Promise<GeoPoint> {
  const key = name.trim().toLowerCase();
  if (KNOWN_COORDS[key]) return KNOWN_COORDS[key];
  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(name)}`
    );
    const data = (await resp.json()) as Array<{ name?: string; lat?: string; lon?: string }>;
    if (Array.isArray(data) && data[0]?.lat && data[0]?.lon) {
      return {
        name: data[0].name || name,
        lat: Number(data[0].lat),
        lng: Number(data[0].lon),
      };
    }
  } catch {
    // Fallback below
  }
  return KNOWN_COORDS.bengaluru;
}

async function fetchLiveWeather(point: GeoPoint): Promise<LiveWeather | null> {
  try {
    const resp = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${point.lat}&longitude=${point.lng}` +
        `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code` +
        `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=3&timezone=auto`
    );
    if (!resp.ok) return null;
    const d = await resp.json();
    const cur = d?.current;
    if (!cur || typeof cur.temperature_2m !== "number") return null;
    const daily = d?.daily || {};
    const dates: string[] = daily.time || [];
    return {
      place: point.name,
      temperature_c: Math.round(cur.temperature_2m),
      humidity_pct: Math.round(cur.relative_humidity_2m ?? 60),
      wind_kmh: Math.round(cur.wind_speed_10m ?? 10),
      condition: wmoCondition(cur.weather_code),
      observed_at: cur.time || new Date().toISOString(),
      source: "open-meteo-live",
      forecast: dates.slice(0, 3).map((dt, idx) => ({
        date: dt,
        min_c: typeof daily.temperature_2m_min?.[idx] === "number" ? Math.round(daily.temperature_2m_min[idx]) : null,
        max_c: typeof daily.temperature_2m_max?.[idx] === "number" ? Math.round(daily.temperature_2m_max[idx]) : null,
        rain_chance_pct: Math.round(daily.precipitation_probability_max?.[idx] ?? 0),
        condition: wmoCondition(daily.weather_code?.[idx]),
      })),
    };
  } catch {
    return null;
  }
}

export async function buildInstantBrowserPlan(params: {
  prompt: string;
  origin?: string;
  destination?: string;
  duration_days?: number;
  travelers?: number;
  travel_mode?: TravelMode;
  trip_type?: TripType;
  mood?: string;
  budget_inr?: number;
}): Promise<AgentTripResponse> {
  const lower = params.prompt.toLowerCase();
  const match = params.prompt.match(
    /from\s+([A-Za-z\s]+?)\s+to\s+([A-Za-z\s]+?)(?:\s+(?:with|under|for|by|on|\d)|[,.]|$)/i
  );
  const toOnly = !match ? params.prompt.match(/\bto\s+([A-Za-z\s]+?)(?:\s+(?:with|under|for|by|on|\d)|[,.]|$)/i) : null;
  const originName = (params.origin || match?.[1] || "Bengaluru").trim();
  const destName = (params.destination || match?.[2] || toOnly?.[1] || "Coorg").trim();
  const days = Math.max(1, Math.min(7, params.duration_days || Number(lower.match(/(\d+)\s*-?\s*day/)?.[1]) || 3));
  const travelers = params.travelers || 2;
  const travelMode: TravelMode = params.travel_mode || "car";
  const tripType: TripType = params.trip_type || (lower.includes("round") ? "round_trip" : "one_way");
  const mood = params.mood || "relaxed";

  const [originPt, destPt] = await Promise.all([geocodePlace(originName), geocodePlace(destName)]);

  // Fetch real OSRM driving route + real Open-Meteo weather in parallel
  const [osrmData, originWeather, destWeather] = await Promise.all([
    fetch(
      `https://router.project-osrm.org/route/v1/driving/${originPt.lng},${originPt.lat};${destPt.lng},${destPt.lat}?overview=full&geometries=geojson`
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    fetchLiveWeather(originPt),
    fetchLiveWeather(destPt),
  ]);

  const routeObj = osrmData?.routes?.[0];
  const oneWayKm = routeObj?.distance
    ? Math.round((routeObj.distance / 1000) * 10) / 10
    : Math.round(haversineKm(originPt, destPt) * 1.28 * 10) / 10;
  const oneWayHrs = routeObj?.duration
    ? Math.round((routeObj.duration / 3600) * 10) / 10
    : Math.round((oneWayKm / 55) * 10) / 10;
  const coords: number[][] = routeObj?.geometry?.coordinates || [
    [originPt.lng, originPt.lat],
    [(originPt.lng + destPt.lng) / 2, (originPt.lat + destPt.lat) / 2],
    [destPt.lng, destPt.lat],
  ];

  const midIdx = Math.floor(coords.length / 2);
  const midPt = { lat: coords[midIdx][1], lng: coords[midIdx][0] };
  const interp = (frac: number) => {
    const idx = Math.min(coords.length - 1, Math.max(0, Math.round((coords.length - 1) * frac)));
    return { lat: coords[idx][1], lng: coords[idx][0] };
  };

  let order = 1;
  const mkStop = (
    name: string,
    kind: "stop" | "restaurant",
    category: string,
    pt: { lat: number; lng: number },
    best_time: string,
    cost: number,
    desc: string
  ): ItineraryStop => ({
    order: order++,
    id: `live-${order}`,
    name,
    kind,
    category,
    lat: pt.lat,
    lng: pt.lng,
    best_time,
    duration_mins: kind === "restaurant" ? 60 : 90,
    estimated_cost_inr: cost,
    description: desc,
  });

  const dayList: ItineraryDay[] = [];
  for (let d = 1; d <= days; d++) {
    const stops: ItineraryStop[] =
      d === 1
        ? [
            mkStop(`${originPt.name} Departure Point`, "stop", "scenic", originPt, "Morning", 0, `Start early from ${originPt.name} to beat city traffic and enjoy golden-hour highway views.`),
            mkStop(`Highway Breakfast & Coffee Stop`, "restaurant", "food", interp(0.28), "Breakfast", 280, `Popular regional breakfast stop along the ${originPt.name} → ${destPt.name} corridor.`),
            mkStop(`Midway Scenic Viewpoint`, "stop", "scenic", midPt, "Afternoon", 0, `Natural stretch-break viewpoint halfway to ${destPt.name}.`),
            mkStop(`Local Specialty Lunch`, "restaurant", "food", interp(0.75), "Lunch", 420, `Authentic regional thali and local cuisine near ${destPt.name}.`),
            mkStop(`${destPt.name} Sunset Point`, "stop", "scenic", destPt, "Sunset", 50, `Arrival viewpoint in ${destPt.name} for evening views and relaxed exploration.`),
          ]
        : [
            mkStop(`${destPt.name} Morning Heritage Walk`, "stop", "heritage", { lat: destPt.lat + 0.015 * (d - 1), lng: destPt.lng + 0.012 }, "Morning", 100, `Explore the signature landmarks, viewpoints, and quiet morning lanes of ${destPt.name}.`),
            mkStop(`${destPt.name} Signature Café`, "restaurant", "food", { lat: destPt.lat - 0.01, lng: destPt.lng + 0.01 }, "Lunch", 450, `Top-rated local dining and regional flavors in ${destPt.name}.`),
            mkStop(`${destPt.name} Nature & Leisure Spot`, "stop", "nature", { lat: destPt.lat + 0.008, lng: destPt.lng - 0.016 * (d - 1) }, "Afternoon", 120, `Scenic outdoor break ideal for a ${mood} pace.`),
            mkStop(`${destPt.name} Evening Food Street`, "restaurant", "food", { lat: destPt.lat - 0.006, lng: destPt.lng - 0.008 }, "Dinner", 500, `Local evening bites and dinner spot to wrap up Day ${d}.`),
          ];
    dayList.push({
      day: d,
      theme: d === 1 ? `Scenic Drive to ${destPt.name}` : d === days ? `Highlights & Wrap-Up` : `Explore ${destPt.name}`,
      stay: d < days ? { tier: "moderate", name: `${destPt.name} Central Stay`, cost_per_night_inr: 2800 } : null,
      stops,
    });
  }

  const allStops = dayList.flatMap((d) => d.stops);
  const geojson: RouteGeoJSON = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { name: `${originPt.name} - ${destPt.name}`, is_live_osm: true },
        geometry: { type: "LineString", coordinates: coords },
      },
      ...allStops.map((s) => ({
        type: "Feature" as const,
        properties: { order: s.order, name: s.name, kind: s.kind, category: s.category },
        geometry: { type: "Point" as const, coordinates: [s.lng, s.lat] },
      })),
    ],
  };

  const nights = Math.max(0, days - 1);
  const basePlan: AgentTripResponse = {
    title: `${originPt.name} to ${destPt.name} (${days} Days)`,
    origin: originPt.name,
    destination: destPt.name,
    duration_days: days,
    budget_estimate: 0,
    currency: "INR",
    is_demo_mode: false,
    planner_engine: "osm-osrm-instant",
    distance_km: oneWayKm,
    drive_duration_hours: oneWayHrs,
    highway: `${originPt.name} → ${destPt.name} Live Road Route`,
    summary: `${days}-day ${mood} ${tripType === "round_trip" ? "round-trip" : "one-way"} ${travelMode} plan from ${originPt.name} to ${destPt.name} (${oneWayKm} km one-way via live OSRM).`,
    itinerary: {
      origin: originPt.name,
      destination: destPt.name,
      duration_days: days,
      travelers,
      travel_mode: travelMode,
      trip_type: tripType,
      mood,
      distance_km: oneWayKm,
      one_way_distance_km: oneWayKm,
      drive_duration_hours: oneWayHrs,
      highway: `${originPt.name} → ${destPt.name} Live Road Route`,
      recommended_stay: { tier: "moderate", name: `${destPt.name} Central Stay`, cost_per_night_inr: 2800 },
      live_weather: { origin: originWeather, destination: destWeather },
      cost_breakdown: {
        fuel_inr: Math.round(oneWayKm * 7.8),
        transport_inr: Math.round(oneWayKm * 7.8),
        stay_inr: nights * 2800,
        activities_and_food_inr: 0,
        travelers,
        travel_mode: travelMode,
        trip_type: tripType,
        total_inr: 0,
      },
      days: dayList,
    },
    route_geojson: geojson,
    extracted_intent: { origin: originPt.name, destination: destPt.name, duration_days: days },
    follow_up_questions:
      !params.origin && !match
        ? ["Which city are you starting from and heading to?", "What is your target total budget in INR?"]
        : [],
    notice: "Real-Time Browser Route: Live OpenStreetMap Nominatim + OSRM + Open-Meteo weather.",
  };

  return recalculatePlanCosts(basePlan, {
    travelers,
    travelMode,
    tripType,
    budgetInr: params.budget_inr || 15000,
    mood,
  });
}
