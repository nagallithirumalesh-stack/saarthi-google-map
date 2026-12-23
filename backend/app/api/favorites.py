"""Bookmarked/favorite places router with server-side ownership enforcement."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.favorite import FavoritePlace
from app.models.trip import Trip
from app.models.user import User
from app.schemas.favorite import FavoriteCreate, FavoriteResponse, FavoriteUpdate

router = APIRouter(prefix="/api/favorites", tags=["Favorites"])


def _get_owned_favorite(db: Session, favorite_id: int, current_user: User) -> FavoritePlace:
    favorite = db.get(FavoritePlace, favorite_id)
    if favorite is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Favorite place not found.",
        )
    if favorite.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this favorite place.",
        )
    return favorite


@router.get("", response_model=list[FavoriteResponse])
def list_favorites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[FavoriteResponse]:
    favorites = db.scalars(
        select(FavoritePlace)
        .where(FavoritePlace.user_id == current_user.id)
        .order_by(FavoritePlace.created_at.desc())
    ).all()
    return [FavoriteResponse.model_validate(fav) for fav in favorites]


@router.post("", response_model=FavoriteResponse, status_code=status.HTTP_201_CREATED)
def create_favorite(
    payload: FavoriteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FavoriteResponse:
    if payload.trip_id is not None:
        trip = db.get(Trip, payload.trip_id)
        if trip is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Referenced trip not found.",
            )
        if trip.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot link a favorite to another user's trip.",
            )

    favorite = FavoritePlace(
        user_id=current_user.id,
        trip_id=payload.trip_id,
        place_name=payload.place_name,
        category=payload.category,
        lat=payload.lat,
        lng=payload.lng,
        notes=payload.notes,
    )
    db.add(favorite)
    db.commit()
    db.refresh(favorite)
    return FavoriteResponse.model_validate(favorite)


@router.patch("/{favorite_id}", response_model=FavoriteResponse)
def update_favorite(
    favorite_id: int,
    payload: FavoriteUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FavoriteResponse:
    favorite = _get_owned_favorite(db, favorite_id, current_user)
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(favorite, field, value)
    db.add(favorite)
    db.commit()
    db.refresh(favorite)
    return FavoriteResponse.model_validate(favorite)


@router.delete("/{favorite_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_favorite(
    favorite_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    favorite = _get_owned_favorite(db, favorite_id, current_user)
    db.delete(favorite)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
