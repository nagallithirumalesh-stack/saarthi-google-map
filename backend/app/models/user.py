"""User ORM model."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.favorite import FavoritePlace
    from app.models.preference import TravelPreference
    from app.models.trip import Trip


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    preference: Mapped[Optional["TravelPreference"]] = relationship(
        "TravelPreference",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    trips: Mapped[List["Trip"]] = relationship(
        "Trip",
        back_populates="user",
        cascade="all, delete-orphan",
        order_by="Trip.created_at.desc()",
    )
    favorites: Mapped[List["FavoritePlace"]] = relationship(
        "FavoritePlace",
        back_populates="user",
        cascade="all, delete-orphan",
        order_by="FavoritePlace.created_at.desc()",
    )
