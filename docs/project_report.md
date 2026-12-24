# Project Report & SkillWallet Objectives Mapping — Saarthi (Google Maps AI)

**Project Title:** Google Maps AI: An Intelligent Agent-Based Travel Planning and Road Trip Recommendation System (**Saarthi**)  
**Stack:** Next.js 14 (App Router, TypeScript, Tailwind CSS) + Leaflet / OpenStreetMap | FastAPI + Pydantic v2 + SQLAlchemy 2.0 + JWT (`python-jose` + `bcrypt`) | PostgreSQL (with SQLite local fallback) | Google ADK + `google-genai` + NVIDIA Build AI (`qwen/qwen4-35b-a3b`) | OpenStreetMap Nominatim + OSRM + Open-Meteo Live Weather | Optional Firebase Auth & Firestore Mirror.

---

## Executive Readiness Matrix (Objectives 1–5)

| # | Objective | Status | Concrete Evidence in Repository |
|---|---|---|---|
| **1** | **Understand Intelligent Travel Planning Architecture** | Complete | Monorepo architecture, data flow Mermaid diagram, ADK + MCP + live OSM/OSRM + Demo Mode design documented in [`docs/architecture.md`](architecture.md) and [`README.md`](../README.md). Complete REST contract documented in [`docs/api_reference.md`](api_reference.md). |
| **2** | **Apply AI Agent and Maps Integration Techniques** | Complete | Grounded Maps MCP tool layer (`search_places`, `get_route`, `estimate_trip_stops`) in [`backend/app/agent/maps_mcp_tool.py`](../backend/app/agent/maps_mcp_tool.py). ADK/Gemini + NVIDIA Qwen4 AI agent with clarifying `follow_up_questions` for missing route, duration, or budget details in [`backend/app/agent/travel_agent.py`](../backend/app/agent/travel_agent.py). Parallel real-time Nominatim geocoding, OSRM road geometry, Open-Meteo 3-day live weather, and 15-min TTL caching in [`backend/app/agent/dynamic_planner.py`](../backend/app/agent/dynamic_planner.py). 24 curated Indian road-trip corridors + 130+ city directory (`backend/app/data/cities.json`, `demo_data.json`). |
| **3** | **Analyze and Implement Backend Data Management** | Complete | SQLAlchemy 2.0 ORM models (`User`, `TravelPreference`, `Trip`, `FavoritePlace`) in `backend/app/models/`. Strict Pydantic v2 schemas in `backend/app/schemas/`. JWT (`python-jose`) + `bcrypt` password hashing + zero-cost 15-min signed JWT password reset (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`) + optional cryptographic Firebase ID token exchange (`POST /api/auth/firebase`) in [`backend/app/core/security.py`](../backend/app/core/security.py) and [`backend/app/api/auth.py`](../backend/app/api/auth.py). Server-side ownership enforcement (`record.user_id == current_user.id` → `403/404`), production security headers, rate limiting, and global exception handling in [`backend/app/main.py`](../backend/app/main.py). *(Note: UI runs in instant guest-open mode via `REQUIRE_AUTH=False` in [`config.py`](../backend/app/core/config.py) so evaluators and users can plan immediately without login friction, while all backend auth and ownership checks remain active and verified by `pytest`.)* |
| **4** | **Develop an Interactive AI-Based Travel Planning Application** | Complete | Responsive Next.js App Router frontend with unified `Plus Jakarta Sans` + 60-30-10 royal-blue design system (`globals.css`, `tailwind.config.ts`). Pages: Home (`/`), AI Planner (`/planner`), My Trips (`/trips`), Profile & Preferences (`/preferences` with `?onboarding=1` welcome setup), plus optional Sign In (`/login`), Register (`/register`), and Reset Password (`/forgot-password`) with Firebase Google Sign-In support. Guest-open access remains default so Home and Planner work immediately without login friction. Features: Single/Round Trip toggle, Mood & Travel Mode selectors, People stepper, real-time 0ms cost recalculation (`pricing.ts`), Multi-Mode comparison + 3-day live forecast (`TripInsights.tsx`), interactive `follow_up_questions` chips, scannable timeline itinerary cards, conversational refinement, minimal `PlanningLoader`, horizontal 24-route carousel (`CorridorCards.tsx`), live Open-Meteo spotlight cards (`SpotlightDestinations.tsx`), browser-direct live fallbacks (`instantPlanner.ts`, `localStore.ts`), SSR-safe interactive Leaflet map (`RouteMap.tsx`), dark mode toggle, mobile-only 4-item bottom navigation (`BottomNav.tsx`), smooth CSS animations/transitions (`prefers-reduced-motion`), bespoke 2D flat-vector travel illustrations (`TravelIllustrations.tsx`), and shimmer skeleton loaders (`Skeletons.tsx`). |
| **5** | **Evaluate Application Performance and Reliability** | Complete | **`26 passed, 1 warning`** in `pytest` (`test_auth.py`, `test_validation_and_ownership.py`, `test_agent.py`) covering auth, password reset flow & token-purpose enforcement, duplicate rejection, Pydantic validation failures, cross-user `403/404` isolation, mocked Gemini/NVIDIA/OSM planning, `follow_up_questions` detection, round-trip cost doubling, cities/suggest APIs, and conversational stop-preserving refinement. Clean TypeScript (`tsc --noEmit`: **0 errors**) and Next.js production build (`next build`: **12/12 static routes prerendered**). Full live browser E2E verification passed across Home, Planner (`Tirupati → Bengaluru`, `241.3 km`, 9 pins, Day filter, Details cost breakdown, Save Trip), Trips (save/delete), Preferences, and Mobile (`390×844`) with **0 console errors** and **0 failed network requests**. |

---

## Problem Statement Resolution

| Traditional Pain Point | How Saarthi Solves It |
|---|---|
| Switching across multiple platforms (research, maps, dining, budget) | Single unified workspace combining live search, OSRM road route, Open-Meteo weather, AI stops/dining, and cost prediction. |
| Generic plans ignoring budget, duration, mood, and group size | Adapts itineraries and calculates Transport, Stay (`rooms × nights`), Food/Activities, and 8% Misc buffer across `Single/Round Trip`, `Car/Bike/Train/Bus/Flight`, `1–20` travelers, `Mood`, and `Budget`. |
| Hallucinated / inaccurate places and routes | Grounds coordinates via Nominatim / verified `demo_data.json`, fetches real road geometry from OSRM, validates coordinates near corridor, and transparently indicates data source (`Live OSM + AI` vs `Demo Mode`). |
| Hard to edit or manage trips smoothly | Conversational refinement (`POST /api/agent/refine`) preserves unchanged stops; saved trips and preferences sync instantly via `localStorage` + FastAPI/PostgreSQL with full server-side ownership checks when auth is enabled (`REQUIRE_AUTH=True`). |

---

## Zero-Cost Deployment Architecture
- **Frontend (Live):** Vercel Hobby (`https://google-map-three-kappa.vercel.app/`, `frontend/`) — automatic HTTPS, works seamlessly standalone via browser-direct Nominatim + OSRM + Open-Meteo + `localStorage` fallbacks when the cloud backend is asleep or offline.
- **Backend Blueprint:** Render Free Web Service (`render.yaml`, `backend/Dockerfile`) — automatic HTTPS, `ALLOW_DEMO_RESET_TOKEN=false`.
- **Database:** Neon / Supabase Free Tier PostgreSQL (with SQLite fallback for local runs); use Neon branching / Supabase daily snapshots or `pg_dump` for backups.
- **AI & Live Data:** NVIDIA Build API (`qwen/qwen4-35b-a3b`) / Gemini Free Tier + OpenStreetMap Nominatim + OSRM + Open-Meteo (₹0 / $0).

---

## Team Allocation (5 Members — Suggested Submission Mapping)

| Member | Role | Suggested Owned Area |
|---|---|---|
| **Thatra Sunil** | Leader | System architecture, integration coordination, final report & deployment (`render.yaml`, `README.md`, `docs/architecture.md`) |
| **Nagalli Thirumalesh** | Member | AI agent, Maps MCP tool layer, live OSM/OSRM/Open-Meteo pipeline (`backend/app/agent/*`) |
| **A Surya** | Member | FastAPI REST APIs, auth, password reset, Pydantic validation & ownership checks (`backend/app/api/*`, `backend/app/core/security.py`, `backend/app/schemas/*`) |
| **Vella Venkata Mallikarjuna Reddy** | Member | Next.js frontend UI, Planner workspace, responsive design, animations, 2D illustrations, Leaflet map & cost calculator (`frontend/src/app/*`, `frontend/src/components/*`) |
| **Srinivasula Yuvamani Naidu** | Member | Automated testing (`pytest`), live E2E browser QA, API reference & verification (`backend/tests/*`, `docs/api_reference.md`) |

*(Team members can adjust task ownership directly inside MySkillWallet's WBS tab to match actual contributions.)*

---

## Milestones & Deliverables Checklist (Evaluation Criteria = 100%)

| Milestone / Deliverable | Evaluation Weight | Status | Primary Evidence |
|---|---|---|---|
| **M1 / D1:** Requirements & System Architecture | **10%** | Complete | [`docs/architecture.md`](architecture.md), [`README.md`](../README.md), [`backend/app/core/config.py`](../backend/app/core/config.py), [`backend/app/models/`](../backend/app/models/) |
| **M2 / D2:** AI Agent & Google Maps MCP Integration | **25%** | Complete | [`maps_mcp_tool.py`](../backend/app/agent/maps_mcp_tool.py), [`travel_agent.py`](../backend/app/agent/travel_agent.py) (`follow_up_questions`), [`dynamic_planner.py`](../backend/app/agent/dynamic_planner.py), `demo_data.json` (24 corridors), `cities.json` |
| **M3 / D3:** Backend API, Auth & Database Management | **20%** | Complete | [`auth.py`](../backend/app/api/auth.py) (register, login, Firebase, forgot/reset password), [`trips.py`](../backend/app/api/trips.py), [`favorites.py`](../backend/app/api/favorites.py), [`preferences.py`](../backend/app/api/preferences.py), `security.py`, `database.py` (`REQUIRE_AUTH=False` for instant guest demo UX) |
| **M4 / D4:** Interactive Frontend & Travel Planning UI | **20%** | Complete | 7 App Router pages (`/`, `/planner`, `/trips`, `/preferences` + `?onboarding=1`, `/login`, `/register`, `/forgot-password`), `RouteMap.tsx`, `TripInsights.tsx`, `CorridorCards.tsx`, `SpotlightDestinations.tsx`, `PlanningLoader.tsx`, `TravelIllustrations.tsx`, `Skeletons.tsx`, `BottomNav.tsx` |
| **M5 / D5:** Testing, Integration & Deployment | **25%** | Complete | **`26 passed`** in `pytest`, `tsc --noEmit` 0 errors, `next build` **`12/12` static routes**, live E2E browser QA **5/5 passed** (`0` console errors, `0` failed requests), Vercel frontend live (`200 OK`), `render.yaml`, `backend/Dockerfile`, `.gitignore` |

> **Honest Note on Design Choices:** Home and Planner remain open to guests by default (`REQUIRE_AUTH=False`) for frictionless live demoing, while optional **Sign In (`/login`)**, **Register (`/register`)**, **Reset Password (`/forgot-password`)**, **Firebase Google Sign-In**, and **Onboarding (`/preferences?onboarding=1`)** are all available from the Navbar and Profile card. Setting `REQUIRE_AUTH=True` on the backend enforces strict JWT authentication on all protected endpoints. For live cloud deployment, the frontend is active on Vercel with real-time browser-direct OSM/OSRM/Open-Meteo fallbacks; the Render backend blueprint is prepared in `render.yaml` (`ALLOW_DEMO_RESET_TOKEN=false`).
