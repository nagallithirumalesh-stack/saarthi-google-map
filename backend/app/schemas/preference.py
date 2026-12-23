"""Pydantic v2 schemas for user travel preferences."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

BudgetTier = Literal["budget", "moderate", "comfort", "luxury"]
TravelStyle = Literal["relaxed", "balanced", "fast-paced", "adventure", "family", "cultural"]


class PreferenceUpdate(BaseModel):
    budget_tier: BudgetTier = "moderate"
    interests: list[str] = Field(default_factory=list, max_length=20)
    travel_style: TravelStyle = "balanced"
    preferred_currency: str = Field(default="INR", min_length=3, max_length=10)

    @field_validator("interests")
    @classmethod
    def clean_interests(cls, values: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for item in values:
            val = item.strip()
            if val and val.lower() not in seen:
                seen.add(val.lower())
                cleaned.append(val[:50])
        return cleaned

    @field_validator("preferred_currency")
    @classmethod
    def uppercase_currency(cls, value: str) -> str:
        return value.strip().upper()


class PreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    budget_tier: str
    interests: list[str]
    travel_style: str
    preferred_currency: str
    updated_at: datetime
