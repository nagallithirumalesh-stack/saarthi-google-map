"""Tests for authentication registration, duplicate rejection, login, and protected routes."""

from fastapi.testclient import TestClient


def test_register_login_and_me_flow(client: TestClient):
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "traveler@example.com",
            "full_name": "Priya Menon",
            "password": "SafePassword99!",
        },
    )
    assert reg.status_code == 201
    body = reg.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "traveler@example.com"

    token = body["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["full_name"] == "Priya Menon"

    login = client.post(
        "/api/auth/login",
        json={"email": "traveler@example.com", "password": "SafePassword99!"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"]


def test_duplicate_email_rejected(client: TestClient):
    payload = {
        "email": "dup@example.com",
        "full_name": "First User",
        "password": "Password123!",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post("/api/auth/register", json=payload)
    assert second.status_code == 409


def test_login_invalid_password(client: TestClient, alice):
    _headers, user = alice
    resp = client.post(
        "/api/auth/login",
        json={"email": user["email"], "password": "WrongPassword!"},
    )
    assert resp.status_code == 401


def test_protected_route_requires_valid_jwt(client: TestClient, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "REQUIRE_AUTH", True)
    assert client.get("/api/auth/me").status_code == 401
    assert (
        client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-valid-token"}).status_code
        == 401
    )
    assert client.get("/api/trips").status_code == 401
    assert client.get("/api/favorites").status_code == 401
    assert client.get("/api/preferences").status_code == 401


def test_guest_mode_allows_instant_access_without_login(client: TestClient):
    assert client.get("/api/auth/me").status_code == 200
    assert client.get("/api/auth/me").json()["email"] == "traveler@saarthi.app"
    assert client.get("/api/trips").status_code == 200
    assert client.get("/api/preferences").status_code == 200
    plan = client.post(
        "/api/agent/plan",
        json={"prompt": "2-day Tirupati to Bengaluru road trip"},
    )
    assert plan.status_code == 200, plan.text


def test_firebase_google_login_exchange(client: TestClient, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "FIREBASE_PROJECT_ID", "saarthi-2cb1c")
    fake_claims = {
        "email": "google.traveler@example.com",
        "name": "Google Traveler",
        "email_verified": True,
    }
    monkeypatch.setattr(
        "app.api.auth.google_id_token.verify_firebase_token",
        lambda *_args, **_kwargs: fake_claims,
    )

    resp = client.post(
        "/api/auth/firebase",
        json={"id_token": "valid.mocked.firebase.id.token.string"},
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["user"]["email"] == "google.traveler@example.com"
    assert body["user"]["full_name"] == "Google Traveler"
    assert body["access_token"]

    me = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert me.status_code == 200


def test_firebase_google_login_invalid_token(client: TestClient, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "FIREBASE_PROJECT_ID", "saarthi-2cb1c")

    def _fail(*_args, **_kwargs):
        raise ValueError("Invalid token")

    monkeypatch.setattr("app.api.auth.google_id_token.verify_firebase_token", _fail)

    resp = client.post(
        "/api/auth/firebase",
        json={"id_token": "invalid.firebase.id.token.value"},
    )
    assert resp.status_code == 401


def test_forgot_and_reset_password_flow(client: TestClient):
    # Register a fresh account
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "reset.user@example.com",
            "full_name": "Reset Traveler",
            "password": "OldPassword123!",
        },
    )
    assert reg.status_code == 201
    access_token = reg.json()["access_token"]

    # Regular login JWT must be rejected by reset-password
    bad_purpose = client.post(
        "/api/auth/reset-password",
        json={"token": access_token, "new_password": "NewPassword456!"},
    )
    assert bad_purpose.status_code == 400

    # Unknown email returns uniform 200 with no token
    unknown = client.post(
        "/api/auth/forgot-password",
        json={"email": "does.not.exist@example.com"},
    )
    assert unknown.status_code == 200
    assert unknown.json()["reset_token"] is None

    # Known email returns 15-minute reset token (zero-cost flow)
    forgot = client.post(
        "/api/auth/forgot-password",
        json={"email": "reset.user@example.com"},
    )
    assert forgot.status_code == 200
    reset_token = forgot.json()["reset_token"]
    assert reset_token
    assert forgot.json()["expires_in_minutes"] == 15

    # Reset succeeds
    reset = client.post(
        "/api/auth/reset-password",
        json={"token": reset_token, "new_password": "NewPassword456!"},
    )
    assert reset.status_code == 200

    # Old password fails, new password succeeds
    old_login = client.post(
        "/api/auth/login",
        json={"email": "reset.user@example.com", "password": "OldPassword123!"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/auth/login",
        json={"email": "reset.user@example.com", "password": "NewPassword456!"},
    )
    assert new_login.status_code == 200
    assert new_login.json()["access_token"]
