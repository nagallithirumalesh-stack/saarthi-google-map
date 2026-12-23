"""Saved trips CRUD router with strict server-side ownership enforcement."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.trip import Trip
from app.models.user import User
from app.schemas.trip import TripCreate, TripResponse, TripUpdate

router = APIRouter(prefix="/api/trips", tags=["Trips"])


def _get_owned_trip(db: Session, trip_id: int, current_user: User) -> Trip:
    trip = db.get(Trip, trip_id)
    if trip is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")
    if trip.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this trip.",
        )
    return trip


@router.get("", response_model=list[TripResponse])
def list_trips(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[TripResponse]:
    trips = db.scalars(
        select(Trip).where(Trip.user_id == current_user.id).order_by(Trip.updated_at.desc())
    ).all()
    return [TripResponse.model_validate(t) for t in trips]


@router.post("", response_model=TripResponse, status_code=status.HTTP_201_CREATED)
def create_trip(
    payload: TripCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TripResponse:
    trip = Trip(
        user_id=current_user.id,
        title=payload.title,
        origin=payload.origin,
        destination=payload.destination,
        duration_days=payload.duration_days,
        budget_estimate=payload.budget_estimate,
        is_demo_mode=payload.is_demo_mode,
        itinerary_json=payload.itinerary_json,
        route_geojson=payload.route_geojson,
    )
    db.add(trip)
    db.commit()
    db.refresh(trip)
    return TripResponse.model_validate(trip)


@router.get("/{trip_id}", response_model=TripResponse)
def get_trip(
    trip_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TripResponse:
    trip = _get_owned_trip(db, trip_id, current_user)
    return TripResponse.model_validate(trip)


@router.put("/{trip_id}", response_model=TripResponse)
def update_trip(
    trip_id: int,
    payload: TripUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TripResponse:
    trip = _get_owned_trip(db, trip_id, current_user)
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(trip, field, value)
    db.add(trip)
    db.commit()
    db.refresh(trip)
    return TripResponse.model_validate(trip)


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip(
    trip_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    trip = _get_owned_trip(db, trip_id, current_user)
    db.delete(trip)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
