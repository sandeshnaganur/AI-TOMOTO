"""Farm monitoring endpoints for clearly-labelled manual/sample observations.

This project has NO physical IoT sensors. Every row carries a ``source`` of
``manual`` or ``sample`` and the UI labels it as such. A future sensor gateway
can add another validated source without changing the database schema.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import CurrentUser
from ..models import FarmReading, UserSetting
from ..schemas import (
    FarmAlertOut,
    FarmAverageOut,
    FarmReadingIn,
    FarmReadingListOut,
    FarmReadingOut,
    FarmSummaryOut,
    MessageOut,
)

router = APIRouter(prefix="/farm", tags=["farm"])

DISCLAIMER = (
    "No physical IoT sensors are connected. Values below are MANUAL / SAMPLE DATA "
    "- NOT LIVE SENSOR READINGS."
)

# Fixed, deliberately labelled demonstration values. They are inserted only
# when the farmer clicks "Load sample data"; they are never generated per request.
_SAMPLE_VALUES = [
    (32.0, 68.0, 42.0, 6.4, 0.0, "Sample entry - dry morning, no rain."),
    (33.5, 71.0, 39.0, 6.3, 0.0, "Sample entry - warm and dry."),
    (29.0, 82.0, 55.0, 6.2, 4.2, "Sample entry - light rain recorded."),
    (27.5, 88.0, 61.0, 6.1, 12.6, "Sample entry - wet day, humidity high."),
    (30.0, 76.0, 48.0, 6.3, 1.1, "Sample entry - conditions improving."),
    (34.0, 64.0, 35.0, 6.5, 0.0, "Sample entry - hot afternoon."),
    (31.0, 73.0, 44.0, 6.4, 0.0, "Sample entry - typical field conditions."),
]


def _utc(value: datetime) -> datetime:
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)


def _parse_recorded_at(value: str | None) -> datetime:
    if not value or not value.strip():
        return datetime.now(timezone.utc)
    try:
        parsed = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="recorded_at must be an ISO 8601 date/time.",
        ) from exc
    return parsed if parsed.tzinfo is not None else parsed.replace(tzinfo=timezone.utc)


def _thresholds(user_id: int, db: Session) -> UserSetting:
    row = db.scalar(select(UserSetting).where(UserSetting.user_id == user_id))
    if row is None:
        row = UserSetting(user_id=user_id)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def _threshold_dict(row: UserSetting) -> dict[str, float]:
    return {
        "alert_temperature_high": float(row.alert_temperature_high),
        "alert_temperature_low": float(row.alert_temperature_low),
        "alert_humidity_high": float(row.alert_humidity_high),
        "alert_soil_moisture_low": float(row.alert_soil_moisture_low),
        "alert_soil_ph_low": float(row.alert_soil_ph_low),
        "alert_soil_ph_high": float(row.alert_soil_ph_high),
    }


def _alerts(latest: FarmReading | None, thresholds: UserSetting) -> list[FarmAlertOut]:
    """Derive alerts from the latest stored reading and farmer thresholds."""
    if latest is None:
        return []

    found: list[FarmAlertOut] = []
    created = _utc(latest.recorded_at).isoformat()

    def add(condition: bool, title: str, message: str) -> None:
        if condition:
            found.append(
                FarmAlertOut(
                    id=f"farm-{latest.id}-{len(found) + 1}",
                    level="warning",
                    title=title,
                    message=message,
                    created_at=created,
                )
            )

    add(
        latest.temperature > thresholds.alert_temperature_high,
        "High temperature",
        f"Latest manual/sample temperature is {latest.temperature:.1f} °C, above "
        f"{thresholds.alert_temperature_high:.1f} °C. Check irrigation and shade.",
    )
    add(
        latest.temperature < thresholds.alert_temperature_low,
        "Low temperature",
        f"Latest manual/sample temperature is {latest.temperature:.1f} °C, below "
        f"{thresholds.alert_temperature_low:.1f} °C. Protect young plants.",
    )
    add(
        latest.humidity > thresholds.alert_humidity_high,
        "High humidity",
        f"Latest manual/sample humidity is {latest.humidity:.1f}%, above "
        f"{thresholds.alert_humidity_high:.1f}%. Improve airflow to reduce fungal risk.",
    )
    add(
        latest.soil_moisture < thresholds.alert_soil_moisture_low,
        "Low soil moisture",
        f"Latest manual/sample soil moisture is {latest.soil_moisture:.1f}%, below "
        f"{thresholds.alert_soil_moisture_low:.1f}%. Consider irrigation.",
    )
    add(
        latest.soil_ph < thresholds.alert_soil_ph_low,
        "Low soil pH",
        f"Latest manual/sample soil pH is {latest.soil_ph:.1f}, below "
        f"{thresholds.alert_soil_ph_low:.1f}. Test soil before amending.",
    )
    add(
        latest.soil_ph > thresholds.alert_soil_ph_high,
        "High soil pH",
        f"Latest manual/sample soil pH is {latest.soil_ph:.1f}, above "
        f"{thresholds.alert_soil_ph_high:.1f}. Test soil before amending.",
    )

    if not found:
        found.append(
            FarmAlertOut(
                id=f"farm-{latest.id}-ok",
                level="info",
                title="Latest entry within configured ranges",
                message="No unusual values in the latest manual/sample entry.",
                created_at=created,
            )
        )
    return found


@router.get("/summary", response_model=FarmSummaryOut)
def farm_summary(current_user: CurrentUser, db: Session = Depends(get_db)) -> FarmSummaryOut:
    """Latest entry, averages and deterministic alerts for the current farmer."""
    uid = current_user.id
    thresholds = _thresholds(uid, db)

    count = int(db.scalar(select(func.count(FarmReading.id)).where(FarmReading.user_id == uid)) or 0)
    latest = db.scalar(
        select(FarmReading)
        .where(FarmReading.user_id == uid)
        .order_by(FarmReading.recorded_at.desc(), FarmReading.id.desc())
    )
    averages = None
    if count:
        avg = db.execute(
            select(
                func.avg(FarmReading.temperature),
                func.avg(FarmReading.humidity),
                func.avg(FarmReading.soil_moisture),
                func.avg(FarmReading.soil_ph),
                func.avg(FarmReading.rainfall),
            ).where(FarmReading.user_id == uid)
        ).one()
        averages = FarmAverageOut(
            temperature=round(float(avg[0]), 1) if avg[0] is not None else None,
            humidity=round(float(avg[1]), 1) if avg[1] is not None else None,
            soil_moisture=round(float(avg[2]), 1) if avg[2] is not None else None,
            soil_ph=round(float(avg[3]), 2) if avg[3] is not None else None,
            rainfall=round(float(avg[4]), 1) if avg[4] is not None else None,
        )

    return FarmSummaryOut(
        latest=FarmReadingOut.model_validate(latest) if latest is not None else None,
        averages=averages,
        alerts=_alerts(latest, thresholds),
        thresholds=_threshold_dict(thresholds),
        disclaimer=DISCLAIMER,
        reading_count=count,
    )


@router.get("/readings", response_model=FarmReadingListOut)
def list_readings(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
    limit: int = Query(default=50, ge=1, le=200),
) -> FarmReadingListOut:
    """Return the farmer's stored observations, newest first."""
    rows = db.scalars(
        select(FarmReading)
        .where(FarmReading.user_id == current_user.id)
        .order_by(FarmReading.recorded_at.desc(), FarmReading.id.desc())
        .limit(limit)
    ).all()
    return FarmReadingListOut(items=[FarmReadingOut.model_validate(row) for row in rows])


@router.post("/readings", response_model=FarmReadingOut, status_code=status.HTTP_201_CREATED)
def create_reading(
    payload: FarmReadingIn,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> FarmReadingOut:
    """Store one manual or clearly-labelled sample observation."""
    row = FarmReading(
        user_id=current_user.id,
        source=payload.source,
        recorded_at=_parse_recorded_at(payload.recorded_at),
        temperature=float(payload.temperature),
        humidity=float(payload.humidity),
        soil_moisture=float(payload.soil_moisture),
        soil_ph=float(payload.soil_ph),
        rainfall=float(payload.rainfall),
        notes=(payload.notes or "").strip() or None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return FarmReadingOut.model_validate(row)


@router.post("/sample", response_model=FarmReadingListOut, status_code=status.HTTP_201_CREATED)
def load_sample_readings(
    current_user: CurrentUser, db: Session = Depends(get_db)
) -> FarmReadingListOut:
    """Replace sample rows with a fixed seven-day demo series (never live data)."""
    existing = db.scalars(
        select(FarmReading).where(
            FarmReading.user_id == current_user.id, FarmReading.source == "sample"
        )
    ).all()
    for row in existing:
        db.delete(row)

    now = datetime.now(timezone.utc)
    created: list[FarmReading] = []
    for offset, (temp, humidity, moisture, ph, rain, note) in enumerate(reversed(_SAMPLE_VALUES)):
        row = FarmReading(
            user_id=current_user.id,
            source="sample",
            recorded_at=now - timedelta(days=6 - offset),
            temperature=temp,
            humidity=humidity,
            soil_moisture=moisture,
            soil_ph=ph,
            rainfall=rain,
            notes=note,
        )
        db.add(row)
        created.append(row)
    db.commit()
    for row in created:
        db.refresh(row)
    return FarmReadingListOut(items=[FarmReadingOut.model_validate(row) for row in created])


@router.delete("/readings/{reading_id}", response_model=MessageOut)
def delete_reading(
    reading_id: int,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> MessageOut:
    """Delete one observation owned by the current farmer."""
    row = db.get(FarmReading, reading_id)
    if row is None or row.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reading not found")
    db.delete(row)
    db.commit()
    return MessageOut(message="Farm reading deleted successfully.")
