"""Per-user dashboard statistics (mounted under ``/api``)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import CurrentUser
from ..models import Analysis
from ..schemas import AnalysisOut, DiseaseInfoOut, DistributionItem, PublicStatsOut, StatsOut

router = APIRouter(prefix="/stats", tags=["stats"])


def _disease_info(prediction: str | None) -> DiseaseInfoOut | None:
    """Read curated disease details from the knowledge base (never stored)."""
    if not prediction:
        return None

    try:
        from ..ml import disease_info as kb
    except ImportError:
        return None

    data: Any = None
    resolver = getattr(kb, "get_disease_info", None)
    if callable(resolver):
        try:
            data = resolver(prediction)
        except Exception:
            data = None

    if data is None:
        # Support knowledge bases that expose a plain mapping instead of a helper.
        for attr in ("DISEASE_INFO", "DISEASE_KNOWLEDGE", "KNOWLEDGE_BASE", "DISEASES", "DISEASE_DATA"):
            source = getattr(kb, attr, None)
            if not isinstance(source, dict):
                continue
            data = source.get(prediction)
            if data is None:
                for key, value in source.items():
                    if isinstance(key, str) and key.casefold() == prediction.casefold():
                        data = value
                        break
            if data is not None:
                break

    if data is None:
        return None
    if isinstance(data, DiseaseInfoOut):
        return data
    try:
        return DiseaseInfoOut.model_validate(data)
    except ValidationError:
        return None


def _to_out(row: Analysis) -> AnalysisOut:
    return AnalysisOut(
        id=row.id,
        created_at=row.created_at.isoformat() if row.created_at else "",
        status=row.status,
        prediction=row.prediction,
        confidence=float(row.confidence or 0.0),
        severity=row.severity,
        image_url=row.image_url,
        message=row.message,
        disease_info=_disease_info(row.prediction),
    )


@router.get("/public", response_model=PublicStatsOut)
def get_public_stats(db: Session = Depends(get_db)) -> PublicStatsOut:
    """Anonymous home-page totals; no user details are exposed."""
    total_scans = db.scalar(select(func.count(Analysis.id))) or 0
    healthy_leaves = (
        db.scalar(
            select(func.count(Analysis.id)).where(Analysis.status == "healthy")
        )
        or 0
    )
    detected_diseases = (
        db.scalar(
            select(func.count(func.distinct(Analysis.prediction))).where(
                Analysis.status == "diseased", Analysis.prediction.is_not(None)
            )
        )
        or 0
    )
    return PublicStatsOut(
        total_scans=total_scans,
        healthy_leaves=healthy_leaves,
        detected_diseases=detected_diseases,
    )


@router.get("", response_model=StatsOut)
def get_stats(current_user: CurrentUser, db: Session = Depends(get_db)) -> StatsOut:
    """Aggregate counts, distribution and the five latest analyses for the user."""
    uid = current_user.id

    total = db.scalar(select(func.count(Analysis.id)).where(Analysis.user_id == uid)) or 0
    healthy = (
        db.scalar(
            select(func.count(Analysis.id)).where(
                Analysis.user_id == uid, Analysis.status == "healthy"
            )
        )
        or 0
    )
    diseased = (
        db.scalar(
            select(func.count(Analysis.id)).where(
                Analysis.user_id == uid, Analysis.status == "diseased"
            )
        )
        or 0
    )
    uncertain = (
        db.scalar(
            select(func.count(Analysis.id)).where(
                Analysis.user_id == uid, Analysis.status == "uncertain"
            )
        )
        or 0
    )

    def percentage(part: int) -> float:
        return round(part / total * 100, 1) if total else 0.0

    distribution_rows = db.execute(
        select(Analysis.prediction, func.count(Analysis.id))
        .where(Analysis.user_id == uid, Analysis.prediction.is_not(None))
        .group_by(Analysis.prediction)
        .order_by(func.count(Analysis.id).desc(), Analysis.prediction.asc())
    ).all()
    distribution = [
        DistributionItem(name=name, count=count)
        for name, count in distribution_rows
        if count > 0
    ]

    recent_rows = db.scalars(
        select(Analysis)
        .where(Analysis.user_id == uid)
        .order_by(Analysis.created_at.desc(), Analysis.id.desc())
        .limit(5)
    ).all()

    return StatsOut(
        total=total,
        healthy=healthy,
        diseased=diseased,
        uncertain=uncertain,
        healthy_pct=percentage(healthy),
        diseased_pct=percentage(diseased),
        distribution=distribution,
        recent=[_to_out(row) for row in recent_rows],
    )
