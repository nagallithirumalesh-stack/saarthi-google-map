"""Pydantic v2 schemas for favorite/bookmarked places."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class FavoriteCreate(BaseModel):
    trip_id: Optional[int] = Field(default=None, gt=0)
    place_name: str = Field(..., min_length=2, max_length=200)
    category: str = Field(default="attraction", min_length=2, max_length=80)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lng: float = Field(..., ge=-180.0, le=180.0)
    notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("place_name", "category")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Field must contain at least 2 non-whitespace characters.")
        return cleaned


class FavoriteUpdate(BaseModel):
    notes: Optional[str] = Field(default=None, max_length=1000)
    category: Optional[str] = Field(default=None, min_length=2, max_length=80)


class FavoriteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    trip_id: Optional[int] = None
    place_name: str
    category: str
    lat: float
    lng: float
    notes: Optional[str] = None
    created_at: datetime
