"""Pydantic v2 schemas for saved trips."""

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class TripBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    origin: str = Field(..., min_length=2, max_length=120)
    destination: str = Field(..., min_length=2, max_length=120)
    duration_days: int = Field(..., ge=1, le=30)
    budget_estimate: float = Field(default=0.0, ge=0.0, le=10_000_000.0)
    is_demo_mode: bool = True
    itinerary_json: dict[str, Any] = Field(default_factory=dict)
    route_geojson: Optional[dict[str, Any]] = None

    @field_validator("title", "origin", "destination")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Field must contain at least 2 non-whitespace characters.")
        return cleaned


class TripCreate(TripBase):
    pass


class TripUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    origin: Optional[str] = Field(default=None, min_length=2, max_length=120)
    destination: Optional[str] = Field(default=None, min_length=2, max_length=120)
    duration_days: Optional[int] = Field(default=None, ge=1, le=30)
    budget_estimate: Optional[float] = Field(default=None, ge=0.0, le=10_000_000.0)
    is_demo_mode: Optional[bool] = None
    itinerary_json: Optional[dict[str, Any]] = None
    route_geojson: Optional[dict[str, Any]] = None

    @field_validator("title", "origin", "destination")
    @classmethod
    def strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Field must contain at least 2 non-whitespace characters.")
        return cleaned


class TripResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    origin: str
    destination: str
    duration_days: int
    budget_estimate: float
    is_demo_mode: bool
    itinerary_json: dict[str, Any]
    route_geojson: Optional[dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime
