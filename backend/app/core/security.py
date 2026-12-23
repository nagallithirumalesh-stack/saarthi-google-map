"""Password hashing (bcrypt), JWT helpers (python-jose), and auth dependency."""

from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import bcrypt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db

bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    password_bytes = plain_password.encode("utf-8")[:72]
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password_bytes, salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against its bcrypt hash."""
    try:
        password_bytes = plain_password.encode("utf-8")[:72]
        return bcrypt.checkpw(password_bytes, password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(
    subject: str | int,
    extra_claims: Optional[dict[str, Any]] = None,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Create a signed JWT access token."""
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    payload: dict[str, Any] = {
        "sub": str(subject),
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token."""
    return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])


def create_password_reset_token(user_id: int, email: str) -> str:
    """Create a short-lived (15 min) signed JWT strictly scoped to password reset."""
    return create_access_token(
        subject=user_id,
        extra_claims={"email": email, "purpose": "password_reset"},
        expires_delta=timedelta(minutes=15),
    )


def verify_password_reset_token(token: str) -> tuple[int, str]:
    """Validate a password-reset JWT and return (user_id, email)."""
    try:
        payload = decode_access_token(token)
        if payload.get("purpose") != "password_reset":
            raise ValueError("Invalid token purpose.")
        user_id = int(payload["sub"])
        email = str(payload.get("email", "")).strip().lower()
        if not email:
            raise ValueError("Missing email claim.")
        return user_id, email
    except (JWTError, KeyError, ValueError, TypeError) as exc:
        raise ValueError("Invalid or expired password reset token.") from exc


def _get_or_create_guest_user(db: Session):
    """Return the default public guest User so the app works immediately without login."""
    import secrets
    from sqlalchemy import select
    from app.models.preference import TravelPreference
    from app.models.user import User

    guest_email = "traveler@saarthi.app"
    user = db.scalar(select(User).where(User.email == guest_email))
    if user is None:
        user = User(
            email=guest_email,
            full_name="Saarthi Traveler",
            password_hash=hash_password(secrets.token_urlsafe(24)),
        )
        db.add(user)
        db.flush()
        db.add(
            TravelPreference(
                user_id=user.id,
                budget_tier="moderate",
                interests=["scenic", "food", "culture"],
                travel_style="balanced",
                preferred_currency="INR",
            )
        )
        db.commit()
        db.refresh(user)
    return user


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    """FastAPI dependency returning the authenticated User, or guest User when REQUIRE_AUTH=False."""
    from app.models.user import User

    auth_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate authentication credentials.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None or credentials.scheme.lower() != "bearer":
        if not settings.REQUIRE_AUTH:
            return _get_or_create_guest_user(db)
        raise auth_exception

    try:
        payload = decode_access_token(credentials.credentials)
        sub = payload.get("sub")
        if sub is None:
            raise auth_exception
        user_id = int(sub)
    except (JWTError, ValueError, TypeError):
        raise auth_exception

    user = db.get(User, user_id)
    if user is None:
        raise auth_exception
    return user
