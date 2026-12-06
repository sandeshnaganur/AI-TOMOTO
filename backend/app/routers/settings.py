"""Farmer preference endpoints (mounted under ``/api/settings``)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import CurrentUser
from ..models import UserSetting
from ..schemas import SettingsIn, SettingsOut

router = APIRouter(prefix="/settings", tags=["settings"])

_FIELDS = (
    "alert_temperature_high",
    "alert_temperature_low",
    "alert_humidity_high",
    "alert_soil_moisture_low",
    "alert_soil_ph_low",
    "alert_soil_ph_high",
    "email_alerts",
    "measurement_disclaimer_ack",
)


def _get_or_create(user_id: int, db: Session) -> UserSetting:
    row = db.scalar(select(UserSetting).where(UserSetting.user_id == user_id))
    if row is None:
        row = UserSetting(user_id=user_id)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


@router.get("", response_model=SettingsOut)
def get_settings(current_user: CurrentUser, db: Session = Depends(get_db)) -> SettingsOut:
    """Return the current farmer's alert thresholds and preferences."""
    return SettingsOut.model_validate(_get_or_create(current_user.id, db))


@router.put("", response_model=SettingsOut)
def update_settings(
    payload: SettingsIn,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> SettingsOut:
    """Validate and persist alert thresholds and preferences."""
    data = payload.model_dump()
    if data["alert_temperature_low"] >= data["alert_temperature_high"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Low temperature threshold must be below the high threshold.",
        )
    if data["alert_soil_ph_low"] >= data["alert_soil_ph_high"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Low soil pH threshold must be below the high threshold.",
        )

    row = _get_or_create(current_user.id, db)
    for field in _FIELDS:
        setattr(row, field, data[field])
    db.commit()
    db.refresh(row)
    return SettingsOut.model_validate(row)
