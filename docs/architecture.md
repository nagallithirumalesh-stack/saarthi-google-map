# Architecture — Saarthi (Google Maps AI Travel Planner)

## System Overview

**Saarthi** (*Google Maps AI*) is a zero-cost (₹0 / $0) full-stack AI road-trip planning platform combining a **Next.js 14 App Router** frontend, a **FastAPI** REST API, **SQLAlchemy 2.0** persistence (SQLite local / PostgreSQL production), **Leaflet / OpenStreetMap** visualization, **NVIDIA Build AI (`qwen/qwen4-35b-a3b`)** + **Google ADK / Gemini Free Tier**, and a **Maps MCP Tool Layer** with **live OSM/OSRM/Open-Meteo routing** and transparent **Demo Mode** fallback.

```mermaid
flowchart LR
    U["User Browser"] --> FE["Next.js App Router\n(TypeScript + Tailwind + Leaflet)"]
    FE -- "HTTPS + JWT Bearer" --> API["FastAPI Backend\n(Pydantic v2 + SQLAlchemy 2.0)"]
    API --> DB[("SQLite (local)\nor Neon/Supabase PostgreSQL")]
    API --> AG["Travel Agent\n(Google ADK + Gemini / NVIDIA Qwen4)"]
    AG --> MCP["Maps MCP Tool Layer\n(search_places, get_route, estimate_trip_stops)"]
    MCP -- "GOOGLE_MAPS_API_KEY set" --> GM["Google Maps Places & Directions API"]
    MCP -- "USE_LIVE_ROUTING=true" --> OSM["OpenStreetMap Nominatim +\nOSRM Road Route + Open-Meteo Weather"]
    MCP -- "Offline / Fallback" --> DEMO["demo_data.json\n(24 Indian Corridors + 130+ Cities)"]
```

## Core Data Flow

1. **Authentication & Ownership Isolation:**
   - Users register/login via `/api/auth/*` using `bcrypt` password hashing and receive signed HS256 JWT tokens (`python-jose`).
   - Protected routes extract the user via `get_current_user` and verify `record.user_id == current_user.id` server-side (`403 Forbidden` on cross-user access, `404 Not Found` on missing records).
   - For zero-friction live exploration, `REQUIRE_AUTH` defaults to `False` (auto-resolving the guest traveler `traveler@saarthi.app`); setting `REQUIRE_AUTH=True` enforces strict JWT login across all protected endpoints.
2. **Intent Extraction & Grounded Planning (`/api/agent/plan`):**
   - Pulls the user's saved `TravelPreference` (budget tier, interests, travel style).
   - Uses `google-genai` (Gemini Free Tier) when `GEMINI_API_KEY` is present, or a deterministic NLP intent parser when offline.
   - Calls the Maps MCP tools (`get_route`, `estimate_trip_stops`, `search_places`) so every stop, restaurant, coordinate, distance, and stay tier is grounded—never hallucinated.
   - Emits numbered day-by-day itinerary JSON + GeoJSON `FeatureCollection` (`LineString` + `Point` features) for direct rendering on Leaflet.
3. **Conversational Refinement (`/api/agent/refine`):**
   - Applies targeted edits (swapping meals, adding/replacing stops on a specific day, relaxing pace, tightening budget).
   - Unchanged stops are strictly preserved, order numbers are re-indexed, budgets recalculated, and `route_geojson` regenerated.
4. **Automatic Demo Mode & Zero-Delay Browser Fallbacks:**
   - `Settings.is_demo_mode` checks whether `GOOGLE_MAPS_API_KEY` is empty or missing.
   - When active, all MCP calls read verified simulated Indian road-trip corridors from `backend/app/data/demo_data.json` (and live OSM/OSRM/Open-Meteo when `USE_LIVE_ROUTING=true`), and the UI transparently displays the active routing mode badge.
   - On the frontend, `instantPlanner.ts`, `weather.ts`, and `localStore.ts` provide instant browser-direct Nominatim geocoding, OSRM road geometry, Open-Meteo weather, and `localStorage` persistence whenever the backend is unreachable.

## Security Controls

- Zero secrets committed; `.env` is ignored via `.gitignore` and documented in `.env.example`.
- Passwords hashed with `bcrypt` (cost factor 12); raw passwords are never returned or logged.
- Short-lived 15-minute signed JWT password reset (`purpose: "password_reset"`) with `ALLOW_DEMO_RESET_TOKEN=false` in `render.yaml` for SMTP-backed public deployments.
- Production HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), per-IP rate limiting on `/api/auth/` and `/api/agent/`, and safe global error handling (`DEBUG=false`).
- Strict Pydantic v2 input validation (email format, password length, duration bounds, non-negative budgets, lat/lng ranges).
- SQLite `PRAGMA foreign_keys=ON` enabled for parity with PostgreSQL FK cascades.
- Server-side ownership checks on every trip, favorite, and favorite-to-trip foreign key link.
- Optional **Firebase Google Sign-In** (`POST /api/auth/firebase`) cryptographically verifies Firebase ID tokens via `google.oauth2.id_token.verify_firebase_token` before issuing a FastAPI JWT; optional Firestore mirroring is locked down with owner-only rules (`frontend/firestore.rules`).

## HTTPS, Deployment & Database Backups
- **HTTPS:** Terminated automatically by **Vercel** / **Firebase Hosting** (frontend) and **Render** (backend).
- **Database Backups (Production PostgreSQL):** Use **Neon** point-in-time restore / branching or **Supabase** automated daily backups on free-tier PostgreSQL. For manual zero-cost backups, run `pg_dump "$DATABASE_URL" > backup_$(date +%Y%m%d).sql` (or back up `backend/travel_planner.db` when running SQLite locally).
