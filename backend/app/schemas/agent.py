"""Pydantic v2 schemas for the AI Travel Agent endpoints."""

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator

TravelMode = Literal["car", "bike", "train", "bus", "flight"]
TripType = Literal["one_way", "round_trip"]


class PlanRequest(BaseModel):
    prompt: str = Field(..., min_length=5, max_length=1500)
    origin: Optional[str] = Field(default=None, max_length=120)
    destination: Optional[str] = Field(default=None, max_length=120)
    duration_days: Optional[int] = Field(default=None, ge=1, le=14)
    budget_inr: Optional[float] = Field(default=None, ge=500.0, le=5_000_000.0)
    interests: Optional[list[str]] = Field(default=None, max_length=15)
    travelers: int = Field(default=2, ge=1, le=20)
    travel_mode: TravelMode = "car"
    trip_type: TripType = "one_way"
    mood: Optional[str] = Field(default=None, max_length=60)

    @field_validator("prompt")
    @classmethod
    def strip_prompt(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 5:
            raise ValueError("Prompt must be at least 5 characters long.")
        return cleaned


class RefineRequest(BaseModel):
    instruction: str = Field(..., min_length=3, max_length=1000)
    current_itinerary: dict[str, Any]
    route_geojson: Optional[dict[str, Any]] = None
    conversation_history: list[dict[str, str]] = Field(default_factory=list, max_length=20)

    @field_validator("instruction")
    @classmethod
    def strip_instruction(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Refinement instruction must be at least 3 characters.")
        return cleaned


class AgentTripResponse(BaseModel):
    title: str
    origin: str
    destination: str
    duration_days: int
    budget_estimate: float
    currency: str = "INR"
    is_demo_mode: bool
    planner_engine: str
    distance_km: float
    drive_duration_hours: float
    highway: str
    summary: str
    itinerary: dict[str, Any]
    route_geojson: dict[str, Any]
    extracted_intent: dict[str, Any]
    follow_up_questions: list[str] = Field(default_factory=list)
    notice: Optional[str] = None
