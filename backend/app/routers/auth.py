"""Authentication, profile and password endpoints (mounted under ``/api/auth``)."""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import CurrentUser
from ..models import PasswordResetToken, User, UserSetting
from ..schemas import (
    ChangePasswordIn,
    ForgotIn,
    LoginIn,
    LoginOut,
    MessageOut,
    ProfileUpdateIn,
    RegisterIn,
    ResetIn,
    UserOut,
)
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])

_RESET_TOKEN_TTL = timedelta(minutes=30)
_GENERIC_FORGOT_MESSAGE = (
    "If an account exists for that email, a password reset token has been sent."
)


def _utc(value: datetime) -> datetime:
    """Normalize datetimes returned by SQLite/MySQL for safe comparisons."""
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)


def _token_hash(token: str) -> str:
    """Store only a SHA-256 digest of a reset token, never the raw token."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _ensure_settings(user_id: int, db: Session) -> UserSetting:
    """Return (and lazily create) the preference row for a farmer."""
    row = db.scalar(select(UserSetting).where(UserSetting.user_id == user_id))
    if row is None:
        row = UserSetting(user_id=user_id)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, db: Session = Depends(get_db)) -> UserOut:
    """Create a new farmer account with a default settings row."""
    email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Email already registered"
        )

    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        phone=payload.phone,
        farm_location=payload.farm_location,
    )
    db.add(user)
    db.flush()  # obtain user.id before creating the one-to-one settings row
    db.add(UserSetting(user_id=user.id))
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.post("/login", response_model=LoginOut)
def login(payload: LoginIn, db: Session = Depends(get_db)) -> LoginOut:
    """Authenticate a farmer and issue a short- or long-lived bearer token."""
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    minutes = (
        settings.REMEMBER_TOKEN_EXPIRE_MINUTES
        if payload.remember
        else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    expires_delta = timedelta(minutes=minutes)
    token = create_access_token({"sub": str(user.id)}, expires_delta=expires_delta)
    return LoginOut(
        access_token=token,
        token_type="bearer",
        expires_in=int(expires_delta.total_seconds()),
        user=UserOut.model_validate(user),
    )


@router.get("/me", response_model=UserOut)
def me(current_user: CurrentUser) -> UserOut:
    """Return the currently authenticated farmer."""
    return UserOut.model_validate(current_user)


@router.post("/forgot-password", response_model=MessageOut)
def forgot_password(payload: ForgotIn, db: Session = Depends(get_db)) -> MessageOut:
    """Issue a single-use, hashed reset token with a 30-minute expiry.

    The HTTP response is identical whether or not the email exists, to avoid
    account enumeration. No email/SMS provider is configured; in local demo
    mode the token is printed to the server console. Set
    ``DEV_PRINT_RESET_TOKEN=false`` and add a delivery provider for production.
    """
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is not None:
        old_tokens = db.scalars(
            select(PasswordResetToken).where(PasswordResetToken.user_id == user.id)
        ).all()
        for old in old_tokens:
            db.delete(old)

        token = secrets.token_urlsafe(32)
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=_token_hash(token),
                expires_at=datetime.now(timezone.utc) + _RESET_TOKEN_TTL,
            )
        )
        db.commit()
        if settings.DEV_PRINT_RESET_TOKEN:
            print(f"[password-reset] token for {email}: {token}", flush=True)

    return MessageOut(message=_GENERIC_FORGOT_MESSAGE)


@router.post("/reset-password", response_model=MessageOut)
def reset_password(payload: ResetIn, db: Session = Depends(get_db)) -> MessageOut:
    """Set a new password using a valid, unexpired, unused reset token."""
    token_hash = _token_hash(payload.token.strip())
    row = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash))
    if row is None or row.used_at is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid reset token")

    if datetime.now(timezone.utc) > _utc(row.expires_at):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token expired")

    user = db.get(User, row.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid reset token")

    user.password_hash = hash_password(payload.new_password)
    row.used_at = datetime.now(timezone.utc)
    db.commit()
    return MessageOut(message="Password has been reset successfully.")


@router.put("/profile", response_model=UserOut)
def update_profile(
    payload: ProfileUpdateIn,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> UserOut:
    """Update profile fields for the current farmer."""
    for field, value in payload.model_dump(exclude_unset=True).items():
        if isinstance(value, str):
            value = value.strip()
            if field == "name" and not value:
                raise HTTPException(status_code=400, detail="Name cannot be empty.")
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/change-password", response_model=MessageOut)
def change_password(
    payload: ChangePasswordIn,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> MessageOut:
    """Change the password after verifying the current one."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect."
        )
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return MessageOut(message="Password changed successfully.")
