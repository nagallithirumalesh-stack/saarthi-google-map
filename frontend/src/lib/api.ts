import { getToken } from "@/lib/auth";
import type {
  AgentTripResponse,
  CorridorsResponse,
  FavoritePlace,
  ForgotPasswordResponse,
  HealthResponse,
  Itinerary,
  RouteGeoJSON,
  SpotlightDestination,
  TokenResponse,
  TravelPreference,
  Trip,
  User,
} from "@/types";

const RAW_API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

function isLocalHostname(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function getEffectiveApiBase(): string | null {
  if (typeof window !== "undefined") {
    const onLocalPage = isLocalHostname(window.location.hostname);
    if (!RAW_API_BASE) {
      // On deployed Vercel / Firebase Hosting with no cloud backend URL configured,
      // stay purely serverless (zero failed requests to visitors' localhost:8000).
      return onLocalPage ? "http://localhost:8000" : null;
    }
    if (!onLocalPage && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(RAW_API_BASE)) {
      return null;
    }
    return RAW_API_BASE;
  }
  return RAW_API_BASE || null;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function parseErrorDetail(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const record = data as Record<string, unknown>;
  if (typeof record.detail === "string") return record.detail;
  if (Array.isArray(record.detail) && record.detail.length > 0) {
    const first = record.detail[0] as Record<string, unknown>;
    const loc = Array.isArray(first.loc) ? first.loc.slice(1).join(".") : "";
    const msg = typeof first.msg === "string" ? first.msg : fallback;
    return loc ? `${loc}: ${msg}` : msg;
  }
  return fallback;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  requiresAuth = true,
  timeoutMs = 4500
): Promise<T> {
  const apiBase = getEffectiveApiBase();
  if (!apiBase) {
    throw new ApiError("Serverless mode active (no remote backend configured).", 0);
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (requiresAuth) {
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${apiBase}${path}`, {
      ...options,
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    throw new ApiError(
      parseErrorDetail(body, `Request failed (${res.status})`),
      res.status
    );
  }

  return body as T;
}

export const api = {
  health: () => request<HealthResponse>("/api/health", {}, false, 2200),

  register: (payload: { email: string; full_name: string; password: string }) =>
    request<TokenResponse>(
      "/api/auth/register",
      { method: "POST", body: JSON.stringify(payload) },
      false
    ),

  login: (payload: { email: string; password: string }) =>
    request<TokenResponse>(
      "/api/auth/login",
      { method: "POST", body: JSON.stringify(payload) },
      false
    ),

  firebaseLogin: (idToken: string) =>
    request<TokenResponse>(
      "/api/auth/firebase",
      { method: "POST", body: JSON.stringify({ id_token: idToken }) },
      false
    ),

  forgotPassword: (email: string) =>
    request<ForgotPasswordResponse>(
      "/api/auth/forgot-password",
      { method: "POST", body: JSON.stringify({ email }) },
      false
    ),

  resetPassword: (payload: { token: string; new_password: string }) =>
    request<{ message: string }>(
      "/api/auth/reset-password",
      { method: "POST", body: JSON.stringify(payload) },
      false
    ),

  me: () => request<User>("/api/auth/me"),

  getPreferences: () => request<TravelPreference>("/api/preferences"),
  updatePreferences: (payload: {
    budget_tier: string;
    interests: string[];
    travel_style: string;
    preferred_currency: string;
  }) =>
    request<TravelPreference>("/api/preferences", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  listTrips: () => request<Trip[]>("/api/trips"),
  getTrip: (id: number) => request<Trip>(`/api/trips/${id}`),
  createTrip: (payload: {
    title: string;
    origin: string;
    destination: string;
    duration_days: number;
    budget_estimate: number;
    is_demo_mode: boolean;
    itinerary_json: Itinerary;
    route_geojson: RouteGeoJSON | null;
  }) =>
    request<Trip>("/api/trips", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTrip: (
    id: number,
    payload: Partial<{
      title: string;
      duration_days: number;
      budget_estimate: number;
    }>
  ) =>
    request<Trip>(`/api/trips/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteTrip: (id: number) =>
    request<void>(`/api/trips/${id}`, { method: "DELETE" }),

  listFavorites: () => request<FavoritePlace[]>("/api/favorites"),
  createFavorite: (payload: {
    trip_id?: number | null;
    place_name: string;
    category: string;
    lat: number;
    lng: number;
    notes?: string;
  }) =>
    request<FavoritePlace>("/api/favorites", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateFavorite: (id: number, payload: { notes?: string; category?: string }) =>
    request<FavoritePlace>(`/api/favorites/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteFavorite: (id: number) =>
    request<void>(`/api/favorites/${id}`, { method: "DELETE" }),

  getCorridors: (params?: { region?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.region && params.region !== "All") qs.set("region", params.region);
    if (params?.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<CorridorsResponse>(`/api/agent/corridors${suffix}`, {}, false, 2500);
  },
  getSpotlight: () =>
    request<{ source: string; destinations: SpotlightDestination[] }>(
      "/api/agent/spotlight",
      {},
      false,
      2200
    ),
  listCities: (params?: { region?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.region && params.region !== "All") qs.set("region", params.region);
    if (params?.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ total: number; regions: string[]; cities: import("@/types").CityEntry[] }>(
      `/api/agent/cities${suffix}`,
      {},
      false
    );
  },
  suggestPlaces: (q: string) =>
    request<{ query: string; places: import("@/types").CityEntry[] }>(
      `/api/agent/places/suggest?q=${encodeURIComponent(q)}`,
      {},
      false,
      2200
    ),
  planTrip: (payload: {
    prompt: string;
    origin?: string;
    destination?: string;
    duration_days?: number;
    budget_inr?: number;
    interests?: string[];
    travelers?: number;
    travel_mode?: "car" | "bike" | "train" | "bus" | "flight";
    trip_type?: "one_way" | "round_trip";
    mood?: string;
  }) =>
    request<AgentTripResponse>(
      "/api/agent/plan",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      true,
      14000
    ),
  refineTrip: (payload: {
    instruction: string;
    current_itinerary: Itinerary;
    route_geojson?: RouteGeoJSON | null;
    conversation_history?: Array<{ role: string; content: string }>;
  }) =>
    request<AgentTripResponse>("/api/agent/refine", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
