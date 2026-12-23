"""Tests for Pydantic validation failures and server-side ownership enforcement."""

from fastapi.testclient import TestClient


def test_trip_validation_failures(client: TestClient, alice):
    headers, _ = alice

    # Invalid duration (0 days)
    r1 = client.post(
        "/api/trips",
        json={
            "title": "Short Trip",
            "origin": "Bengaluru",
            "destination": "Coorg",
            "duration_days": 0,
            "budget_estimate": 5000,
        },
        headers=headers,
    )
    assert r1.status_code == 422

    # Negative budget
    r2 = client.post(
        "/api/trips",
        json={
            "title": "Negative Budget",
            "origin": "Chennai",
            "destination": "Pondicherry",
            "duration_days": 2,
            "budget_estimate": -100,
        },
        headers=headers,
    )
    assert r2.status_code == 422

    # Missing required fields
    r3 = client.post("/api/trips", json={"title": "Incomplete"}, headers=headers)
    assert r3.status_code == 422


def test_favorite_coordinate_validation(client: TestClient, alice):
    headers, _ = alice
    resp = client.post(
        "/api/favorites",
        json={
            "place_name": "Invalid Coords",
            "category": "scenic",
            "lat": 120.5,
            "lng": 77.5,
        },
        headers=headers,
    )
    assert resp.status_code == 422


def test_ownership_enforcement_trips_and_favorites(client: TestClient, alice, bob):
    alice_headers, _ = alice
    bob_headers, _ = bob

    # Alice creates a trip and favorite
    created_trip = client.post(
        "/api/trips",
        json={
            "title": "Alice Coorg Trip",
            "origin": "Bengaluru",
            "destination": "Coorg",
            "duration_days": 3,
            "budget_estimate": 14000,
            "is_demo_mode": True,
            "itinerary_json": {"days": []},
        },
        headers=alice_headers,
    )
    assert created_trip.status_code == 201
    trip_id = created_trip.json()["id"]

    created_fav = client.post(
        "/api/favorites",
        json={
            "trip_id": trip_id,
            "place_name": "Raja's Seat",
            "category": "scenic",
            "lat": 12.4148,
            "lng": 75.7368,
            "notes": "Go before 5:30 PM",
        },
        headers=alice_headers,
    )
    assert created_fav.status_code == 201
    fav_id = created_fav.json()["id"]

    # Bob cannot read, update, or delete Alice's trip
    assert client.get(f"/api/trips/{trip_id}", headers=bob_headers).status_code == 403
    assert (
        client.put(f"/api/trips/{trip_id}", json={"title": "Hacked"}, headers=bob_headers).status_code
        == 403
    )
    assert client.delete(f"/api/trips/{trip_id}", headers=bob_headers).status_code == 403

    # Bob's list only contains Bob's trips
    assert client.get("/api/trips", headers=bob_headers).json() == []

    # Bob cannot link a favorite to Alice's trip or edit/delete Alice's favorite
    assert (
        client.post(
            "/api/favorites",
            json={
                "trip_id": trip_id,
                "place_name": "Cross-User Spot",
                "category": "food",
                "lat": 12.42,
                "lng": 75.73,
            },
            headers=bob_headers,
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/favorites/{fav_id}",
            json={"notes": "Tampered"},
            headers=bob_headers,
        ).status_code
        == 403
    )
    assert client.delete(f"/api/favorites/{fav_id}", headers=bob_headers).status_code == 403

    # Missing records return 404
    assert client.get("/api/trips/99999", headers=alice_headers).status_code == 404
    assert client.delete("/api/favorites/99999", headers=alice_headers).status_code == 404


def test_preferences_update_and_isolation(client: TestClient, alice, bob):
    alice_headers, _ = alice
    bob_headers, _ = bob

    put = client.put(
        "/api/preferences",
        json={
            "budget_tier": "comfort",
            "interests": ["coffee", "waterfall", "food"],
            "travel_style": "relaxed",
            "preferred_currency": "inr",
        },
        headers=alice_headers,
    )
    assert put.status_code == 200
    assert put.json()["preferred_currency"] == "INR"
    assert put.json()["budget_tier"] == "comfort"

    # Bob retains default preferences
    bob_pref = client.get("/api/preferences", headers=bob_headers)
    assert bob_pref.status_code == 200
    assert bob_pref.json()["budget_tier"] == "moderate"
