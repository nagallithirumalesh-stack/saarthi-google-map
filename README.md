# Saarthi — Google Maps AI: Intelligent Agent-Based Travel Planning & Road Trip Recommendation System

A **zero-cost (₹0 / $0)**, full-stack AI travel planning and road-trip recommendation application powered by **Next.js (App Router, TypeScript, Tailwind CSS)**, **Leaflet / OpenStreetMap**, **FastAPI**, **Pydantic v2**, **SQLAlchemy 2.0**, **PostgreSQL / SQLite**, **Google ADK / Gemini API Free Tier**, **NVIDIA Build AI (`qwen/qwen4-35b-a3b`)**, **OSRM**, and **Open-Meteo**.

> **Zero-Config Demo & Live Routing:** Leaving `GOOGLE_MAPS_API_KEY` blank in `backend/.env` keeps transparent **Demo Mode** labeling while enabling free real-time **OpenStreetMap Nominatim + OSRM + Open-Meteo** routing (`USE_LIVE_ROUTING=true`), with verified offline fallback data (`backend/app/data/demo_data.json`: 24 Indian corridors including **Tirupati–Bengaluru**, **Bengaluru–Coorg**, and **Chennai–Pondicherry**).

---

## Repository Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── api/          # FastAPI routers (auth, preferences, trips, favorites, agent)
│   │   ├── core/         # Config, database, JWT security, dependencies
│   │   ├── models/       # SQLAlchemy 2.0 ORM models
│   │   ├── schemas/      # Pydantic v2 request/response schemas
│   │   ├── services/     # Domain business logic
│   │   ├── agent/        # Google ADK travel agent & Maps MCP tool layer
│   │   └── data/         # demo_data.json (verified mock Indian corridors)
│   ├── tests/            # pytest automated test suite
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/          # Next.js App Router pages (/, /planner, /trips, /preferences, /login, /register, /forgot-password)
│   │   ├── components/   # Navbar, BottomNav, AppShell, RouteMap, TripInsights, CorridorCards, SpotlightDestinations, TravelIllustrations, Skeletons, PlanningLoader
│   │   ├── lib/          # Typed API client, instantPlanner, localStore, weather, live pricing & Firebase helpers
│   │   └── types/        # Shared TypeScript interfaces
│   ├── .env.example
│   └── package.json
├── docs/
│   ├── architecture.md   # System diagram, data flow, ADK + MCP + Demo Mode design
│   ├── api_reference.md  # Full endpoint catalog & sample JSON payloads
│   └── project_report.md # SkillWallet Objectives 1–5 mapping & readiness matrix
├── render.yaml           # Free-tier Render Web Service blueprint
└── README.md
```

---

## Quick Local Startup (Zero Cost)

### 1. Backend (FastAPI + SQLite Fallback)
```powershell
cd backend
copy .env.example .env
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
- API Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`
- Database tables are created automatically on startup in `backend/travel_planner.db`.
- Optional: set `GEMINI_API_KEY` (free from Google AI Studio) for Gemini-powered intent extraction. Leave `GOOGLE_MAPS_API_KEY` blank for automatic Demo Mode.

### 2. Frontend (Next.js + Leaflet / OpenStreetMap)
```powershell
cd frontend
copy .env.example .env.local
npm install
npm run dev
```
*(On Windows PowerShell with restricted execution policy, use `npm.cmd install` and `npm.cmd run dev`.)*
- App UI: `http://localhost:3000`

### 3. Run Automated Tests & Production Build
```powershell
# Backend pytest suite (26 tests: auth, password reset, ownership, validation, follow-up questions, agent refinement)
cd backend
pytest -v

# Frontend production build + TypeScript check (12 static routes)
cd frontend
npm run typecheck
npm run build
```

---

## Optional Firebase Integration (`saarthi-2cb1c`)
- **Google Sign-In:** Add `FIREBASE_PROJECT_ID` to `backend/.env` and `NEXT_PUBLIC_FIREBASE_*` to `frontend/.env.local`. Enable **Google** in Firebase Console → *Authentication → Sign-in method*.
- **Firestore Mirror:** Optional best-effort sync under `users/{uid}/trips` and `users/{uid}/favorites` using owner-only rules in [frontend/firestore.rules](frontend/firestore.rules).
- **Firebase Hosting Prep:** Configured in [frontend/firebase.json](frontend/firebase.json) and [frontend/.firebaserc](frontend/.firebaserc) (`region: asia-south1`).

---

## Free-Tier Deployment Guide (₹0 / $0)

### 1. Database — Neon or Supabase Free Tier (PostgreSQL)
1. Create a free project on **Neon** (`neon.tech`) or **Supabase** (`supabase.com`) — no credit card required.
2. Copy the PostgreSQL connection string (`postgresql://...`).
3. Set it as `DATABASE_URL` in Render (`config.py` automatically normalizes `postgres://` and `postgresql://` to `postgresql+psycopg://`).

### 2. Backend — Render Free Web Service
1. Push this repository to GitHub.
2. On **Render**, create a new **Web Service** pointing to the `backend` root directory.
3. **Build Command:** `pip install -r requirements.txt`
4. **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. **Environment Variables:**
   - `ENVIRONMENT=production`
   - `DATABASE_URL=<Neon/Supabase connection URL>`
   - `JWT_SECRET_KEY=<random 32+ char secret>`
   - `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `GEMINI_API_KEY=<optional free AI Studio key>`
   - `GOOGLE_MAPS_API_KEY=` *(leave blank for Demo Mode)*

### 3. Frontend — Vercel Free Hobby Tier
1. Import the GitHub repo into **Vercel** and set the **Root Directory** to `frontend`.
2. Add environment variable:
   - `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com`
3. Deploy! Vercel builds Next.js App Router automatically with HTTPS.

---

## Documentation
- [System Architecture](docs/architecture.md)
- [REST API Reference](docs/api_reference.md)
- [Project Report & Objectives Mapping](docs/project_report.md)
