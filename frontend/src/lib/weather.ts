export const WMO_LABELS: Record<number, string> = {
  0: "Clear Sky",
  1: "Mainly Clear",
  2: "Partly Cloudy",
  3: "Overcast",
  45: "Foggy",
  48: "Rime Fog",
  51: "Light Drizzle",
  53: "Drizzle",
  55: "Dense Drizzle",
  61: "Light Rain",
  63: "Moderate Rain",
  65: "Heavy Rain",
  71: "Light Snow",
  73: "Snow",
  75: "Heavy Snow",
  80: "Rain Showers",
  81: "Showers",
  82: "Heavy Showers",
  95: "Thunderstorm",
};

export function wmoCondition(code: number | null | undefined): string {
  if (typeof code !== "number") return "Clear";
  return WMO_LABELS[code] || "Clear";
}

export interface LiveAlert {
  id: string;
  tone: "warning" | "info" | "ok";
  title: string;
  detail: string;
}

export async function fetchOpenMeteoBatch(
  points: { lat: number; lng: number }[]
): Promise<Array<{ temperature_c: number; weather_code: number | null; wind_kmh: number; rain_pct: number } | null>> {
  if (points.length === 0) return [];
  const lats = points.map((p) => p.lat).join(",");
  const lngs = points.map((p) => p.lng).join(",");
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
    `&current=temperature_2m,weather_code,wind_speed_10m` +
    `&daily=precipitation_probability_max&forecast_days=1&timezone=auto`;
  const resp = await fetch(url);
  if (!resp.ok) return points.map(() => null);
  const raw = await resp.json();
  const rows = Array.isArray(raw) ? raw : [raw];
  return points.map((_, idx) => {
    const row = rows[idx] as {
      current?: { temperature_2m?: number; weather_code?: number; wind_speed_10m?: number };
      daily?: { precipitation_probability_max?: number[] };
    } | undefined;
    const temp = row?.current?.temperature_2m;
    if (typeof temp !== "number") return null;
    const rainArr = row?.daily?.precipitation_probability_max;
    return {
      temperature_c: Math.round(temp),
      weather_code: typeof row?.current?.weather_code === "number" ? row.current.weather_code : null,
      wind_kmh: Math.round(row?.current?.wind_speed_10m ?? 0),
      rain_pct: Array.isArray(rainArr) && typeof rainArr[0] === "number" ? Math.round(rainArr[0]) : 0,
    };
  });
}
