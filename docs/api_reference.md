# API Reference — Google Maps AI Backend

Base URL (local): `http://localhost:8000`  
Interactive Swagger UI: `http://localhost:8000/docs`

All protected endpoints require the header:
```http
Authorization: Bearer <access_token>
```

---

## System

### `GET /api/health`
Returns service health and active Demo Mode status.

```json
{
  "status": "ok",
  "app": "Google Maps AI — Travel Planner",
  "environment": "development",
  "is_demo_mode": true,
  "has_gemini_key": false
}
```

---

## Authentication (`/api/auth`)

### `POST /api/auth/register` (201)
```json
{
  "email": "alice@example.com",
  "full_name": "Alice Rao",
  "password": "Password123!"
}
```
Returns `{ "access_token": "...", "token_type": "bearer", "user": { ... } }`. Returns `409` on duplicate email.

### `POST /api/auth/login` (200)
```json
{
  "email": "alice@example.com",
  "password": "Password123!"
}
```
Returns `{ "access_token": "...", "token_type": "bearer", "user": { ... } }`. Returns `401` on invalid credentials.

### `POST /api/auth/firebase` (200)
Verifies a Firebase ID token from Google Sign-In against `FIREBASE_PROJECT_ID`, finds or creates the local user with default preferences, and returns a signed FastAPI JWT.
```json
{
  "id_token": "<firebase-id-token>"
}
```
Returns `401` on invalid/expired tokens and `503` if `FIREBASE_PROJECT_ID` is not set.

### `POST /api/auth/forgot-password` (200)
Generates a short-lived 15-minute signed JWT (`purpose: "password_reset"`) for a zero-cost, email-free reset flow when `ALLOW_DEMO_RESET_TOKEN=true`. Returns a uniform message for unknown emails with `"reset_token": null` to avoid account enumeration.
```json
{
  "email": "alice@example.com"
}
```
Returns:
```json
{
  "message": "If an account exists for that email, a 15-minute reset token has been generated.",
  "reset_token": "<15-minute-signed-jwt-or-null>",
  "expires_in_minutes": 15
}
```

### `POST /api/auth/reset-password` (200)
Verifies the `purpose: "password_reset"` JWT and securely updates the user's `bcrypt` password hash. Rejects regular login JWTs, expired tokens, or mismatched emails with `400`.
```json
{
  "token": "<15-minute-reset-jwt>",
  "new_password": "NewStrongPassword123!"
}
```
Returns `{ "message": "Password updated successfully. You can now sign in with your new password." }`.

### `GET /api/auth/me` (200, Auth)
Returns the authenticated user profile.

---

## Preferences (`/api/preferences`, Auth)

### `GET /api/preferences` (200)
Returns the user's `budget_tier`, `interests`, `travel_style`, and `preferred_currency`.

### `PUT /api/preferences` (200)
```json
{
  "budget_tier": "comfort",
  "interests": ["coffee", "scenic", "waterfall"],
  "travel_style": "relaxed",
  "preferred_currency": "INR"
}
```

---

## Trips (`/api/trips`, Auth & Ownership Enforced)

| Method | Path | Description | Status |
|---|---|---|---|
| `GET` | `/api/trips` | List trips owned by current user | `200` |
| `POST` | `/api/trips` | Save a generated trip | `201` |
| `GET` | `/api/trips/{trip_id}` | Fetch owned trip | `200` / `403` / `404` |
| `PUT` | `/api/trips/{trip_id}` | Update owned trip fields | `200` / `403` / `404` |
| `DELETE` | `/api/trips/{trip_id}` | Delete owned trip | `204` / `403` / `404` |

**`POST /api/trips` sample body:**
```json
{
  "title": "Bengaluru to Coorg (3 Days)",
  "origin": "Bengaluru",
  "destination": "Coorg",
  "duration_days": 3,
  "budget_estimate": 14500,
  "is_demo_mode": true,
  "itinerary_json": { "days": [] },
  "route_geojson": { "type": "FeatureCollection", "features": [] }
}
```

---

## Favorites (`/api/favorites`, Auth & Ownership Enforced)

| Method | Path | Description | Status |
|---|---|---|---|
| `GET` | `/api/favorites` | List bookmarked places owned by current user | `200` |
| `POST` | `/api/favorites` | Bookmark a place (verifies optional `trip_id` ownership) | `201` / `403` / `404` |
| `PATCH` | `/api/favorites/{favorite_id}` | Update notes or category | `200` / `403` / `404` |
| `DELETE` | `/api/favorites/{favorite_id}` | Remove bookmark | `204` / `403` / `404` |

**`POST /api/favorites` sample body:**
```json
{
  "trip_id": 1,
  "place_name": "Abbey Falls",
  "category": "scenic",
  "lat": 12.4586,
  "lng": 75.7161,
  "notes": "Carry a rain jacket during monsoon."
}
```

---

## AI Travel Agent (`/api/agent`)

### `GET /api/agent/corridors` (200, Public)
Lists pre-loaded verified Demo Mode Indian road-trip corridors.

### `POST /api/agent/plan` (200, Auth)
Generates a grounded day-by-day itinerary and GeoJSON route.
```json
{
  "prompt": "Plan a 3-day scenic Bengaluru to Coorg road trip with coffee and waterfalls under 15000"
}
```
Returns `title`, `origin`, `destination`, `duration_days`, `budget_estimate`, `is_demo_mode`, `planner_engine`, `distance_km`, `drive_duration_hours`, `highway`, `summary`, `itinerary`, `route_geojson`, `extracted_intent`, `follow_up_questions` (array of clarifying questions when route, duration, or budget are omitted), and `notice`.

### `POST /api/agent/refine` (200, Auth)
Refines a specific day, meal, stop, or budget while preserving unchanged stops.
```json
{
  "instruction": "Swap Day 2 lunch to a different restaurant",
  "current_itinerary": { "...": "existing itinerary object" },
  "route_geojson": { "...": "existing FeatureCollection" },
  "conversation_history": []
}
```
