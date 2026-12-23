"""Application configuration powered by pydantic-settings."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = Path(__file__).resolve().parent.parent / "data"


class Settings(BaseSettings):
    """Typed environment settings for the Google Maps AI backend."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    APP_NAME: str = "Saarthi — Google Maps AI Travel Planner"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    USE_LIVE_ROUTING: bool = True

    # Database (SQLite fallback for instant local runs; PostgreSQL URL in production)
    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'travel_planner.db').as_posix()}"

    # JWT Security
    JWT_SECRET_KEY: str = "dev-only-insecure-secret-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    # CORS
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Gemini API Free Tier
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    # Optional NVIDIA Build API (OpenAI-compatible free testing tier)
    NVIDIA_API_KEY: str = ""
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_MODEL: str = "qwen/qwen4-35b-a3b"

    # Optional Google Maps API Key (blank => automatic Demo Mode)
    GOOGLE_MAPS_API_KEY: str = ""

    # Optional Firebase Project ID (for verifying Google Sign-In ID tokens)
    FIREBASE_PROJECT_ID: str = ""

    # When no SMTP provider is configured, allow returning reset token for zero-cost testing
    ALLOW_DEMO_RESET_TOKEN: bool = True

    # Open access mode: False => instant guest planner without requiring login
    REQUIRE_AUTH: bool = False

    # Paths
    DEMO_DATA_PATH: Path = DATA_DIR / "demo_data.json"

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        """Normalize postgres:// URLs from free-tier hosts to SQLAlchemy psycopg v3 format."""
        if isinstance(value, str):
            val = value.strip()
            if val.startswith("postgres://"):
                return val.replace("postgres://", "postgresql+psycopg://", 1)
            if val.startswith("postgresql://") and "+psycopg" not in val:
                return val.replace("postgresql://", "postgresql+psycopg://", 1)
            return val
        return value

    @property
    def cors_origins_list(self) -> List[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        """Return True when running in production environment."""
        return self.ENVIRONMENT.strip().lower() == "production"

    @property
    def is_demo_mode(self) -> bool:
        """Return True when GOOGLE_MAPS_API_KEY is missing or blank."""
        return not bool(self.GOOGLE_MAPS_API_KEY and self.GOOGLE_MAPS_API_KEY.strip())

    @property
    def routing_mode(self) -> str:
        """Describe the active routing provider."""
        if not self.is_demo_mode:
            return "google-maps-live"
        if self.USE_LIVE_ROUTING and (self.has_nvidia_key or self.has_gemini_key or self.is_production):
            return "osm-osrm-live"
        return "demo-offline"

    @property
    def has_gemini_key(self) -> bool:
        """Return True when a Gemini API key is configured."""
        return bool(self.GEMINI_API_KEY and self.GEMINI_API_KEY.strip())

    @property
    def has_nvidia_key(self) -> bool:
        """Return True when an NVIDIA Build API key is configured."""
        return bool(self.NVIDIA_API_KEY and self.NVIDIA_API_KEY.strip())


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings singleton."""
    return Settings()


settings = get_settings()
