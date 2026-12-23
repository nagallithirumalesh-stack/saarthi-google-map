"""Authentication router: register, login, Firebase Google Sign-In, current user."""

import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_password_reset_token,
    get_current_user,
    hash_password,
    verify_password,
    verify_password_reset_token,
)
from app.models.preference import TravelPreference
from app.models.user import User
from app.schemas.auth import (
    FirebaseLoginRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _ensure_default_preferences(db: Session, user_id: int) -> None:
    existing = db.scalar(select(TravelPreference).where(TravelPreference.user_id == user_id))
    if existing is None:
        db.add(
            TravelPreference(
                user_id=user_id,
                budget_tier="moderate",
                interests=["scenic", "food", "culture"],
                travel_style="balanced",
                preferred_currency="INR",
            )
        )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)) -> TokenResponse:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=payload.email,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.flush()
    _ensure_default_preferences(db, user.id)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, extra_claims={"email": user.email})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(subject=user.id, extra_claims={"email": user.email})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/firebase", response_model=TokenResponse)
def firebase_login(payload: FirebaseLoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Verify a Firebase ID token (Google Sign-In) and issue a FastAPI JWT."""
    project_id = settings.FIREBASE_PROJECT_ID.strip()
    if not project_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Firebase authentication is not configured on the server (set FIREBASE_PROJECT_ID).",
        )

    try:
        claims = google_id_token.verify_firebase_token(
            payload.id_token,
            google_requests.Request(),
            audience=project_id,
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Firebase ID token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    email = str(claims.get("email", "")).strip().lower()
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Firebase token does not contain an email address.",
        )

    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        display_name = str(claims.get("name") or email.split("@")[0]).strip()[:120]
        if len(display_name) < 2:
            display_name = "Saarthi Traveler"
        user = User(
            email=email,
            full_name=display_name,
            password_hash=hash_password(secrets.token_urlsafe(32)),
        )
        db.add(user)
        db.flush()
        _ensure_default_preferences(db, user.id)
        db.commit()
        db.refresh(user)

    token = create_access_token(
        subject=user.id,
        extra_claims={"email": user.email, "provider": "firebase"},
    )
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> ForgotPasswordResponse:
    """Issue a short-lived signed password reset token (zero-cost email-free flow when configured)."""
    user = db.scalar(select(User).where(User.email == payload.email))
    reset_token = None
    if user is not None and settings.ALLOW_DEMO_RESET_TOKEN:
        reset_token = create_password_reset_token(user.id, user.email)

    return ForgotPasswordResponse(
        message="If an account exists for that email, a 15-minute reset token has been generated.",
        reset_token=reset_token,
        expires_in_minutes=15,
    )


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Verify a password reset JWT and securely update the user's bcrypt password hash."""
    try:
        user_id, email = verify_password_reset_token(payload.token)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token.",
        )

    user = db.get(User, user_id)
    if user is None or user.email != email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token.",
        )

    user.password_hash = hash_password(payload.new_password)
    db.add(user)
    db.commit()
    return {"message": "Password updated successfully. You can now sign in with your new password."}


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)
