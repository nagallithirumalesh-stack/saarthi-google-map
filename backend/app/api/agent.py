"""AI Agent router exposing /api/agent/plan, /api/agent/refine, corridors, and all cities."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agent.dynamic_planner import load_cities_catalog, suggest_places
from app.agent.maps_mcp_tool import list_demo_corridors
from app.agent.travel_agent import plan_trip, refine_trip
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.preference import TravelPreference
from app.models.user import User
from app.schemas.agent import AgentTripResponse, PlanRequest, RefineRequest

router = APIRouter(prefix="/api/agent", tags=["AI Travel Agent"])

# Expanded real-world Indian road-trip corridors served dynamically alongside core corridors
EXTRA_CORRIDORS: list[dict] = [
    {
        "id": "hyderabad-goa",
        "title": "Hyderabad to Goa Beaches & Western Ghats Drive",
        "origin": "Hyderabad",
        "destination": "Goa",
        "distance_km": 630,
        "drive_duration_hours": 11.5,
        "recommended_days": 3,
        "highway": "NH 65 & NH 52",
        "region": "West",
    },
    {
        "id": "kochi-munnar",
        "title": "Kochi to Munnar Tea Hills & Mist Trail",
        "origin": "Kochi",
        "destination": "Munnar",
        "distance_km": 127,
        "drive_duration_hours": 4.0,
        "recommended_days": 3,
        "highway": "NH 85 (via Cheeyappara & Valara Falls)",
        "region": "South",
    },
    {
        "id": "bengaluru-mysuru",
        "title": "Bengaluru to Mysuru Royal Heritage Expressway",
        "origin": "Bengaluru",
        "destination": "Mysuru",
        "distance_km": 145,
        "drive_duration_hours": 2.8,
        "recommended_days": 2,
        "highway": "Bengaluru–Mysuru Expressway (NH 275)",
        "region": "South",
    },
    {
        "id": "visakhapatnam-araku",
        "title": "Visakhapatnam to Araku Valley Coffee & Caves",
        "origin": "Visakhapatnam",
        "destination": "Araku Valley",
        "distance_km": 114,
        "drive_duration_hours": 3.5,
        "recommended_days": 2,
        "highway": "SH 39 (via Borra Caves & Ananthagiri)",
        "region": "South",
    },
    {
        "id": "bengaluru-ooty",
        "title": "Bengaluru to Ooty Nilgiris Bandipur Drive",
        "origin": "Bengaluru",
        "destination": "Ooty",
        "distance_km": 272,
        "drive_duration_hours": 6.5,
        "recommended_days": 3,
        "highway": "NH 275 & NH 766 (via Bandipur)",
        "region": "South",
    },
    {
        "id": "mumbai-lonavala",
        "title": "Mumbai to Lonavala Monsoon Ghats Escape",
        "origin": "Mumbai",
        "destination": "Lonavala",
        "distance_km": 83,
        "drive_duration_hours": 2.2,
        "recommended_days": 2,
        "highway": "Mumbai–Pune Expressway",
        "region": "West",
    },
    {
        "id": "delhi-jaipur",
        "title": "Delhi to Jaipur Royal Pink City Run",
        "origin": "New Delhi",
        "destination": "Jaipur",
        "distance_km": 280,
        "drive_duration_hours": 5.0,
        "recommended_days": 3,
        "highway": "NE 4 (Delhi–Mumbai Expressway)",
        "region": "North",
    },
    {
        "id": "delhi-agra",
        "title": "Delhi to Agra Taj Express Heritage Trip",
        "origin": "New Delhi",
        "destination": "Agra",
        "distance_km": 233,
        "drive_duration_hours": 3.8,
        "recommended_days": 2,
        "highway": "Yamuna Expressway",
        "region": "North",
    },
    {
        "id": "kolkata-darjeeling",
        "title": "Kolkata to Darjeeling Himalayan Tea Journey",
        "origin": "Kolkata",
        "destination": "Darjeeling",
        "distance_km": 615,
        "drive_duration_hours": 12.5,
        "recommended_days": 4,
        "highway": "NH 12 & NH 27 (via Siliguri)",
        "region": "East",
    },
    {
        "id": "hyderabad-srisailam",
        "title": "Hyderabad to Srisailam Nallamala Forest & Temple",
        "origin": "Hyderabad",
        "destination": "Srisailam",
        "distance_km": 213,
        "drive_duration_hours": 5.0,
        "recommended_days": 2,
        "highway": "NH 765 (via Nallamala Tiger Reserve)",
        "region": "South",
    },
    {
        "id": "bengaluru-hampi",
        "title": "Bengaluru to Hampi UNESCO Heritage Ruins",
        "origin": "Bengaluru",
        "destination": "Hampi",
        "distance_km": 340,
        "drive_duration_hours": 6.5,
        "recommended_days": 3,
        "highway": "NH 48 & NH 50 (via Chitradurga)",
        "region": "South",
    },
    {
        "id": "madurai-rameshwaram",
        "title": "Madurai to Rameshwaram Pamban Ocean Drive",
        "origin": "Madurai",
        "destination": "Rameshwaram",
        "distance_km": 173,
        "drive_duration_hours": 3.5,
        "recommended_days": 2,
        "highway": "NH 87 (via Pamban Bridge)",
        "region": "South",
    },
    {
        "id": "kochi-alleppey",
        "title": "Kochi to Alleppey Backwaters & Houseboats",
        "origin": "Kochi",
        "destination": "Alleppey",
        "distance_km": 53,
        "drive_duration_hours": 1.5,
        "recommended_days": 2,
        "highway": "NH 66 (Coastal Kerala)",
        "region": "South",
    },
    {
        "id": "pune-mahabaleshwar",
        "title": "Pune to Mahabaleshwar Sahyadri Hilltop Drive",
        "origin": "Pune",
        "destination": "Mahabaleshwar",
        "distance_km": 120,
        "drive_duration_hours": 3.5,
        "recommended_days": 2,
        "highway": "NH 48 (via Wai & Panchgani)",
        "region": "West",
    },
    {
        "id": "ahmedabad-udaipur",
        "title": "Ahmedabad to Udaipur City of Lakes",
        "origin": "Ahmedabad",
        "destination": "Udaipur",
        "distance_km": 260,
        "drive_duration_hours": 4.8,
        "recommended_days": 3,
        "highway": "NH 48 (via Himatnagar)",
        "region": "West",
    },
    {
        "id": "indore-ujjain",
        "title": "Indore to Ujjain Mahakaleshwar Corridor",
        "origin": "Indore",
        "destination": "Ujjain",
        "distance_km": 55,
        "drive_duration_hours": 1.4,
        "recommended_days": 1,
        "highway": "SH 27 (Ujjain Highway)",
        "region": "West",
    },
    {
        "id": "chandigarh-shimla",
        "title": "Chandigarh to Shimla Himalayan Pine Climb",
        "origin": "Chandigarh",
        "destination": "Shimla",
        "distance_km": 112,
        "drive_duration_hours": 3.2,
        "recommended_days": 3,
        "highway": "NH 5 (Himalayan Expressway)",
        "region": "North",
    },
    {
        "id": "delhi-rishikesh",
        "title": "Delhi to Rishikesh Ganga & Adventure Escape",
        "origin": "New Delhi",
        "destination": "Rishikesh",
        "distance_km": 240,
        "drive_duration_hours": 5.0,
        "recommended_days": 3,
        "highway": "NH 334 (via Haridwar)",
        "region": "North",
    },
    {
        "id": "manali-leh",
        "title": "Manali to Leh Ladakh High-Altitude Highway",
        "origin": "Manali",
        "destination": "Leh Ladakh",
        "distance_km": 428,
        "drive_duration_hours": 14.0,
        "recommended_days": 5,
        "highway": "NH 3 (Atal Tunnel & Baralacha La)",
        "region": "North",
    },
    {
        "id": "guwahati-shillong",
        "title": "Guwahati to Shillong Abode of Clouds",
        "origin": "Guwahati",
        "destination": "Shillong",
        "distance_km": 99,
        "drive_duration_hours": 3.0,
        "recommended_days": 3,
        "highway": "NH 6 (via Umiam Lake)",
        "region": "East",
    },
    {
        "id": "bhubaneswar-puri",
        "title": "Bhubaneswar to Puri & Konark Golden Circuit",
        "origin": "Bhubaneswar",
        "destination": "Puri",
        "distance_km": 95,
        "drive_duration_hours": 2.5,
        "recommended_days": 2,
        "highway": "NH 316 & Marine Drive",
        "region": "East",
    },
]


@router.get("/corridors")
def get_corridors(region: Optional[str] = Query(default=None, max_length=30)) -> dict:
    """Return 12 iconic Indian road-trip corridors filterable by region."""
    base = [{**c, "region": "South"} for c in list_demo_corridors()]
    all_corridors = base + EXTRA_CORRIDORS
    if region and region.strip().lower() != "all":
        reg = region.strip().lower()
        all_corridors = [c for c in all_corridors if str(c.get("region", "")).lower() == reg]
    return {
        "total": len(all_corridors),
        "regions": ["All", "South", "West", "North", "East"],
        "corridors": all_corridors,
    }


@router.get("/cities")
def get_cities(
    region: Optional[str] = Query(default=None, max_length=40),
    q: Optional[str] = Query(default=None, max_length=80),
) -> dict:
    """Return curated 130+ Indian & global cities/places filterable by region or keyword."""
    cities = load_cities_catalog()
    if region and region.strip().lower() != "all":
        reg = region.strip().lower()
        cities = [c for c in cities if c.get("region", "").lower() == reg]
    if q and q.strip():
        needle = q.strip().lower()
        cities = [
            c
            for c in cities
            if needle in f"{c['name']} {c['state']} {c['country']} {c['category']}".lower()
        ]
    regions = ["All", "South", "West", "North", "East & NE", "International"]
    return {"total": len(cities), "regions": regions, "cities": cities}


@router.get("/places/suggest")
def place_suggestions(q: str = Query(default="", max_length=100)) -> dict:
    """Dynamic autocomplete combining built-in 130+ cities and live OpenStreetMap Nominatim."""
    return {"query": q, "places": suggest_places(q, limit=12)}


@router.post("/plan", response_model=AgentTripResponse)
def create_plan(
    payload: PlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgentTripResponse:
    pref = db.scalar(select(TravelPreference).where(TravelPreference.user_id == current_user.id))
    user_prefs = (
        {
            "budget_tier": pref.budget_tier,
            "interests": pref.interests,
            "travel_style": pref.travel_style,
            "preferred_currency": pref.preferred_currency,
        }
        if pref is not None
        else None
    )

    overrides = {
        "origin": payload.origin,
        "destination": payload.destination,
        "duration_days": payload.duration_days,
        "budget_inr": payload.budget_inr,
        "interests": payload.interests,
        "travelers": payload.travelers,
        "travel_mode": payload.travel_mode,
        "trip_type": payload.trip_type,
        "mood": payload.mood,
    }
    result = plan_trip(prompt=payload.prompt, overrides=overrides, user_preferences=user_prefs)
    return AgentTripResponse(**result)


@router.post("/refine", response_model=AgentTripResponse)
def refine_plan(
    payload: RefineRequest,
    _current_user: User = Depends(get_current_user),
) -> AgentTripResponse:
    result = refine_trip(
        instruction=payload.instruction,
        current_itinerary=payload.current_itinerary,
        route_geojson=payload.route_geojson,
        conversation_history=payload.conversation_history,
    )
    return AgentTripResponse(**result)
