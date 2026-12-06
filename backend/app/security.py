"""Password hashing (direct bcrypt) and JWT helpers (PyJWT, HS256)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt

from .config import settings

ALGORITHM = "HS256"


def _password_bytes(password: str) -> bytes:
    # bcrypt silently ignores bytes past index 72 in some versions and raises
    # in others; truncate consistently so hashing and verification agree.
    return password.encode("utf-8")[:72]


def hash_password(password: str) -> str:
    """Hash a plain-text password with a freshly generated bcrypt salt."""
    return bcrypt.hashpw(_password_bytes(password), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Return True when the password matches the stored bcrypt hash."""
    try:
        return bcrypt.checkpw(_password_bytes(plain_password), hashed_password.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(payload: dict[str, Any], expires_delta: timedelta | None = None) -> str:
    """Encode a JWT with an ``exp`` claim and the configured TTL."""
    if expires_delta is None:
        expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    now = datetime.now(timezone.utc)
    to_encode = dict(payload)
    to_encode.setdefault("iat", now)
    to_encode["exp"] = now + expires_delta
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT; raises jwt.InvalidTokenError on failure."""
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
