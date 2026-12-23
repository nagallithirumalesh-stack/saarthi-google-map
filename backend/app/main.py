"""FastAPI application entrypoint for Saarthi (Google Maps AI Travel Planner)."""

import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api import agent, auth, favorites, preferences, trips
from app.core.config import settings
from app.core.database import engine, init_db

logger = logging.getLogger("saarthi")
logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)

# Lightweight in-memory rate limiter for auth & AI endpoints (zero external dependencies)
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_RATE_LIMITS: dict[str, tuple[int, int]] = {
    "/api/auth/": (30, 60),   # 30 auth requests per minute per IP
    "/api/agent/": (25, 60),  # 25 AI agent requests per minute per IP
}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Validate production security settings and initialize database schema."""
    if settings.is_production:
        weak_secrets = {
            "",
            "dev-only-insecure-secret-change-in-production",
            "change-me-to-a-long-random-secret-key",
        }
        if settings.JWT_SECRET_KEY.strip() in weak_secrets or len(settings.JWT_SECRET_KEY.strip()) < 32:
            logger.warning(
                "PRODUCTION WARNING: JWT_SECRET_KEY is weak or shorter than 32 chars. "
                "Generate a strong key with secrets.token_urlsafe(48)."
            )
    init_db()
    logger.info(
        "Saarthi started | env=%s | routing=%s | nvidia=%s | gemini=%s",
        settings.ENVIRONMENT,
        settings.routing_mode,
        settings.has_nvidia_key,
        settings.has_gemini_key,
    )
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    debug=settings.DEBUG,
    description=(
        "Intelligent Agent-Based Travel Planning and Road Trip Recommendation System "
        "powered by FastAPI, SQLAlchemy 2.0, OpenStreetMap/OSRM live routing, NVIDIA/Gemini AI, "
        "and optional Google Maps API."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    path = request.url.path
    # Apply rate limiting only in production for auth & agent routes
    if settings.is_production and request.method in ("POST", "PUT", "PATCH"):
        client_ip = request.client.host if request.client else "unknown"
        for prefix, (max_reqs, window_s) in _RATE_LIMITS.items():
            if path.startswith(prefix):
                now = time.monotonic()
                bucket = _RATE_BUCKETS[f"{client_ip}:{prefix}"]
                while bucket and now - bucket[0] > window_s:
                    bucket.popleft()
                if len(bucket) >= max_reqs:
                    return JSONResponse(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        content={"detail": "Too many requests. Please wait a minute and retry."},
                    )
                bucket.append(now)
                break

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(self)"
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    """Avoid leaking stack traces in production JSON responses."""
    logger.exception("Unhandled server error: %s", exc)
    detail = str(exc) if settings.DEBUG else "An internal server error occurred."
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": detail},
    )


app.include_router(auth.router)
app.include_router(preferences.router)
app.include_router(trips.router)
app.include_router(favorites.router)
app.include_router(agent.router)


@app.get("/api/health", tags=["System"])
def health_check() -> dict:
    """Return service health, database connectivity, and active runtime providers."""
    db_ok = True
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    return {
        "status": "ok" if db_ok else "degraded",
        "app": settings.APP_NAME,
        "environment": settings.ENVIRONMENT,
        "routing_mode": settings.routing_mode,
        "database_dialect": engine.dialect.name,
        "database_ok": db_ok,
        "is_demo_mode": settings.is_demo_mode,
        "has_gemini_key": settings.has_gemini_key,
        "has_nvidia_key": settings.has_nvidia_key,
    }
