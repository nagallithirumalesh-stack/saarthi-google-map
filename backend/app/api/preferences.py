"""Travel preferences router: GET and PUT for current authenticated user."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.preference import TravelPreference
from app.models.user import User
from app.schemas.preference import PreferenceResponse, PreferenceUpdate

router = APIRouter(prefix="/api/preferences", tags=["Preferences"])


def _get_or_create_preference(db: Session, user_id: int) -> TravelPreference:
    pref = db.scalar(select(TravelPreference).where(TravelPreference.user_id == user_id))
    if pref is None:
        pref = TravelPreference(
            user_id=user_id,
            budget_tier="moderate",
            interests=["scenic", "food", "culture"],
            travel_style="balanced",
            preferred_currency="INR",
        )
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return pref


@router.get("", response_model=PreferenceResponse)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PreferenceResponse:
    pref = _get_or_create_preference(db, current_user.id)
    return PreferenceResponse.model_validate(pref)


@router.put("", response_model=PreferenceResponse)
def update_preferences(
    payload: PreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PreferenceResponse:
    pref = _get_or_create_preference(db, current_user.id)
    pref.budget_tier = payload.budget_tier
    pref.interests = payload.interests
    pref.travel_style = payload.travel_style
    pref.preferred_currency = payload.preferred_currency
    db.add(pref)
    db.commit()
    db.refresh(pref)
    return PreferenceResponse.model_validate(pref)
