"""Derived notifications for the current farmer (mounted under ``/api``)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import CurrentUser
from ..ml.model import is_model_available
from ..models import Analysis, FarmReading
from ..schemas import NotificationListOut, NotificationOut
from .farm import _alerts, _thresholds

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationListOut)
def list_notifications(
    current_user: CurrentUser, db: Session = Depends(get_db)
) -> NotificationListOut:
    """Build notifications from real stored data and real model availability."""
    uid = current_user.id
    items: list[NotificationOut] = []

    latest = db.scalar(
        select(FarmReading)
        .where(FarmReading.user_id == uid)
        .order_by(FarmReading.recorded_at.desc(), FarmReading.id.desc())
    )
    for alert in _alerts(latest, _thresholds(uid, db)):
        items.append(
            NotificationOut(
                id=alert.id,
                type="farm",
                title=alert.title,
                message=alert.message,
                created_at=alert.created_at,
                read=False,
            )
        )

    uncertain = db.scalars(
        select(Analysis)
        .where(Analysis.user_id == uid, Analysis.status == "uncertain")
        .order_by(Analysis.created_at.desc(), Analysis.id.desc())
        .limit(3)
    ).all()
    for row in uncertain:
        created = row.created_at.isoformat() if row.created_at else ""
        items.append(
            NotificationOut(
                id=f"analysis-{row.id}",
                type="analysis",
                title="Photo needs a retake",
                message=(
                    f"Analysis #{row.id} was uncertain. Upload a clearer, "
                    "well-lit single-leaf photo for a reliable result."
                ),
                created_at=created,
                read=False,
            )
        )

    if not is_model_available():
        items.append(
            NotificationOut(
                id="system-model",
                type="system",
                title="AI model unavailable",
                message=(
                    "Detection is disabled until a trained TensorFlow model is "
                    "configured. No predictions are being invented."
                ),
                created_at=datetime.now(timezone.utc).isoformat(),
                read=False,
            )
        )

    def sort_key(item: Any) -> str:
        return str(item.created_at)

    items.sort(key=sort_key, reverse=True)
    return NotificationListOut(items=items)
