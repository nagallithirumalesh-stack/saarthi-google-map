export interface User {
  id: number;
  email: string;
  full_name: string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export type BudgetTier = "budget" | "moderate" | "comfort" | "luxury";
export type TravelStyle =
  | "relaxed"
  | "balanced"
  | "fast-paced"
  | "adventure"
  | "family"
  | "cultural";

export interface TravelPreference {
  id: number;
  user_id: number;
  budget_tier: BudgetTier;
  interests: string[];
  travel_style: TravelStyle;
  preferred_currency: string;
  updated_at: string;
}

export interface ItineraryStop {
  order: number;
  id: string;
  name: string;
  kind: "stop" | "restaurant";
  category: string;
  cuisine?: string;
  lat: number;
  lng: number;
  best_time: string;
  duration_mins: number;
  estimated_cost_inr: number;
  description: string;
}

export interface StayOption {
  tier: string;
  name: string;
  cost_per_night_inr: number;
}

export interface ItineraryDay {
  day: number;
  theme: string;
  stay?: StayOption | null;
  stops: ItineraryStop[];
}

export type TravelMode = "car" | "bike" | "train" | "bus" | "flight";
export type TripType = "one_way" | "round_trip";

export interface CostBreakdown {
  fuel_inr: number;
  transport_inr?: number;
  transport_label?: string;
  stay_inr: number;
  rooms?: number;
  nights?: number;
  activities_and_food_inr: number;
  misc_buffer_inr?: number;
  travelers?: number;
  travel_mode?: TravelMode;
  trip_type?: TripType;
  total_inr: number;
  per_person_inr?: number;
  budget_target_inr?: number | null;
  budget_status?: "under" | "on_target" | "over" | "none";
  budget_delta_inr?: number;
}

export interface WeatherDay {
  date: string;
  min_c: number | null;
  max_c: number | null;
  rain_chance_pct: number;
  condition: string;
}

export interface LiveWeather {
  place: string;
  temperature_c: number;
  humidity_pct: number;
  wind_kmh: number;
  condition: string;
  observed_at: string;
  source: string;
  forecast: WeatherDay[];
}

export interface LiveWeatherBundle {
  origin?: LiveWeather | null;
  destination?: LiveWeather | null;
}

export interface Itinerary {
  corridor_key?: string;
  origin: string;
  destination: string;
  duration_days: number;
  travelers?: number;
  travel_mode?: TravelMode;
  trip_type?: TripType;
  mood?: string;
  distance_km: number;
  one_way_distance_km?: number;
  drive_duration_hours: number;
  highway: string;
  recommended_stay?: StayOption;
  live_weather?: LiveWeatherBundle | null;
  cost_breakdown: CostBreakdown;
  budget_note?: string;
  days: ItineraryDay[];
}

export interface GeoJSONFeature {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: {
    type: "LineString" | "Point";
    coordinates: number[] | number[][];
  };
}

export interface RouteGeoJSON {
  type: "FeatureCollection";
  features: GeoJSONFeature[];
}

export interface AgentTripResponse {
  title: string;
  origin: string;
  destination: string;
  duration_days: number;
  budget_estimate: number;
  currency: string;
  is_demo_mode: boolean;
  planner_engine: string;
  distance_km: number;
  drive_duration_hours: number;
  highway: string;
  summary: string;
  itinerary: Itinerary;
  route_geojson: RouteGeoJSON;
  extracted_intent: Record<string, unknown>;
  follow_up_questions?: string[];
  notice?: string | null;
}

export interface ForgotPasswordResponse {
  message: string;
  reset_token?: string | null;
  expires_in_minutes: number;
}

export interface Trip {
  id: number;
  user_id: number;
  title: string;
  origin: string;
  destination: string;
  duration_days: number;
  budget_estimate: number;
  is_demo_mode: boolean;
  itinerary_json: Itinerary;
  route_geojson: RouteGeoJSON | null;
  created_at: string;
  updated_at: string;
}

export interface FavoritePlace {
  id: number;
  user_id: number;
  trip_id: number | null;
  place_name: string;
  category: string;
  lat: number;
  lng: number;
  notes: string | null;
  created_at: string;
}

export interface CorridorSummary {
  id: string;
  title: string;
  origin: string;
  destination: string;
  distance_km: number;
  drive_duration_hours: number;
  recommended_days: number;
  highway: string;
  region?: string;
}

export interface CorridorsResponse {
  total: number;
  total_all?: number;
  regions?: string[];
  region_counts?: Record<string, number>;
  corridors: CorridorSummary[];
}

export interface SpotlightDestination {
  id: string;
  name: string;
  state: string;
  image_key: string;
  lat: number;
  lng: number;
  recommended_days: number;
  prompt: string;
  temperature_c: number | null;
  condition: string | null;
  is_live: boolean;
}

export interface CityEntry {
  name: string;
  state: string;
  country: string;
  region: string;
  category: string;
  lat: number;
  lng: number;
  source?: string;
}

export interface HealthResponse {
  status: string;
  app: string;
  environment: string;
  routing_mode?: string;
  database_dialect?: string;
  database_ok?: boolean;
  is_demo_mode: boolean;
  has_gemini_key: boolean;
  has_nvidia_key?: boolean;
}
