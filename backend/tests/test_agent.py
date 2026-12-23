"""Tests for /api/agent/plan and /api/agent/refine in deterministic offline Demo Mode."""

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient


@pytest.mark.parametrize(
    ("prompt", "expected_origin", "expected_destination"),
    [
        ("Plan a 2-day Tirupati to Bengaluru road trip with temples", "Tirupati", "Bengaluru"),
        ("3-day scenic Bengaluru to Coorg drive with waterfalls", "Bengaluru", "Coorg"),
        ("2-day Chennai to Pondicherry beach and cafe trip", "Chennai", "Pondicherry"),
    ],
)
def test_plan_corridors_demo_mode(
    client: TestClient,
    alice,
    prompt: str,
    expected_origin: str,
    expected_destination: str,
):
    headers, _ = alice
    resp = client.post("/api/agent/plan", json={"prompt": prompt}, headers=headers)
    assert resp.status_code == 200, resp.text
    data = resp.json()

    assert data["is_demo_mode"] is True
    assert data["origin"] == expected_origin
    assert data["destination"] == expected_destination
    assert data["budget_estimate"] > 0
    assert len(data["itinerary"]["days"]) >= 2
    assert data["route_geojson"]["type"] == "FeatureCollection"
    geom_types = {f["geometry"]["type"] for f in data["route_geojson"]["features"]}
    assert "LineString" in geom_types
    assert "Point" in geom_types


def test_plan_with_mocked_gemini_intent(client: TestClient, alice):
    headers, _ = alice
    mocked_intent = {
        "origin": "Chennai",
        "destination": "Pondicherry",
        "duration_days": 2,
        "budget_inr": 10000,
        "budget_tier": "budget",
        "interests": ["beach", "food"],
        "travel_style": "relaxed",
    }
    with patch(
        "app.agent.travel_agent._extract_intent_with_gemini",
        return_value=(mocked_intent, True),
    ):
        resp = client.post(
            "/api/agent/plan",
            json={"prompt": "Relaxed coastal drive over a weekend"},
            headers=headers,
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_demo_mode"] is True
    assert data["origin"] == "Chennai"
    assert data["destination"] == "Pondicherry"
    assert data["planner_engine"] in ("google-genai+mcp", "google-adk+gemini")


def test_refine_preserves_unchanged_stops(client: TestClient, alice):
    headers, _ = alice
    plan_resp = client.post(
        "/api/agent/plan",
        json={"prompt": "Plan a 3-day Bengaluru to Coorg road trip with coffee"},
        headers=headers,
    )
    assert plan_resp.status_code == 200
    original = plan_resp.json()
    day1_stop0_before = original["itinerary"]["days"][0]["stops"][0]["name"]

    refine_resp = client.post(
        "/api/agent/refine",
        json={
            "instruction": "Swap Day 2 lunch to a different restaurant",
            "current_itinerary": original["itinerary"],
            "route_geojson": original["route_geojson"],
        },
        headers=headers,
    )
    assert refine_resp.status_code == 200
    refined = refine_resp.json()
    assert refined["is_demo_mode"] is True
    assert refined["itinerary"]["days"][0]["stops"][0]["name"] == day1_stop0_before
    assert "Swapped Day 2 meal" in refined["summary"]


def test_refine_tightens_budget(client: TestClient, alice):
    headers, _ = alice
    plan_resp = client.post(
        "/api/agent/plan",
        json={"prompt": "3-day luxury Bengaluru to Coorg road trip"},
        headers=headers,
    )
    original = plan_resp.json()
    refine_resp = client.post(
        "/api/agent/refine",
        json={
            "instruction": "Tighten budget to 10000",
            "current_itinerary": original["itinerary"],
            "route_geojson": original["route_geojson"],
        },
        headers=headers,
    )
    assert refine_resp.status_code == 200
    refined = refine_resp.json()
    assert refined["budget_estimate"] < original["budget_estimate"]


def test_plan_with_mocked_nvidia_intent(client: TestClient, alice):
    headers, _ = alice
    mocked_intent = {
        "origin": "Tirupati",
        "destination": "Bengaluru",
        "duration_days": 2,
        "budget_inr": 12000,
        "budget_tier": "moderate",
        "interests": ["heritage", "food"],
        "travel_style": "balanced",
    }
    with patch(
        "app.agent.travel_agent._extract_intent_with_nvidia",
        return_value=(mocked_intent, True),
    ):
        resp = client.post(
            "/api/agent/plan",
            json={"prompt": "Two day temple and food highway trip"},
            headers=headers,
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_demo_mode"] is True
    assert data["origin"] == "Tirupati"
    assert data["destination"] == "Bengaluru"
    assert data["planner_engine"] == "nvidia-ai+mcp"


def test_dynamic_any_place_route_with_mocked_osm(client: TestClient, alice):
    headers, _ = alice
    fake_bundle = {
        "is_demo_mode": True,
        "is_dynamic_route": True,
        "used_ai_stops": True,
        "corridor_key": "dynamic-hyderabad-goa",
        "corridor_title": "Hyderabad to Goa Road Trip",
        "route": {
            "is_demo_mode": True,
            "is_exact_match": True,
            "is_dynamic_osm": True,
            "source": "osm_nominatim_osrm+ai",
            "origin": "Hyderabad",
            "destination": "Goa",
            "distance_km": 660.5,
            "drive_duration_hours": 12.2,
            "highway": "NH 65 & NH 52",
            "base_fuel_cost_inr": 5152,
            "route_geojson": {
                "type": "FeatureCollection",
                "features": [
                    {
                        "type": "Feature",
                        "properties": {"name": "Hyderabad - Goa", "is_live_osm": True},
                        "geometry": {
                            "type": "LineString",
                            "coordinates": [[78.4867, 17.385], [75.7139, 16.705], [73.8567, 15.4909]],
                        },
                    }
                ],
            },
        },
        "selected_stops": [
            {
                "id": "dyn-s-1",
                "name": "Golconda Fort",
                "category": "heritage",
                "lat": 17.3833,
                "lng": 78.4011,
                "duration_mins": 90,
                "estimated_cost_inr": 50,
                "best_time": "Morning",
                "description": "Iconic hilltop fortress in Hyderabad.",
            },
            {
                "id": "dyn-s-2",
                "name": "Baga Beach",
                "category": "scenic",
                "lat": 15.5553,
                "lng": 73.7517,
                "duration_mins": 120,
                "estimated_cost_inr": 0,
                "best_time": "Sunset",
                "description": "Lively golden-sand beach in North Goa.",
            },
        ],
        "alternate_stops": [],
        "restaurants": [
            {
                "id": "dyn-r-1",
                "name": "Paradise Biryani",
                "category": "food",
                "cuisine": "Hyderabadi",
                "lat": 17.4411,
                "lng": 78.4872,
                "estimated_cost_inr": 500,
                "best_time": "Lunch",
                "description": "Classic Hyderabadi dum biryani stop.",
            }
        ],
        "recommended_stay": {"tier": "moderate", "name": "Goa Coastal Resort", "cost_per_night_inr": 3500},
        "estimated_stay_total_inr": 7000,
        "all_stops_pool": [],
        "all_restaurants_pool": [],
    }
    with patch("app.agent.travel_agent.build_dynamic_trip_bundle", return_value=fake_bundle):
        resp = client.post(
            "/api/agent/plan",
            json={"prompt": "Plan a 3-day road trip from Hyderabad to Goa with beaches"},
            headers=headers,
        )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["origin"] == "Hyderabad"
    assert data["destination"] == "Goa"
    assert data["distance_km"] == 660.5
    assert "Real-Time Data" in (data["notice"] or "")


def test_cities_catalog_and_suggest_endpoints(client: TestClient):
    res = client.get("/api/agent/cities")
    assert res.status_code == 200
    body = res.json()
    assert body["total"] >= 100
    assert "South" in body["regions"]

    south = client.get("/api/agent/cities?region=South&q=Hyderabad")
    assert south.status_code == 200
    assert any(c["name"] == "Hyderabad" for c in south.json()["cities"])

    sug = client.get("/api/agent/places/suggest?q=Goa")
    assert sug.status_code == 200
    assert any(p["name"] == "Goa" for p in sug.json()["places"])


def test_mood_travel_mode_people_and_cost_prediction(client: TestClient, alice):
    headers, _ = alice
    resp = client.post(
        "/api/agent/plan",
        json={
            "prompt": "Plan a 2-day spiritual train trip from Tirupati to Bengaluru",
            "origin": "Tirupati",
            "destination": "Bengaluru",
            "duration_days": 2,
            "travelers": 4,
            "travel_mode": "train",
            "mood": "spiritual",
            "budget_inr": 25000,
        },
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    cb = resp.json()["itinerary"]["cost_breakdown"]
    assert cb["travelers"] == 4
    assert cb["travel_mode"] == "train"
    assert cb["rooms"] == 2
    assert "4 Train Tickets" in cb["transport_label"]
    assert cb["misc_buffer_inr"] > 0
    assert cb["per_person_inr"] == round(cb["total_inr"] / 4, 0)
    assert cb["budget_status"] in ("under", "on_target", "over")


def test_round_trip_doubles_distance_and_transport_cost(client: TestClient, alice):
    headers, _ = alice
    one_way = client.post(
        "/api/agent/plan",
        json={
            "prompt": "2-day car trip Tirupati to Bengaluru",
            "origin": "Tirupati",
            "destination": "Bengaluru",
            "duration_days": 2,
            "travelers": 2,
            "travel_mode": "car",
            "trip_type": "one_way",
        },
        headers=headers,
    ).json()
    round_trip = client.post(
        "/api/agent/plan",
        json={
            "prompt": "2-day round trip car Tirupati to Bengaluru",
            "origin": "Tirupati",
            "destination": "Bengaluru",
            "duration_days": 2,
            "travelers": 2,
            "travel_mode": "car",
            "trip_type": "round_trip",
        },
        headers=headers,
    ).json()
    assert round_trip["distance_km"] == round(one_way["distance_km"] * 2, 1)
    assert round_trip["itinerary"]["cost_breakdown"]["transport_inr"] == round(
        one_way["itinerary"]["cost_breakdown"]["transport_inr"] * 2, 0
    )
    assert "Round Trip" in round_trip["itinerary"]["cost_breakdown"]["transport_label"]


def test_agent_endpoints_require_auth(client: TestClient, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "REQUIRE_AUTH", True)
    assert client.post("/api/agent/plan", json={"prompt": "Bengaluru to Coorg"}).status_code == 401
    assert (
        client.post(
            "/api/agent/refine",
            json={"instruction": "swap lunch", "current_itinerary": {"days": []}},
        ).status_code
        == 401
    )


def test_follow_up_questions_for_missing_details(client: TestClient, alice):
    headers, _ = alice
    vague = client.post(
        "/api/agent/plan",
        json={"prompt": "I want a relaxing getaway"},
        headers=headers,
    )
    assert vague.status_code == 200, vague.text
    questions = vague.json()["follow_up_questions"]
    assert len(questions) == 3
    assert any("starting from" in q.lower() for q in questions)
    assert any("how many days" in q.lower() for q in questions)
    assert any("budget" in q.lower() for q in questions)

    complete = client.post(
        "/api/agent/plan",
        json={
            "prompt": "Plan a 2-day Tirupati to Bengaluru road trip under ₹15000",
            "origin": "Tirupati",
            "destination": "Bengaluru",
            "duration_days": 2,
            "budget_inr": 15000,
        },
        headers=headers,
    )
    assert complete.status_code == 200, complete.text
    assert complete.json()["follow_up_questions"] == []


def test_dynamic_corridors_search_and_spotlight(client: TestClient, monkeypatch):
    corridors = client.get("/api/agent/corridors")
    assert corridors.status_code == 200
    body = corridors.json()
    assert body["total"] >= 20
    assert body["region_counts"]["All"] == body["total_all"]
    assert "South" in body["regions"]

    filtered = client.get("/api/agent/corridors?q=Coorg")
    assert filtered.status_code == 200
    assert any(c["destination"] == "Coorg" for c in filtered.json()["corridors"])

    class _FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return [
                {"current": {"temperature_2m": 24.4, "weather_code": 0}},
                {"current": {"temperature_2m": 27.1, "weather_code": 2}},
                {"current": {"temperature_2m": 30.8, "weather_code": 1}},
                {"current": {"temperature_2m": 18.6, "weather_code": 3}},
            ]

    monkeypatch.setattr("app.api.agent._SPOTLIGHT_CACHE", None)
    monkeypatch.setattr("app.api.agent.httpx.Client.get", lambda *_a, **_kw: _FakeResp())
    spot = client.get("/api/agent/spotlight")
    assert spot.status_code == 200
    sbody = spot.json()
    assert sbody["source"] == "open-meteo-live"
    assert len(sbody["destinations"]) == 4
    assert sbody["destinations"][0]["temperature_c"] == 24
    assert sbody["destinations"][0]["condition"] == "Clear Sky"
