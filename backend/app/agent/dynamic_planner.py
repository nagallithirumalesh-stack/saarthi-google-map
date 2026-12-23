"""Dynamic ₹0 geocoding (Nominatim/OSM), real road routing (OSRM), and AI stop generation.

Allows Saarthi to plan realistic road trips between ANY two places worldwide
(e.g., Hyderabad -> Goa, Mumbai -> Lonavala, Delhi -> Jaipur, Kochi -> Munnar)
with zero paid API keys.
"""

from __future__ import annotations

import json
import math
import re
import time
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from typing import Any, Optional

import httpx

from app.core.config import settings

USER_AGENT = "Saarthi-RoadTrip-Planner/1.0 (https://github.com/saarthi-ai)"
CITIES_FILE = Path(__file__).resolve().parent.parent / "data" / "cities.json"

# Lightweight 15-minute TTL cache so repeated route/weather lookups return in <50ms
_BUNDLE_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_CACHE_TTL_SECONDS = 900


@lru_cache(maxsize=1)
def load_cities_catalog() -> list[dict[str, Any]]:
    """Load the built-in 130+ Indian & global cities/places catalog."""
    if not CITIES_FILE.exists():
        return []
    with open(CITIES_FILE, "r", encoding="utf-8") as fh:
        return json.load(fh)


def find_city_in_catalog(place_name: str) -> Optional[dict[str, Any]]:
    """Fast local coordinate lookup before hitting external Nominatim API."""
    q = place_name.strip().lower()
    if not q:
        return None
    aliases = {
        "bangalore": "bengaluru",
        "madras": "chennai",
        "bombay": "mumbai",
        "calcutta": "kolkata",
        "mysore": "mysuru",
        "pondy": "pondicherry",
        "puducherry": "pondicherry",
        "vizag": "visakhapatnam",
        "delhi": "new delhi",
        "kodagu": "coorg",
        "madikeri": "coorg",
        "trivandrum": "thiruvananthapuram",
        "cochin": "kochi",
        "alappuzha": "alleppey",
        "panjim": "panaji",
        "benares": "varanasi",
        "kashi": "varanasi",
        "allahabad": "prayagraj",
        "leh": "leh ladakh",
        "ladakh": "leh ladakh",
    }
    target = aliases.get(q, q)
    for city in load_cities_catalog():
        if city["name"].lower() == target:
            return {
                "name": city["name"],
                "display_name": f"{city['name']}, {city['state']}, {city['country']}",
                "lat": float(city["lat"]),
                "lng": float(city["lng"]),
            }
    return None


WMO_WEATHER_CODES: dict[int, str] = {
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
    81: "Moderate Showers",
    82: "Heavy Showers",
    95: "Thunderstorm",
}


def fetch_live_weather(lat: float, lng: float, place_name: str) -> Optional[dict[str, Any]]:
    """Fetch REAL-TIME current weather and 3-day forecast from Open-Meteo (free, no key)."""
    try:
        with httpx.Client(timeout=6.0, headers={"User-Agent": USER_AGENT}) as client:
            resp = client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": round(lat, 4),
                    "longitude": round(lng, 4),
                    "current": "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
                    "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
                    "forecast_days": 3,
                    "timezone": "auto",
                },
            )
            resp.raise_for_status()
            data = resp.json()
            cur = data.get("current", {})
            daily = data.get("daily", {})
            code = int(cur.get("weather_code", 0) or 0)
            forecast: list[dict[str, Any]] = []
            dates = daily.get("time", []) or []
            maxs = daily.get("temperature_2m_max", []) or []
            mins = daily.get("temperature_2m_min", []) or []
            rains = daily.get("precipitation_probability_max", []) or []
            codes = daily.get("weather_code", []) or []
            for i in range(min(3, len(dates))):
                forecast.append(
                    {
                        "date": dates[i],
                        "min_c": round(float(mins[i]), 1) if i < len(mins) and mins[i] is not None else None,
                        "max_c": round(float(maxs[i]), 1) if i < len(maxs) and maxs[i] is not None else None,
                        "rain_chance_pct": int(rains[i]) if i < len(rains) and rains[i] is not None else 0,
                        "condition": WMO_WEATHER_CODES.get(int(codes[i] or 0), "Clear") if i < len(codes) else "Clear",
                    }
                )
            return {
                "place": place_name,
                "temperature_c": round(float(cur.get("temperature_2m", 0)), 1),
                "humidity_pct": int(cur.get("relative_humidity_2m", 0) or 0),
                "wind_kmh": round(float(cur.get("wind_speed_10m", 0)), 1),
                "condition": WMO_WEATHER_CODES.get(code, "Clear"),
                "observed_at": str(cur.get("time", "")),
                "source": "Open-Meteo Live Weather",
                "forecast": forecast,
            }
    except Exception:
        return None


def suggest_places(query: str, limit: int = 10) -> list[dict[str, Any]]:
    """Query LIVE OpenStreetMap Nominatim first so real places worldwide appear dynamically."""
    q = query.strip()
    results: list[dict[str, Any]] = []
    seen: set[str] = set()

    # 1. Live OpenStreetMap Nominatim search first (real-time global data)
    if len(q) >= 2:
        try:
            with httpx.Client(timeout=5.0, headers={"User-Agent": USER_AGENT}) as client:
                resp = client.get(
                    "https://nominatim.openstreetmap.org/search",
                    params={"q": q, "format": "json", "limit": limit, "addressdetails": 1},
                )
                resp.raise_for_status()
                for item in resp.json():
                    display = str(item.get("display_name", ""))
                    parts = [p.strip() for p in display.split(",") if p.strip()]
                    short_name = parts[0] if parts else q.title()
                    addr = item.get("address", {}) or {}
                    state = str(addr.get("state") or addr.get("county") or (parts[1] if len(parts) > 1 else ""))
                    country = str(addr.get("country") or (parts[-1] if parts else ""))
                    key = f"{short_name.lower()}|{state.lower()}"
                    if key in seen:
                        continue
                    seen.add(key)
                    results.append(
                        {
                            "name": short_name,
                            "state": state,
                            "country": country,
                            "region": "Global" if country.lower() != "india" else "India",
                            "category": str(item.get("type") or "place"),
                            "lat": float(item["lat"]),
                            "lng": float(item["lon"]),
                            "source": "osm_live",
                        }
                    )
                    if len(results) >= limit:
                        return results
        except Exception:
            pass

    # 2. Offline catalog fallback only if Nominatim is unreachable or query is empty
    q_low = q.lower()
    for city in load_cities_catalog():
        hay = f"{city['name']} {city['state']} {city['country']} {city['category']}".lower()
        if not q_low or q_low in hay:
            key = f"{city['name'].lower()}|{city['state'].lower()}"
            if key not in seen:
                seen.add(key)
                results.append({**city, "source": "catalog"})
            if len(results) >= limit:
                break

    return results


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 1)


def geocode_place(place_name: str, country_hint: Optional[str] = None) -> Optional[dict[str, Any]]:
    """Geocode any city or landmark — instant local catalog first, then OSM Nominatim."""
    query = place_name.strip()
    if not query:
        return None
    cached = find_city_in_catalog(query)
    if cached:
        return cached
    if country_hint and country_hint.lower() not in query.lower():
        search_q = f"{query}, {country_hint}"
    else:
        search_q = query

    try:
        with httpx.Client(timeout=8.0, headers={"User-Agent": USER_AGENT}) as client:
            resp = client.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": search_q, "format": "json", "limit": 1},
            )
            resp.raise_for_status()
            results = resp.json()
            if not results and country_hint:
                # Retry globally if country hint returned nothing (e.g. Paris -> London)
                resp2 = client.get(
                    "https://nominatim.openstreetmap.org/search",
                    params={"q": query, "format": "json", "limit": 1},
                )
                resp2.raise_for_status()
                results = resp2.json()
            if results:
                item = results[0]
                return {
                    "name": query,
                    "display_name": item.get("display_name", query),
                    "lat": float(item["lat"]),
                    "lng": float(item["lon"]),
                }
    except Exception:
        return None
    return None


def get_osrm_route(
    origin_geo: dict[str, Any],
    dest_geo: dict[str, Any],
) -> Optional[dict[str, Any]]:
    """Fetch real road driving geometry, distance (km), and duration (hrs) via public OSRM."""
    o_lng, o_lat = origin_geo["lng"], origin_geo["lat"]
    d_lng, d_lat = dest_geo["lng"], dest_geo["lat"]
    url = f"https://router.project-osrm.org/route/v1/driving/{o_lng},{o_lat};{d_lng},{d_lat}"
    try:
        with httpx.Client(timeout=10.0, headers={"User-Agent": USER_AGENT}) as client:
            resp = client.get(
                url,
                params={"overview": "full", "geometries": "geojson", "steps": "false"},
            )
            resp.raise_for_status()
            data = resp.json()
            if data.get("code") == "Ok" and data.get("routes"):
                route = data["routes"][0]
                dist_km = round(float(route["distance"]) / 1000.0, 1)
                dur_hrs = round(float(route["duration"]) / 3600.0, 1)
                coords = route["geometry"]["coordinates"]
                # Thin very dense polylines (> 220 points) so JSON payload stays snappy
                if len(coords) > 220:
                    step = max(1, len(coords) // 200)
                    coords = coords[::step] + ([coords[-1]] if coords[-1] != coords[::step][-1] else [])
                return {
                    "distance_km": dist_km,
                    "drive_duration_hours": max(0.3, dur_hrs),
                    "highway": "OpenStreetMap Road Network (OSRM)",
                    "base_fuel_cost_inr": round(dist_km * 7.8),
                    "route_geojson": {
                        "type": "FeatureCollection",
                        "features": [
                            {
                                "type": "Feature",
                                "properties": {
                                    "name": f"{origin_geo['name']} – {dest_geo['name']}",
                                    "distance_km": dist_km,
                                    "is_live_osm": True,
                                },
                                "geometry": {"type": "LineString", "coordinates": coords},
                            }
                        ],
                    },
                }
    except Exception:
        return None
    return None


def _parse_json_object(raw_text: str) -> Optional[dict[str, Any]]:
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, flags=re.DOTALL)
        if match:
            try:
                parsed = json.loads(match.group(0))
                return parsed if isinstance(parsed, dict) else None
            except json.JSONDecodeError:
                return None
    return None


def generate_stops_with_ai(
    origin: str,
    destination: str,
    duration_days: int,
    interests: list[str],
    budget_tier: str,
) -> Optional[dict[str, Any]]:
    """Ask NVIDIA Build API (or Gemini) for realistic local stops, restaurants, and stays."""
    num_stops = max(4, min(8, duration_days * 2 + 1))
    prompt = (
        f"Road trip {origin}->{destination} ({duration_days}d, {', '.join(interests[:3])}, {budget_tier}). "
        f"ONLY compact JSON, <=8-word descriptions:\n"
        f'{{"highway":"name","stops":[{{"name":"real place","category":"scenic|heritage|nature|culture|adventure",'
        f'"lat":0.0,"lng":0.0,"duration_mins":60,"estimated_cost_inr":50,"best_time":"Morning|Afternoon|Sunset|Evening","description":"short"}}],'
        f'"restaurants":[{{"name":"real spot","cuisine":"type","lat":0.0,"lng":0.0,"estimated_cost_inr":400,"best_time":"Breakfast|Lunch|Dinner","description":"short"}}],'
        f'"stay":{{"tier":"{budget_tier}","name":"hotel in {destination}","cost_per_night_inr":3200}}}} '
        f"Give {num_stops} stops and {min(5, duration_days + 2)} distinct restaurants near {origin} & {destination}."
    )

    raw_text: Optional[str] = None

    # 1. Try NVIDIA Build API if configured (thinking disabled + compact prompt for ~2-3x faster response)
    if settings.has_nvidia_key:
        try:
            endpoint = f"{settings.NVIDIA_BASE_URL.rstrip('/')}/chat/completions"
            with httpx.Client(timeout=28.0) as client:
                resp = client.post(
                    endpoint,
                    headers={
                        "Authorization": f"Bearer {settings.NVIDIA_API_KEY.strip()}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": settings.NVIDIA_MODEL,
                        "messages": [
                            {
                                "role": "system",
                                "content": "Output ONLY valid minified JSON. No markdown, no explanation.",
                            },
                            {"role": "user", "content": prompt},
                        ],
                        "temperature": 0.15,
                        "max_tokens": 2200,
                        "chat_template_kwargs": {"enable_thinking": False},
                    },
                )
                resp.raise_for_status()
                msg = resp.json()["choices"][0]["message"]
                raw_text = msg.get("content") or msg.get("reasoning_content")
        except Exception:
            raw_text = None

    # 2. Fallback to Gemini Free Tier if configured
    if not raw_text and settings.has_gemini_key:
        try:
            from google import genai  # type: ignore

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
            )
            raw_text = resp.text
        except Exception:
            raw_text = None

    if not raw_text:
        return None

    parsed = _parse_json_object(raw_text)
    if not parsed or not isinstance(parsed.get("stops"), list) or len(parsed["stops"]) == 0:
        return None
    return parsed


def _interp_along_coords(coords: list[list[float]], fraction: float) -> tuple[float, float]:
    if not coords:
        return 12.9716, 77.5946
    idx = min(len(coords) - 1, max(0, int(round(fraction * (len(coords) - 1)))))
    lng, lat = coords[idx]
    return float(lat), float(lng)


def _valid_near_corridor(lat: Any, lng: Any, o_lat: float, o_lng: float, d_lat: float, d_lng: float) -> bool:
    try:
        fl, fg = float(lat), float(lng)
    except (TypeError, ValueError):
        return False
    if not (-90 <= fl <= 90 and -180 <= fg <= 180):
        return False
    corridor_km = max(60.0, _haversine_km(o_lat, o_lng, d_lat, d_lng))
    margin_km = max(120.0, corridor_km * 0.75)
    return (
        _haversine_km(fl, fg, o_lat, o_lng) <= corridor_km + margin_km
        and _haversine_km(fl, fg, d_lat, d_lng) <= corridor_km + margin_km
    )


def build_dynamic_trip_bundle(
    origin: str,
    destination: str,
    duration_days: int,
    interests: list[str],
    budget_tier: str,
) -> Optional[dict[str, Any]]:
    """Build a complete live OSM + OSRM + Weather + AI bundle in PARALLEL with 15-min cache."""
    cache_key = (
        f"{origin.strip().lower()}|{destination.strip().lower()}|"
        f"{duration_days}|{budget_tier}|{','.join(sorted(interests[:3]))}"
    )
    cached = _BUNDLE_CACHE.get(cache_key)
    if cached and (time.monotonic() - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    # Step 1: Geocode origin & destination IN PARALLEL
    with ThreadPoolExecutor(max_workers=2) as geo_pool:
        fut_o = geo_pool.submit(geocode_place, origin)
        fut_d = geo_pool.submit(geocode_place, destination)
        origin_geo = fut_o.result()
        dest_geo = fut_d.result()
    if not origin_geo or not dest_geo:
        return None

    # Step 2: Run OSRM route + Origin Weather + Dest Weather + AI Stops ALL IN PARALLEL (~3x faster!)
    with ThreadPoolExecutor(max_workers=4) as pool:
        fut_osrm = pool.submit(get_osrm_route, origin_geo, dest_geo)
        fut_w_o = pool.submit(fetch_live_weather, origin_geo["lat"], origin_geo["lng"], origin.title())
        fut_w_d = pool.submit(fetch_live_weather, dest_geo["lat"], dest_geo["lng"], destination.title())
        fut_ai = pool.submit(
            generate_stops_with_ai, origin, destination, duration_days, interests, budget_tier
        )
        osrm = fut_osrm.result()
        origin_weather = fut_w_o.result()
        dest_weather = fut_w_d.result()
        ai_data = fut_ai.result()

    if osrm:
        route_geojson = osrm["route_geojson"]
        distance_km = osrm["distance_km"]
        duration_hrs = osrm["drive_duration_hours"]
        highway = osrm["highway"]
        base_fuel_cost = osrm["base_fuel_cost_inr"]
        coords = route_geojson["features"][0]["geometry"]["coordinates"]
    else:
        # Clean straight-line fallback if OSRM is temporarily unreachable
        crow_km = _haversine_km(
            origin_geo["lat"], origin_geo["lng"], dest_geo["lat"], dest_geo["lng"]
        )
        distance_km = round(crow_km * 1.25, 1)
        duration_hrs = round(max(0.5, distance_km / 52.0), 1)
        highway = "Estimated Highway Corridor"
        base_fuel_cost = round(distance_km * 7.8)
        coords = [
            [origin_geo["lng"], origin_geo["lat"]],
            [dest_geo["lng"], dest_geo["lat"]],
        ]
        route_geojson = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {"name": f"{origin} – {destination}", "is_live_osm": True},
                    "geometry": {"type": "LineString", "coordinates": coords},
                }
            ],
        }

    o_lat, o_lng = origin_geo["lat"], origin_geo["lng"]
    d_lat, d_lng = dest_geo["lat"], dest_geo["lng"]

    selected_stops: list[dict[str, Any]] = []
    restaurants: list[dict[str, Any]] = []

    if ai_data:
        if ai_data.get("highway"):
            highway = str(ai_data["highway"])[:120]

        raw_stops = ai_data.get("stops", [])
        for i, s in enumerate(raw_stops):
            if not isinstance(s, dict) or not s.get("name"):
                continue
            if _valid_near_corridor(s.get("lat"), s.get("lng"), o_lat, o_lng, d_lat, d_lng):
                lat, lng = float(s["lat"]), float(s["lng"])
            else:
                lat, lng = _interp_along_coords(coords, (i + 1) / (len(raw_stops) + 1))
            selected_stops.append(
                {
                    "id": f"dyn-s-{i + 1}",
                    "name": str(s["name"])[:120],
                    "category": str(s.get("category", "scenic")).lower(),
                    "lat": round(lat, 5),
                    "lng": round(lng, 5),
                    "duration_mins": int(s.get("duration_mins", 75) or 75),
                    "estimated_cost_inr": max(0, int(s.get("estimated_cost_inr", 150) or 0)),
                    "best_time": str(s.get("best_time", "Morning")),
                    "description": str(s.get("description", f"Recommended stop near {destination}.")),
                }
            )

        raw_rests = ai_data.get("restaurants", [])
        for i, r in enumerate(raw_rests):
            if not isinstance(r, dict) or not r.get("name"):
                continue
            if _valid_near_corridor(r.get("lat"), r.get("lng"), o_lat, o_lng, d_lat, d_lng):
                lat, lng = float(r["lat"]), float(r["lng"])
            else:
                lat, lng = _interp_along_coords(coords, (i + 1) / (len(raw_rests) + 1))
            restaurants.append(
                {
                    "id": f"dyn-r-{i + 1}",
                    "name": str(r["name"])[:120],
                    "category": "food",
                    "cuisine": str(r.get("cuisine", "Local Cuisine")),
                    "lat": round(lat, 5),
                    "lng": round(lng, 5),
                    "estimated_cost_inr": max(100, int(r.get("estimated_cost_inr", 450) or 450)),
                    "best_time": str(r.get("best_time", "Lunch")),
                    "description": str(r.get("description", f"Popular dining stop along {origin}–{destination}.")),
                }
            )

        ai_stay = ai_data.get("stay")
        if isinstance(ai_stay, dict) and ai_stay.get("name"):
            chosen_stay = {
                "tier": budget_tier,
                "name": str(ai_stay["name"])[:100],
                "cost_per_night_inr": max(800, int(ai_stay.get("cost_per_night_inr", 3200) or 3200)),
            }
        else:
            tier_map = {"budget": 1500, "moderate": 3400, "comfort": 6000, "luxury": 14000}
            chosen_stay = {
                "tier": budget_tier,
                "name": f"{destination.title()} Central Stay ({budget_tier.title()})",
                "cost_per_night_inr": tier_map.get(budget_tier, 3400),
            }
    else:
        # Pure OSM/OSRM fallback when no LLM responded
        mid_lat, mid_lng = _interp_along_coords(coords, 0.5)
        selected_stops = [
            {
                "id": "dyn-s-1",
                "name": f"{origin.title()} Departure Point",
                "category": "scenic",
                "lat": round(o_lat, 5),
                "lng": round(o_lng, 5),
                "duration_mins": 30,
                "estimated_cost_inr": 0,
                "best_time": "Morning",
                "description": f"Start your road trip from {origin.title()} along the mapped highway corridor.",
            },
            {
                "id": "dyn-s-2",
                "name": f"Midway Scenic Stop ({origin.title()}–{destination.title()})",
                "category": "nature",
                "lat": round(mid_lat, 5),
                "lng": round(mid_lng, 5),
                "duration_mins": 60,
                "estimated_cost_inr": 150,
                "best_time": "Afternoon",
                "description": "Break your drive midway for sightseeing, stretching, and local tea.",
            },
            {
                "id": "dyn-s-3",
                "name": f"{destination.title()} City Center & Highlights",
                "category": "culture",
                "lat": round(d_lat, 5),
                "lng": round(d_lng, 5),
                "duration_mins": 120,
                "estimated_cost_inr": 250,
                "best_time": "Evening",
                "description": f"Explore key landmarks, markets, and sunset spots around {destination.title()}.",
            },
        ]
        restaurants = [
            {
                "id": "dyn-r-1",
                "name": f"Highway Tiffin & Diner ({origin.title()}–{destination.title()})",
                "category": "food",
                "cuisine": "Regional Favorites",
                "lat": round(mid_lat, 5),
                "lng": round(mid_lng, 5),
                "estimated_cost_inr": 450,
                "best_time": "Lunch",
                "description": "Convenient family highway pit stop for lunch and refreshments.",
            },
            {
                "id": "dyn-r-2",
                "name": f"{destination.title()} Local Kitchen",
                "category": "food",
                "cuisine": "Local Specialties",
                "lat": round(d_lat, 5),
                "lng": round(d_lng, 5),
                "estimated_cost_inr": 600,
                "best_time": "Dinner",
                "description": f"Sample signature regional dishes in {destination.title()}.",
            },
        ]
        tier_map = {"budget": 1500, "moderate": 3400, "comfort": 6000, "luxury": 14000}
        chosen_stay = {
            "tier": budget_tier,
            "name": f"{destination.title()} Stay ({budget_tier.title()})",
            "cost_per_night_inr": tier_map.get(budget_tier, 3400),
        }

    if not selected_stops:
        return None

    nights = max(0, duration_days - 1)
    result = {
        "is_demo_mode": False if (osrm or ai_data) else settings.is_demo_mode,
        "is_dynamic_route": True,
        "corridor_key": f"dynamic-{origin.lower().replace(' ', '-')}-{destination.lower().replace(' ', '-')}",
        "corridor_title": f"{origin.title()} to {destination.title()} Road Trip",
        "used_ai_stops": bool(ai_data),
        "live_weather": {
            "origin": origin_weather,
            "destination": dest_weather,
        },
        "route": {
            "is_demo_mode": False if (osrm or ai_data) else settings.is_demo_mode,
            "is_exact_match": True,
            "is_dynamic_osm": True,
            "source": "osm_nominatim_osrm" + ("+ai" if ai_data else ""),
            "origin": origin.title(),
            "destination": destination.title(),
            "distance_km": distance_km,
            "drive_duration_hours": duration_hrs,
            "highway": highway,
            "base_fuel_cost_inr": base_fuel_cost,
            "route_geojson": route_geojson,
        },
        "selected_stops": selected_stops,
        "alternate_stops": [],
        "restaurants": restaurants,
        "recommended_stay": chosen_stay,
        "estimated_stay_total_inr": chosen_stay["cost_per_night_inr"] * nights,
        "all_stops_pool": selected_stops,
        "all_restaurants_pool": restaurants,
    }
    _BUNDLE_CACHE[cache_key] = (time.monotonic(), result)
    return result
