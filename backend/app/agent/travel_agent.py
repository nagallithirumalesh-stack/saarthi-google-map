"""Google ADK Travel Agent backed by Gemini Free Tier + Maps MCP Tool Layer.

Works seamlessly in three modes:
1. Full Mode: Google ADK / google-genai + Google Maps API.
2. Hybrid Free Mode: Google ADK / google-genai + Demo Mode (demo_data.json).
3. Offline Demo Mode: Deterministic intent & refinement engine + Demo Mode (zero API keys needed).
"""

from __future__ import annotations

import copy
import json
import math
import re
from typing import Any, Optional

import httpx

from app.agent.dynamic_planner import build_dynamic_trip_bundle
from app.agent.maps_mcp_tool import (
    CORRIDOR_CITY_ALIASES,
    estimate_trip_stops,
    get_route,
    resolve_corridor,
    search_places,
)
from app.core.config import settings

# Optional Google ADK integration (gracefully degrades if google-adk isn't installed)
try:
    from google.adk.agents import Agent as AdkAgent  # type: ignore

    ADK_AVAILABLE = True
except Exception:
    AdkAgent = None
    ADK_AVAILABLE = False

try:
    from google import genai  # type: ignore
    from google.genai import types as genai_types  # type: ignore

    GENAI_AVAILABLE = True
except Exception:
    genai = None
    genai_types = None
    GENAI_AVAILABLE = False


def build_adk_agent() -> Optional[Any]:
    """Instantiate the Google ADK Agent wired with the Maps MCP tools."""
    if not ADK_AVAILABLE or not settings.has_gemini_key:
        return None
    try:
        return AdkAgent(
            name="google_maps_travel_agent",
            model=settings.GEMINI_MODEL,
            description=(
                "An intelligent road-trip planner that extracts intent from natural language, "
                "calls Maps MCP tools, and generates grounded day-by-day Indian itineraries."
            ),
            instruction=(
                "You are a helpful Indian road-trip planning assistant. "
                "Always ground stops, restaurants, coordinates, and distances in the provided tools "
                "(search_places, get_route, estimate_trip_stops). "
                "When refining an itinerary, preserve unchanged stops and modify only what the user asked."
            ),
            tools=[search_places, get_route, estimate_trip_stops],
        )
    except Exception:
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


def _extract_intent_heuristic(
    prompt: str,
    overrides: dict[str, Any],
    user_preferences: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Deterministic intent parser so planning always works even without GEMINI_API_KEY."""
    lowered = prompt.lower()

    origin = overrides.get("origin")
    destination = overrides.get("destination")

    if not origin or not destination:
        # Look for "from X to Y" or "X to Y" supporting multi-word city names (e.g. "New Delhi to Mount Abu")
        match = re.search(
            r"(?:from\s+)?([a-zA-Z][a-zA-Z\s]{1,28}?)\s+to\s+([a-zA-Z][a-zA-Z\s]{1,28}?)(?=\s+(?:for|with|under|in|over|via|road|drive|trip|on|and|budget|₹|rs\b|\d)|[,.!?]|$)",
            prompt,
            flags=re.IGNORECASE,
        )
        if match:
            cand_o = re.sub(r"^(?:plan|a|an|my|the|\d+[\s-]*day)\s+", "", match.group(1).strip(), flags=re.IGNORECASE).strip()
            cand_d = match.group(2).strip()
            if not origin and len(cand_o) >= 2:
                origin = cand_o.title()
            if not destination and len(cand_d) >= 2:
                destination = cand_d.title()

    # Check known city aliases mentioned in prompt
    found_cities: list[str] = []
    for alias, canonical in CORRIDOR_CITY_ALIASES.items():
        if re.search(rf"\b{re.escape(alias)}\b", lowered) and canonical not in found_cities:
            found_cities.append(canonical)

    if len(found_cities) >= 2:
        origin = origin or found_cities[0].title()
        destination = destination or found_cities[1].title()
    elif len(found_cities) == 1:
        if not destination:
            destination = found_cities[0].title()
        if not origin:
            origin = "Bengaluru" if destination.lower() != "bengaluru" else "Tirupati"

    origin = origin or "Bengaluru"
    destination = destination or "Coorg"

    duration_days = overrides.get("duration_days")
    if not duration_days:
        dur_match = re.search(r"(\d+)\s*(?:-\s*)?(?:day|days|d\b)", lowered)
        if dur_match:
            duration_days = max(1, min(14, int(dur_match.group(1))))
        elif "weekend" in lowered:
            duration_days = 2
        elif "long weekend" in lowered:
            duration_days = 3
        else:
            duration_days = 2

    budget_inr = overrides.get("budget_inr")
    if not budget_inr:
        bud_match = re.search(r"(?:₹|rs\.?|inr|budget(?:\s+of)?)\s*([0-9][0-9,]*)\s*(k)?", lowered)
        if bud_match:
            amount = float(bud_match.group(1).replace(",", ""))
            if bud_match.group(2) == "k":
                amount *= 1000
            if amount >= 500:
                budget_inr = amount

    known_interests = ["scenic", "nature", "heritage", "culture", "food", "adventure", "coffee", "beach", "temple", "waterfall", "sunset"]
    interests: list[str] = list(overrides.get("interests") or [])
    if not interests:
        interests = [kw for kw in known_interests if kw in lowered]
    if not interests and user_preferences:
        interests = list(user_preferences.get("interests") or ["scenic", "food"])
    if not interests:
        interests = ["scenic", "food", "culture"]

    budget_tier = (user_preferences or {}).get("budget_tier", "moderate")
    if "luxury" in lowered:
        budget_tier = "luxury"
    elif "budget" in lowered or "cheap" in lowered or "backpack" in lowered:
        budget_tier = "budget"
    elif "comfort" in lowered:
        budget_tier = "comfort"

    return {
        "origin": origin,
        "destination": destination,
        "duration_days": int(duration_days),
        "budget_inr": float(budget_inr) if budget_inr else None,
        "budget_tier": budget_tier,
        "interests": interests,
        "travel_style": (user_preferences or {}).get("travel_style", "balanced"),
    }


def _extract_intent_with_gemini(prompt: str, fallback_intent: dict[str, Any]) -> tuple[dict[str, Any], bool]:
    """Use google-genai Gemini Free Tier to refine structured intent extraction."""
    if not GENAI_AVAILABLE or not settings.has_gemini_key:
        return fallback_intent, False

    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        system_prompt = (
            "Extract structured road-trip intent from the user prompt and return ONLY valid JSON with keys: "
            "origin (string), destination (string), duration_days (int 1-14), budget_inr (number or null), "
            "budget_tier ('budget'|'moderate'|'comfort'|'luxury'), interests (array of short strings), "
            "travel_style ('relaxed'|'balanced'|'fast-paced'|'adventure'|'family'|'cultural')."
        )
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=f"{system_prompt}\n\nUser prompt: {prompt}",
            config=genai_types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.1,
            ) if genai_types else None,
        )
        parsed = _parse_json_object(response.text or "")
        if not parsed:
            return fallback_intent, False

        merged = dict(fallback_intent)
        for key in ("origin", "destination", "duration_days", "budget_inr", "budget_tier", "interests", "travel_style"):
            val = parsed.get(key)
            if val is not None and val != "":
                merged[key] = val
        merged["duration_days"] = max(1, min(14, int(merged["duration_days"])))
        return merged, True
    except Exception:
        return fallback_intent, False


def _extract_intent_with_nvidia(prompt: str, fallback_intent: dict[str, Any]) -> tuple[dict[str, Any], bool]:
    """Use NVIDIA Build (OpenAI-compatible REST API) to extract structured trip intent."""
    if not settings.has_nvidia_key:
        return fallback_intent, False

    system_prompt = (
        "Extract structured road-trip intent from the user prompt and return ONLY valid JSON with keys: "
        "origin (string), destination (string), duration_days (int 1-14), budget_inr (number or null), "
        "budget_tier ('budget'|'moderate'|'comfort'|'luxury'), interests (array of short strings), "
        "travel_style ('relaxed'|'balanced'|'fast-paced'|'adventure'|'family'|'cultural')."
    )
    endpoint = f"{settings.NVIDIA_BASE_URL.rstrip('/')}/chat/completions"
    try:
        with httpx.Client(timeout=12.0) as client:
            resp = client.post(
                endpoint,
                headers={
                    "Authorization": f"Bearer {settings.NVIDIA_API_KEY.strip()}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.NVIDIA_MODEL,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.1,
                    "max_tokens": 600,
                    "chat_template_kwargs": {"enable_thinking": False},
                },
            )
            resp.raise_for_status()
            data = resp.json()
        msg = data["choices"][0]["message"]
        content = msg.get("content") or msg.get("reasoning_content")
        parsed = _parse_json_object(content or "")
        if not parsed:
            return fallback_intent, False

        merged = dict(fallback_intent)
        for key in ("origin", "destination", "duration_days", "budget_inr", "budget_tier", "interests", "travel_style"):
            val = parsed.get(key)
            if val is not None and val != "":
                merged[key] = val
        merged["duration_days"] = max(1, min(14, int(merged["duration_days"])))
        return merged, True
    except Exception:
        return fallback_intent, False


def _refine_note_with_nvidia(instruction: str, days_count: int) -> Optional[str]:
    """Generate a concise 1-sentence refinement tip via NVIDIA Build API."""
    if not settings.has_nvidia_key:
        return None
    endpoint = f"{settings.NVIDIA_BASE_URL.rstrip('/')}/chat/completions"
    try:
        with httpx.Client(timeout=10.0) as client:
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
                            "role": "user",
                            "content": (
                                "Provide a concise 1-sentence road-trip refinement tip while preserving existing stops. "
                                f"Request: {instruction}\nItinerary days: {days_count}"
                            ),
                        }
                    ],
                    "temperature": 0.3,
                    "max_tokens": 180,
                    "chat_template_kwargs": {"enable_thinking": False},
                },
            )
            resp.raise_for_status()
            data = resp.json()
        text = str(data["choices"][0]["message"]["content"]).strip()
        return text or None
    except Exception:
        return None


def _recalculate_budget(itinerary: dict[str, Any]) -> float:
    cost_bd = itinerary.setdefault("cost_breakdown", {})
    transport = float(cost_bd.get("transport_inr", cost_bd.get("fuel_inr", 0)))
    stay = float(cost_bd.get("stay_inr", 0))
    travelers = max(1, int(itinerary.get("travelers", cost_bd.get("travelers", 1))))
    per_person_activities = 0.0
    for day in itinerary.get("days", []):
        for item in day.get("stops", []):
            per_person_activities += float(item.get("estimated_cost_inr", 0))
    activities_total = round(per_person_activities * travelers, 0)
    subtotal = transport + stay + activities_total
    misc_buffer = round(subtotal * 0.08, 0) if cost_bd.get("misc_buffer_inr") is not None else 0.0
    total = round(subtotal + misc_buffer, 0)
    cost_bd["fuel_inr"] = round(transport, 0)
    cost_bd["transport_inr"] = round(transport, 0)
    cost_bd["activities_and_food_inr"] = activities_total
    if "misc_buffer_inr" in cost_bd:
        cost_bd["misc_buffer_inr"] = misc_buffer
    cost_bd["total_inr"] = total
    cost_bd["per_person_inr"] = round(total / travelers, 0)
    return total


MOOD_INTEREST_MAP: dict[str, list[str]] = {
    "relaxed": ["scenic", "nature", "coffee", "sunset"],
    "adventure": ["adventure", "trek", "waterfall", "nature"],
    "romantic": ["sunset", "scenic", "beach", "cafe"],
    "spiritual": ["temple", "pilgrimage", "culture", "heritage"],
    "family": ["heritage", "nature", "culture", "food"],
    "foodie": ["food", "cafe", "culture"],
}


def _estimate_transport_cost(
    distance_km: float,
    travelers: int,
    travel_mode: str,
    trip_type: str = "one_way",
) -> tuple[float, str]:
    """Predict realistic transport cost in INR based on mode, party size, and single/round trip."""
    multiplier = 2 if (trip_type or "one_way").lower() == "round_trip" else 1
    dist = max(10.0, float(distance_km)) * multiplier
    suffix = " (Round Trip)" if multiplier == 2 else ""
    mode = (travel_mode or "car").lower()
    if mode == "bike":
        vehicles = max(1, math.ceil(travelers / 2))
        cost = round(dist * 3.4 * vehicles)
        label = f"{vehicles} Bike{'s' if vehicles > 1 else ''} · Fuel{suffix}"
    elif mode == "train":
        cost = round(dist * 1.45 * travelers)
        label = f"{travelers} Train Ticket{'s' if travelers > 1 else ''}{suffix}"
    elif mode == "bus":
        cost = round(dist * 2.15 * travelers)
        label = f"{travelers} AC Bus Seat{'s' if travelers > 1 else ''}{suffix}"
    elif mode == "flight":
        cost = round((1850 * multiplier + dist * 4.8) * travelers)
        label = f"{travelers} Flight Ticket{'s' if travelers > 1 else ''}{suffix}"
    else:
        vehicles = max(1, math.ceil(travelers / 4))
        cost = round((dist * 7.8 + dist * 1.2) * vehicles)
        label = f"{vehicles} Car{'s' if vehicles > 1 else ''} · Fuel & Tolls{suffix}"
    return float(cost), label


def _assemble_grounded_itinerary(
    intent: dict[str, Any],
    bundle: dict[str, Any],
) -> tuple[dict[str, Any], float]:
    """Assemble a clean, numbered day-by-day itinerary strictly grounded in MCP tool outputs."""
    duration = int(intent["duration_days"])
    travelers = max(1, min(20, int(intent.get("travelers") or 2)))
    travel_mode = str(intent.get("travel_mode") or "car").lower()
    trip_type = str(intent.get("trip_type") or "one_way").lower()
    mood = str(intent.get("mood") or "").strip().lower()
    stops = bundle["selected_stops"]
    restaurants = bundle["restaurants"]
    route = bundle["route"]
    stay = bundle["recommended_stay"]

    # Distribute stops evenly across days
    days_stops: list[list[dict[str, Any]]] = [[] for _ in range(duration)]
    for idx, stop in enumerate(stops):
        day_idx = min(duration - 1, idx * duration // max(1, len(stops)))
        days_stops[day_idx].append(stop)

    days_payload: list[dict[str, Any]] = []
    global_order = 1
    meal_idx = 0

    for d_idx in range(duration):
        day_num = d_idx + 1
        day_items: list[dict[str, Any]] = []
        raw_stops = days_stops[d_idx]

        # Morning/drive stops
        for s_pos, stop in enumerate(raw_stops):
            day_items.append(
                {
                    "order": global_order,
                    "id": stop["id"],
                    "name": stop["name"],
                    "kind": "stop",
                    "category": stop.get("category", "attraction"),
                    "lat": stop["lat"],
                    "lng": stop["lng"],
                    "best_time": stop.get("best_time", "Morning" if s_pos == 0 else "Afternoon"),
                    "duration_mins": stop.get("duration_mins", 60),
                    "estimated_cost_inr": stop.get("estimated_cost_inr", 0),
                    "description": stop.get("description", ""),
                }
            )
            global_order += 1

            # Interleave a grounded meal stop (prefer unique restaurants; never wrap origin back to final day)
            if s_pos == 0 and restaurants and meal_idx < len(restaurants):
                rest = restaurants[meal_idx]
                meal_idx += 1
                day_items.append(
                    {
                        "order": global_order,
                        "id": rest["id"],
                        "name": rest["name"],
                        "kind": "restaurant",
                        "category": "food",
                        "cuisine": rest.get("cuisine", "Local"),
                        "lat": rest["lat"],
                        "lng": rest["lng"],
                        "best_time": rest.get("best_time", "Lunch"),
                        "duration_mins": 60,
                        "estimated_cost_inr": rest.get("estimated_cost_inr", 450),
                        "description": rest.get("description", ""),
                    }
                )
                global_order += 1

        # Add dinner/cafe stop only when a fresh unvisited restaurant remains
        if restaurants and meal_idx < len(restaurants) and (d_idx < duration - 1 or len(raw_stops) >= 2):
            dinner = restaurants[meal_idx]
            meal_idx += 1
            day_items.append(
                {
                    "order": global_order,
                    "id": dinner["id"],
                    "name": dinner["name"],
                    "kind": "restaurant",
                    "category": "food",
                    "cuisine": dinner.get("cuisine", "Local"),
                    "lat": dinner["lat"],
                    "lng": dinner["lng"],
                    "best_time": "Dinner" if d_idx < duration - 1 else "Evening Bite",
                    "duration_mins": 60,
                    "estimated_cost_inr": dinner.get("estimated_cost_inr", 550),
                    "description": dinner.get("description", ""),
                }
            )
            global_order += 1

        theme = (
            f"Drive & Highway Highlights ({route['origin']} → {route['destination']})"
            if day_num == 1
            else (
                f"Scenic Wrap-Up & Return Prep"
                if day_num == duration
                else f"Deep Dive into {route['destination']}"
            )
        )

        days_payload.append(
            {
                "day": day_num,
                "theme": theme,
                "stay": stay if day_num < duration else None,
                "stops": day_items,
            }
        )

    transport_cost, transport_label = _estimate_transport_cost(
        float(route.get("distance_km", 200)), travelers, travel_mode, trip_type
    )
    is_round_trip = trip_type == "round_trip"
    effective_distance_km = round(float(route.get("distance_km", 0)) * (2 if is_round_trip else 1), 1)
    effective_drive_hours = round(float(route.get("drive_duration_hours", 0)) * (2 if is_round_trip else 1), 1)
    nights = max(0, duration - 1)
    rooms = max(1, math.ceil(travelers / 2)) if nights > 0 else 0
    stay_cost = float(stay.get("cost_per_night_inr", 3000)) * nights * rooms

    # If user gave a target budget, evaluate fit & softly adjust stay if possible
    target_budget = intent.get("budget_inr")
    itinerary: dict[str, Any] = {
        "corridor_key": bundle["corridor_key"],
        "origin": route["origin"],
        "destination": route["destination"],
        "duration_days": duration,
        "travelers": travelers,
        "travel_mode": travel_mode,
        "trip_type": trip_type,
        "mood": mood or "balanced",
        "distance_km": effective_distance_km,
        "one_way_distance_km": route["distance_km"],
        "drive_duration_hours": effective_drive_hours,
        "highway": route["highway"],
        "recommended_stay": stay,
        "live_weather": bundle.get("live_weather"),
        "alternate_stops": bundle.get("alternate_stops", []),
        "cost_breakdown": {
            "fuel_inr": transport_cost,
            "transport_inr": transport_cost,
            "transport_label": transport_label,
            "stay_inr": stay_cost,
            "rooms": rooms,
            "nights": nights,
            "activities_and_food_inr": 0,
            "misc_buffer_inr": 0,
            "travelers": travelers,
            "travel_mode": travel_mode,
            "trip_type": trip_type,
            "total_inr": 0,
            "per_person_inr": 0,
            "budget_target_inr": float(target_budget) if target_budget else None,
            "budget_status": "none",
            "budget_delta_inr": 0,
        },
        "days": days_payload,
    }
    total = _recalculate_budget(itinerary)

    budget_note = None
    if target_budget:
        tgt = float(target_budget)
        if total > tgt and stay_cost > 0:
            savings_needed = total - tgt
            min_stay = 800.0 * max(1, nights) * max(1, rooms)
            new_stay = max(min_stay, stay_cost - savings_needed)
            itinerary["cost_breakdown"]["stay_inr"] = round(new_stay, 0)
            total = _recalculate_budget(itinerary)
            budget_note = (
                f"Adjusted stay tier toward your ₹{int(tgt):,} budget target "
                f"(predicted total ₹{int(total):,} · ₹{int(total / travelers):,}/person)."
            )
            itinerary["budget_note"] = budget_note
        delta = round(tgt - total, 0)
        itinerary["cost_breakdown"]["budget_delta_inr"] = delta
        if delta >= 0:
            itinerary["cost_breakdown"]["budget_status"] = "under"
        elif abs(delta) <= tgt * 0.12:
            itinerary["cost_breakdown"]["budget_status"] = "on_target"
        else:
            itinerary["cost_breakdown"]["budget_status"] = "over"

    return itinerary, total


def _build_route_geojson_with_stops(base_geojson: dict[str, Any], itinerary: dict[str, Any]) -> dict[str, Any]:
    """Combine the corridor LineString with numbered Point features for every scheduled stop."""
    features = list(copy.deepcopy(base_geojson).get("features", []))
    # Keep only LineString features from base before re-adding updated Points
    features = [f for f in features if f.get("geometry", {}).get("type") != "Point"]
    for day in itinerary.get("days", []):
        for item in day.get("stops", []):
            features.append(
                {
                    "type": "Feature",
                    "properties": {
                        "order": item.get("order"),
                        "day": day.get("day"),
                        "name": item.get("name"),
                        "kind": item.get("kind", "stop"),
                        "category": item.get("category", "attraction"),
                    },
                    "geometry": {
                        "type": "Point",
                        "coordinates": [item["lng"], item["lat"]],
                    },
                }
            )
    return {"type": "FeatureCollection", "features": features}


def plan_trip(
    prompt: str,
    overrides: Optional[dict[str, Any]] = None,
    user_preferences: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Generate a structured, grounded road-trip itinerary from natural language."""
    overrides = overrides or {}
    # Capture missing details BEFORE applying defaults so the agent can ask smart follow-ups
    raw_lower = prompt.lower()
    follow_up_questions: list[str] = []
    has_explicit_route = bool(overrides.get("origin") and overrides.get("destination"))
    has_duration_hint = bool(
        overrides.get("duration_days")
        or re.search(r"\d+\s*(?:-\s*)?(?:day|days|d\b)", raw_lower)
        or "weekend" in raw_lower
    )
    has_budget_hint = bool(
        overrides.get("budget_inr")
        or re.search(r"(?:₹|rs\.?|inr|budget)\s*[0-9]", raw_lower)
    )
    if not has_explicit_route and " to " not in raw_lower:
        follow_up_questions.append("Which city are you starting from and heading to?")
    if not has_duration_hint:
        follow_up_questions.append("How many days do you plan to travel?")
    if not has_budget_hint:
        follow_up_questions.append("What is your target total budget in INR?")

    heuristic_intent = _extract_intent_heuristic(prompt, overrides, user_preferences)
    used_gemini = False
    used_nvidia = False
    if has_explicit_route:
        # Skip redundant LLM intent-extraction call when user explicitly selected origin & destination (~2x faster!)
        intent = heuristic_intent
    else:
        intent, used_gemini = _extract_intent_with_gemini(prompt, heuristic_intent)
        if not used_gemini:
            intent, used_nvidia = _extract_intent_with_nvidia(prompt, heuristic_intent)

    # Apply explicit structured overrides on top of extracted intent
    for field in ("origin", "destination", "duration_days", "budget_inr", "interests", "travelers", "travel_mode", "trip_type", "mood"):
        if overrides.get(field) is not None:
            intent[field] = overrides[field]

    # Blend mood into interests for personalized stop selection
    mood_key = str(intent.get("mood") or "").strip().lower()
    if mood_key in MOOD_INTEREST_MAP:
        existing_i = list(intent.get("interests") or [])
        for kw in MOOD_INTEREST_MAP[mood_key]:
            if kw not in existing_i:
                existing_i.append(kw)
        intent["interests"] = existing_i

    # In production with live routing enabled, ALWAYS fetch real-time OSRM road route,
    # Open-Meteo weather, and live AI stops (even for popular corridors!).
    # Fall back cleanly to demo_data.json only in test/offline mode.
    _key, _corridor, is_exact_corridor, _is_rev = resolve_corridor(
        intent["origin"], intent["destination"]
    )
    bundle = None
    should_fetch_live = (
        settings.is_production and settings.USE_LIVE_ROUTING
    ) or (not is_exact_corridor and settings.is_demo_mode)

    if should_fetch_live:
        bundle = build_dynamic_trip_bundle(
            origin=intent["origin"],
            destination=intent["destination"],
            duration_days=int(intent["duration_days"]),
            interests=intent.get("interests") or ["scenic", "food"],
            budget_tier=intent.get("budget_tier", "moderate"),
        )

    if bundle is None:
        bundle = estimate_trip_stops(
            origin=intent["origin"],
            destination=intent["destination"],
            duration_days=int(intent["duration_days"]),
            interests=intent.get("interests"),
            budget_tier=intent.get("budget_tier", "moderate"),
        )

    itinerary, total = _assemble_grounded_itinerary(intent, bundle)
    route = bundle["route"]
    geojson = _build_route_geojson_with_stops(route["route_geojson"], itinerary)

    adk_ready = build_adk_agent() is not None
    if used_gemini and adk_ready:
        engine = "google-adk+gemini"
    elif used_gemini:
        engine = "google-genai+mcp"
    elif used_nvidia:
        engine = "nvidia-ai+mcp"
    elif bundle.get("is_dynamic_route") and bundle.get("used_ai_stops"):
        engine = "nvidia-ai+osm-osrm" if settings.has_nvidia_key else "ai+osm-osrm"
    elif bundle.get("is_dynamic_route"):
        engine = "osm-osrm-dynamic"
    else:
        engine = "demo-deterministic+mcp"

    notice = None
    if bundle.get("is_dynamic_route"):
        parts = ["Real-Time Data: OpenStreetMap + OSRM Road Route"]
        if bundle.get("live_weather", {}).get("destination"):
            parts.append("Open-Meteo Live Weather")
        if bundle.get("used_ai_stops"):
            parts.append(f"AI Stops ({settings.NVIDIA_MODEL if settings.has_nvidia_key else settings.GEMINI_MODEL})")
        notice = " · ".join(parts)
    elif route["is_demo_mode"]:
        if not route.get("is_exact_match", True):
            notice = (
                f"Demo Mode — Simulated Map Data: '{intent['origin']} to {intent['destination']}' "
                f"could not be geocoded offline, so a verified sample corridor "
                f"({route['origin']} to {route['destination']}) is shown. "
                "Add GOOGLE_MAPS_API_KEY in backend/.env for live routing."
            )
        else:
            notice = (
                "Demo Mode — Simulated Map Data: Using verified offline Indian road-trip corridor data "
                "(demo_data.json). Add GOOGLE_MAPS_API_KEY for live Google Maps routing."
            )

    travelers_count = int(intent.get("travelers") or 2)
    mode_label = str(intent.get("travel_mode") or "car").title()
    trip_label = "round-trip" if str(intent.get("trip_type") or "one_way") == "round_trip" else "one-way"
    mood_text = f"{mood_key.title()} " if mood_key else ""
    summary = (
        f"{int(intent['duration_days'])}-day {mood_text}{trip_label} {mode_label} plan from {route['origin']} to "
        f"{route['destination']} for {travelers_count} traveler{'s' if travelers_count > 1 else ''} "
        f"({itinerary['distance_km']} km total, ~{itinerary['drive_duration_hours']} hrs). "
        f"Predicted total: ₹{int(total):,} (₹{int(total / max(1, travelers_count)):,}/person)."
    )

    return {
        "title": f"{route['origin']} to {route['destination']} ({int(intent['duration_days'])} Days)",
        "origin": route["origin"],
        "destination": route["destination"],
        "duration_days": int(intent["duration_days"]),
        "budget_estimate": total,
        "currency": "INR",
        "is_demo_mode": route["is_demo_mode"],
        "planner_engine": engine,
        "distance_km": float(itinerary.get("distance_km", route["distance_km"])),
        "drive_duration_hours": float(itinerary.get("drive_duration_hours", route["drive_duration_hours"])),
        "highway": route["highway"],
        "summary": summary,
        "itinerary": itinerary,
        "route_geojson": geojson,
        "extracted_intent": intent,
        "follow_up_questions": follow_up_questions,
        "notice": notice,
    }


def _renumber_itinerary(itinerary: dict[str, Any]) -> None:
    order = 1
    for day in itinerary.get("days", []):
        for item in day.get("stops", []):
            item["order"] = order
            order += 1


def refine_trip(
    instruction: str,
    current_itinerary: dict[str, Any],
    route_geojson: Optional[dict[str, Any]] = None,
    conversation_history: Optional[list[dict[str, str]]] = None,
) -> dict[str, Any]:
    """Refine a specific day, meal, stop, or budget while preserving unchanged stops."""
    updated = copy.deepcopy(current_itinerary)
    lowered = instruction.lower()
    days = updated.get("days", [])
    corridor_key = updated.get("corridor_key")
    is_dynamic = isinstance(corridor_key, str) and corridor_key.startswith("dynamic-")

    changes_made: list[str] = []

    # Detect target day (e.g., "day 2")
    day_match = re.search(r"day\s*(\d+)", lowered)
    target_day_num = int(day_match.group(1)) if day_match else None
    target_day = next((d for d in days if d.get("day") == target_day_num), days[0] if days else None)

    # 1. Try swapping meal / restaurant on the target day (skip demo pool for dynamic worldwide routes)
    if (
        target_day
        and not is_dynamic
        and any(kw in lowered for kw in ("meal", "lunch", "dinner", "breakfast", "restaurant", "food", "cafe", "eat"))
    ):
        pool = search_places("", corridor_key=corridor_key, category="restaurant").get("places", [])
        existing_names = {s.get("name", "").lower() for d in days for s in d.get("stops", [])}
        replacement = next((p for p in pool if p["name"].lower() not in existing_names), pool[0] if pool else None)
        if replacement:
            for idx, item in enumerate(target_day.get("stops", [])):
                if item.get("kind") == "restaurant" or item.get("category") == "food":
                    old_name = item["name"]
                    target_day["stops"][idx] = {
                        "order": item.get("order", idx + 1),
                        "id": replacement["id"],
                        "name": replacement["name"],
                        "kind": "restaurant",
                        "category": "food",
                        "cuisine": replacement.get("cuisine", "Local"),
                        "lat": replacement["lat"],
                        "lng": replacement["lng"],
                        "best_time": item.get("best_time", "Lunch"),
                        "duration_mins": 60,
                        "estimated_cost_inr": replacement.get("estimated_cost_inr", 450),
                        "description": replacement.get("description", ""),
                    }
                    changes_made.append(
                        f"Swapped Day {target_day['day']} meal from '{old_name}' to '{replacement['name']}'."
                    )
                    break

    # 2. Try swapping or adding an attraction stop on the target day
    if (
        target_day
        and not is_dynamic
        and any(kw in lowered for kw in ("swap", "replace", "add", "sunset", "waterfall", "viewpoint", "trek", "temple", "heritage", "nature"))
    ):
        pool = search_places(instruction, corridor_key=corridor_key, category="stop").get("places", [])
        existing_names = {s.get("name", "").lower() for d in days for s in d.get("stops", [])}
        candidate = next((p for p in pool if p["name"].lower() not in existing_names), None)
        if not candidate:
            # Fall back to any unused stop in the corridor
            all_stops = search_places("", corridor_key=corridor_key, category="stop").get("places", [])
            candidate = next((p for p in all_stops if p["name"].lower() not in existing_names), None)

        if candidate and "add" in lowered:
            target_day.setdefault("stops", []).append(
                {
                    "order": 99,
                    "id": candidate["id"],
                    "name": candidate["name"],
                    "kind": "stop",
                    "category": candidate.get("category", "attraction"),
                    "lat": candidate["lat"],
                    "lng": candidate["lng"],
                    "best_time": candidate.get("best_time", "Afternoon"),
                    "duration_mins": candidate.get("duration_mins", 60),
                    "estimated_cost_inr": candidate.get("estimated_cost_inr", 150),
                    "description": candidate.get("description", ""),
                }
            )
            changes_made.append(f"Added '{candidate['name']}' to Day {target_day['day']}.")
        elif candidate and any(kw in lowered for kw in ("swap", "replace")) and not changes_made:
            for idx, item in enumerate(target_day.get("stops", [])):
                if item.get("kind") != "restaurant":
                    old_name = item["name"]
                    target_day["stops"][idx] = {
                        "order": item.get("order", idx + 1),
                        "id": candidate["id"],
                        "name": candidate["name"],
                        "kind": "stop",
                        "category": candidate.get("category", "attraction"),
                        "lat": candidate["lat"],
                        "lng": candidate["lng"],
                        "best_time": item.get("best_time", "Afternoon"),
                        "duration_mins": candidate.get("duration_mins", 60),
                        "estimated_cost_inr": candidate.get("estimated_cost_inr", 150),
                        "description": candidate.get("description", ""),
                    }
                    changes_made.append(
                        f"Replaced Day {target_day['day']} stop '{old_name}' with '{candidate['name']}'."
                    )
                    break

    # 3. Handle budget tightening / lowering
    if any(kw in lowered for kw in ("budget", "cheaper", "tighten", "lower cost", "save", "reduce")):
        target_match = re.search(r"([0-9][0-9,]*)\s*(k)?", lowered)
        cost_bd = updated.setdefault("cost_breakdown", {})
        old_stay = float(cost_bd.get("stay_inr", 0))
        if target_match:
            val = float(target_match.group(1).replace(",", ""))
            if target_match.group(2) == "k":
                val *= 1000
            if val >= 1000:
                current_total = _recalculate_budget(updated)
                if val < current_total:
                    cut = current_total - val
                    cost_bd["stay_inr"] = round(max(1000.0, old_stay - cut), 0)
                    changes_made.append(
                        f"Tightened stay budget toward ₹{int(val):,} while preserving all scheduled stops."
                    )
        elif old_stay > 1200:
            cost_bd["stay_inr"] = round(max(1200.0, old_stay * 0.75), 0)
            changes_made.append(
                "Switched accommodation estimate to a lower-cost tier (25% savings) while keeping your stops intact."
            )

    # 4. Handle pace adjustments
    if "relaxed" in lowered or "slower" in lowered or "less hectic" in lowered:
        if target_day and len(target_day.get("stops", [])) > 2:
            removed = target_day["stops"].pop()
            changes_made.append(
                f"Relaxed Day {target_day['day']} pace by removing '{removed['name']}'."
            )

    # 5. If Gemini or NVIDIA key is available and no deterministic edit matched, ask LLM for a concise tip
    used_gemini = False
    used_nvidia = False
    if not changes_made and GENAI_AVAILABLE and settings.has_gemini_key:
        try:
            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=(
                    "Provide a concise 1-sentence refinement note for this road-trip request while preserving stops. "
                    f"Request: {instruction}\nItinerary days: {len(days)}"
                ),
            )
            if resp.text:
                changes_made.append(resp.text.strip())
                used_gemini = True
        except Exception:
            pass
    if not changes_made and settings.has_nvidia_key:
        nv_note = _refine_note_with_nvidia(instruction, len(days))
        if nv_note:
            changes_made.append(nv_note)
            used_nvidia = True

    if not changes_made:
        changes_made.append(
            f"Noted refinement request ('{instruction}') and preserved existing stops. "
            "Try 'swap Day 2 lunch', 'add a sunset viewpoint on Day 1', or 'tighten budget to 8000'."
        )

    _renumber_itinerary(updated)
    total = _recalculate_budget(updated)

    origin = updated.get("origin", "Bengaluru")
    destination = updated.get("destination", "Coorg")
    base_geo = route_geojson or get_route(origin, destination)["route_geojson"]
    new_geojson = _build_route_geojson_with_stops(base_geo, updated)

    return {
        "title": f"{origin} to {destination} ({len(days)} Days)",
        "origin": origin,
        "destination": destination,
        "duration_days": int(updated.get("duration_days", len(days) or 1)),
        "budget_estimate": total,
        "currency": "INR",
        "is_demo_mode": settings.is_demo_mode,
        "planner_engine": (
            "google-genai+mcp"
            if used_gemini
            else ("nvidia-ai+mcp" if used_nvidia else "demo-deterministic+mcp")
        ),
        "distance_km": float(updated.get("distance_km", 0)),
        "drive_duration_hours": float(updated.get("drive_duration_hours", 0)),
        "highway": str(updated.get("highway", "Regional Highway")),
        "summary": " ".join(changes_made),
        "itinerary": updated,
        "route_geojson": new_geojson,
        "extracted_intent": {"instruction": instruction, "target_day": target_day_num},
        "notice": (
            "Demo Mode — Simulated Map Data: Unchanged stops were preserved and updated stops "
            "are grounded in demo_data.json."
            if settings.is_demo_mode
            else None
        ),
    }
