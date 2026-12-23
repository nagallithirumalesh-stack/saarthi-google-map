"""Maps MCP Tool Layer with automatic Demo Mode fallback to demo_data.json.

Exposes three tool functions usable both directly and by the Google ADK Agent:
- search_places
- get_route
- estimate_trip_stops
"""

from __future__ import annotations

import json
import math
from functools import lru_cache
from typing import Any, Optional

import httpx

from app.core.config import settings

CORRIDOR_CITY_ALIASES: dict[str, str] = {
    "tirupati": "tirupati",
    "tirumala": "tirupati",
    "bengaluru": "bengaluru",
    "bangalore": "bengaluru",
    "blr": "bengaluru",
    "coorg": "coorg",
    "kodagu": "coorg",
    "madikeri": "coorg",
    "chennai": "chennai",
    "madras": "chennai",
    "pondicherry": "pondicherry",
    "puducherry": "pondicherry",
    "pondy": "pondicherry",
    "mahabalipuram": "pondicherry",
    "mamallapuram": "pondicherry",
}


@lru_cache(maxsize=1)
def _load_demo_data() -> dict[str, Any]:
    with open(settings.DEMO_DATA_PATH, "r", encoding="utf-8") as fh:
        return json.load(fh)


def _canonical_city(name: str) -> str:
    lowered = name.strip().lower()
    for alias, canonical in CORRIDOR_CITY_ALIASES.items():
        if alias in lowered:
            return canonical
    return lowered


def resolve_corridor(origin: str, destination: str) -> tuple[str, dict[str, Any], bool, bool]:
    """Match an origin/destination pair to a Demo Mode corridor.

    Returns (corridor_key, corridor_data, is_exact_match, is_reversed).
    """
    demo = _load_demo_data()
    corridors: dict[str, Any] = demo["corridors"]

    c_origin = _canonical_city(origin)
    c_dest = _canonical_city(destination)

    mapping = {
        ("tirupati", "bengaluru"): ("tirupati-bengaluru", False),
        ("bengaluru", "tirupati"): ("tirupati-bengaluru", True),
        ("bengaluru", "coorg"): ("bengaluru-coorg", False),
        ("coorg", "bengaluru"): ("bengaluru-coorg", True),
        ("chennai", "pondicherry"): ("chennai-pondicherry", False),
        ("pondicherry", "chennai"): ("chennai-pondicherry", True),
    }
    if (c_origin, c_dest) in mapping:
        key, is_reversed = mapping[(c_origin, c_dest)]
        return key, corridors[key], True, is_reversed

    # Partial match against destination or origin aliases
    for key, data in corridors.items():
        aliases = [a.lower() for a in data.get("aliases", [])]
        if c_dest in aliases or c_origin in aliases:
            return key, data, False, False

    # Safe default corridor when offline/demo cannot match an unsupported city pair
    return "bengaluru-coorg", corridors["bengaluru-coorg"], False, False


def _reverse_geojson(geojson: dict[str, Any]) -> dict[str, Any]:
    copied = json.loads(json.dumps(geojson))
    for feat in copied.get("features", []):
        geom = feat.get("geometry", {})
        if geom.get("type") == "LineString" and isinstance(geom.get("coordinates"), list):
            geom["coordinates"] = list(reversed(geom["coordinates"]))
    return copied


def list_demo_corridors() -> list[dict[str, Any]]:
    """Return summary metadata for all available Demo Mode corridors."""
    demo = _load_demo_data()
    return [
        {
            "id": key,
            "title": c["title"],
            "origin": c["origin"],
            "destination": c["destination"],
            "distance_km": c["distance_km"],
            "drive_duration_hours": c["drive_duration_hours"],
            "recommended_days": c["recommended_days"],
            "highway": c["highway"],
        }
        for key, c in demo["corridors"].items()
    ]


def search_places(
    query: str,
    corridor_key: Optional[str] = None,
    category: Optional[str] = None,
) -> dict[str, Any]:
    """Search stops and restaurants along a corridor (or via Google Places API if configured)."""
    if not settings.is_demo_mode:
        try:
            with httpx.Client(timeout=8.0) as client:
                resp = client.get(
                    "https://maps.googleapis.com/maps/api/place/textsearch/json",
                    params={"query": query, "key": settings.GOOGLE_MAPS_API_KEY},
                )
                resp.raise_for_status()
                raw = resp.json()
                if raw.get("status") == "OK":
                    results = [
                        {
                            "id": f"gm-{idx}",
                            "name": item.get("name"),
                            "category": category or "attraction",
                            "lat": item["geometry"]["location"]["lat"],
                            "lng": item["geometry"]["location"]["lng"],
                            "duration_mins": 60,
                            "estimated_cost_inr": 300,
                            "best_time": "Flexible",
                            "description": item.get("formatted_address", ""),
                        }
                        for idx, item in enumerate(raw.get("results", [])[:8], start=1)
                    ]
                    return {"is_demo_mode": False, "source": "google_maps_api", "places": results}
        except Exception:
            # Fail safely back to verified Demo Mode data
            pass

    demo = _load_demo_data()
    corridors = demo["corridors"]
    pool: list[dict[str, Any]] = []

    target_keys = [corridor_key] if corridor_key and corridor_key in corridors else list(corridors.keys())
    for key in target_keys:
        c = corridors[key]
        for s in c.get("stops", []):
            pool.append({**s, "corridor": key, "kind": "stop"})
        for r in c.get("restaurants", []):
            pool.append({**r, "corridor": key, "kind": "restaurant"})

    q = query.strip().lower()
    cat = category.strip().lower() if category else None

    filtered: list[dict[str, Any]] = []
    for item in pool:
        if cat and item.get("category", "").lower() != cat and item.get("kind") != cat:
            continue
        haystack = f"{item['name']} {item.get('description', '')} {item.get('category', '')} {item.get('cuisine', '')}".lower()
        if not q or any(tok in haystack for tok in q.split()):
            filtered.append(item)

    if not filtered:
        filtered = pool[:6]

    return {
        "is_demo_mode": True,
        "source": "demo_data.json",
        "places": filtered[:10],
    }


def get_route(origin: str, destination: str) -> dict[str, Any]:
    """Retrieve route distance, duration, highway summary, and GeoJSON LineString."""
    if not settings.is_demo_mode:
        try:
            with httpx.Client(timeout=8.0) as client:
                resp = client.get(
                    "https://maps.googleapis.com/maps/api/directions/json",
                    params={
                        "origin": origin,
                        "destination": destination,
                        "key": settings.GOOGLE_MAPS_API_KEY,
                    },
                )
                resp.raise_for_status()
                raw = resp.json()
                if raw.get("status") == "OK" and raw.get("routes"):
                    leg = raw["routes"][0]["legs"][0]
                    coords = [
                        [step["start_location"]["lng"], step["start_location"]["lat"]]
                        for step in leg.get("steps", [])
                    ]
                    end = leg["end_location"]
                    coords.append([end["lng"], end["lat"]])
                    return {
                        "is_demo_mode": False,
                        "source": "google_maps_api",
                        "origin": origin,
                        "destination": destination,
                        "distance_km": round(leg["distance"]["value"] / 1000.0, 1),
                        "drive_duration_hours": round(leg["duration"]["value"] / 3600.0, 1),
                        "highway": raw["routes"][0].get("summary", "Google Maps Route"),
                        "base_fuel_cost_inr": round((leg["distance"]["value"] / 1000.0) * 7.8),
                        "route_geojson": {
                            "type": "FeatureCollection",
                            "features": [
                                {
                                    "type": "Feature",
                                    "properties": {"name": f"{origin} – {destination}", "is_demo_mode": False},
                                    "geometry": {"type": "LineString", "coordinates": coords},
                                }
                            ],
                        },
                        "is_exact_match": True,
                    }
        except Exception:
            pass

    key, corridor, is_exact, is_reversed = resolve_corridor(origin, destination)
    geojson = _reverse_geojson(corridor["route_geojson"]) if is_reversed else corridor["route_geojson"]
    return {
        "is_demo_mode": True,
        "source": "demo_data.json",
        "corridor_key": key,
        "origin": corridor["destination"] if is_reversed else corridor["origin"],
        "destination": corridor["origin"] if is_reversed else corridor["destination"],
        "requested_origin": origin,
        "requested_destination": destination,
        "distance_km": corridor["distance_km"],
        "drive_duration_hours": corridor["drive_duration_hours"],
        "highway": corridor["highway"],
        "base_fuel_cost_inr": corridor["base_fuel_cost_inr"],
        "route_geojson": geojson,
        "is_exact_match": is_exact,
        "is_reversed": is_reversed,
    }


def estimate_trip_stops(
    origin: str,
    destination: str,
    duration_days: int = 2,
    interests: Optional[list[str]] = None,
    budget_tier: str = "moderate",
) -> dict[str, Any]:
    """Select grounded stops, restaurants, and stay tier estimates for a corridor."""
    route = get_route(origin, destination)
    key = route.get("corridor_key") or resolve_corridor(origin, destination)[0]
    demo = _load_demo_data()
    corridor = demo["corridors"][key]

    stops = list(corridor["stops"])
    if route.get("is_reversed"):
        stops.reverse()

    # Score stops by user interests while keeping route variety
    interest_set = {i.strip().lower() for i in (interests or []) if i.strip()}
    if interest_set:
        def _score(s: dict[str, Any]) -> int:
            cat = s.get("category", "").lower()
            desc = s.get("description", "").lower()
            hits = sum(1 for kw in interest_set if kw in cat or kw in desc)
            return hits

        stops = sorted(stops, key=_score, reverse=True)

    restaurants = list(corridor["restaurants"])
    if route.get("is_reversed"):
        restaurants.reverse()

    stays = corridor.get("stays", [])
    chosen_stay = next(
        (st for st in stays if st["tier"] == budget_tier),
        stays[min(1, len(stays) - 1)] if stays else {"tier": budget_tier, "name": "Local Comfort Stay", "cost_per_night_inr": 3000},
    )

    nights = max(0, duration_days - 1)
    stay_total = chosen_stay["cost_per_night_inr"] * nights
    target_stops = min(len(stops), max(3, int(math.ceil(duration_days * 2.5))))

    return {
        "is_demo_mode": route["is_demo_mode"],
        "corridor_key": key,
        "corridor_title": corridor["title"],
        "route": route,
        "selected_stops": stops[:target_stops],
        "alternate_stops": stops[target_stops:],
        "restaurants": restaurants,
        "recommended_stay": chosen_stay,
        "estimated_stay_total_inr": stay_total,
        "all_stops_pool": corridor["stops"],
        "all_restaurants_pool": corridor["restaurants"],
    }
