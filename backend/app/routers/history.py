"""Per-user analysis history, detail, deletion and PDF export endpoints."""

from __future__ import annotations

import logging
from datetime import date
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import CurrentUser
from ..ml.disease_info import get_disease_info
from ..models import Analysis
from ..schemas import AnalysisOut, DiseaseInfoOut, HistoryListOut, MessageOut
from ..services.pdf import build_analysis_pdf

router = APIRouter(prefix="/history", tags=["history"])
logger = logging.getLogger(__name__)


def _parse_date(value: str | None, field: str) -> date | None:
    if value is None or not value.strip():
        return None
    try:
        return date.fromisoformat(value.strip())
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {field}. Use the ISO format YYYY-MM-DD.",
        ) from exc


def _owned_analysis(analysis_id: int, user_id: int, db: Session) -> Analysis:
    """Fetch an analysis only when it belongs to the current user."""
    analysis = db.get(Analysis, analysis_id)
    if analysis is None or analysis.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")
    return analysis


def _to_out(row: Analysis) -> AnalysisOut:
    out = AnalysisOut.model_validate(row)
    info = get_disease_info(row.prediction)
    if info is not None:
        out.disease_info = DiseaseInfoOut.model_validate(info)
    return out


def _safe_unlink(image_path: str | None) -> None:
    """Delete an uploaded image only if it really lives under the upload root."""
    if not image_path:
        return
    try:
        root = settings.upload_dir_path.resolve()
        path = Path(image_path).resolve()
        if path.is_file() and path.is_relative_to(root):
            path.unlink()
    except (OSError, ValueError):
        logger.warning("Could not remove upload file: %s", image_path, exc_info=True)


@router.get("", response_model=HistoryListOut)
def list_history(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
    search: str = Query(default=""),
    disease: str = Query(default=""),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
) -> HistoryListOut:
    """List the user's analyses with optional text, disease and date filters."""
    start = _parse_date(date_from, "date_from")
    end = _parse_date(date_to, "date_to")

    conditions: list[ColumnElement[bool]] = [Analysis.user_id == current_user.id]

    term = search.strip()
    if term:
        pattern = f"%{term}%"
        conditions.append(or_(Analysis.prediction.ilike(pattern), Analysis.message.ilike(pattern)))

    disease_term = disease.strip()
    if disease_term:
        conditions.append(Analysis.prediction.ilike(f"%{disease_term}%"))

    if start is not None:
        conditions.append(func.date(Analysis.created_at) >= start.isoformat())
    if end is not None:
        conditions.append(func.date(Analysis.created_at) <= end.isoformat())

    total = db.scalar(select(func.count(Analysis.id)).where(*conditions)) or 0
    rows = db.scalars(
        select(Analysis)
        .where(*conditions)
        .order_by(Analysis.created_at.desc(), Analysis.id.desc())
        .offset(skip)
        .limit(limit)
    ).all()

    return HistoryListOut(
        items=[_to_out(row) for row in rows],
        total=int(total),
        page=skip // limit + 1,
        page_size=limit,
    )


@router.get("/{analysis_id}/pdf")
def analysis_pdf(
    analysis_id: int,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> Response:
    """Download a printable report for one of the user's analyses."""
    analysis = _owned_analysis(analysis_id, current_user.id, db)
    try:
        pdf_bytes = build_analysis_pdf(
            analysis,
            disease_info=get_disease_info(analysis.prediction),
            farmer_name=current_user.name,
        )
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="PDF generation is unavailable. Install reportlab on the server.",
        ) from exc
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="tomato-analysis-{analysis_id}.pdf"'},
    )


@router.get("/{analysis_id}", response_model=AnalysisOut)
def analysis_detail(
    analysis_id: int,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> AnalysisOut:
    """Return one analysis, enriched with curated disease information."""
    return _to_out(_owned_analysis(analysis_id, current_user.id, db))


@router.delete("/{analysis_id}", response_model=MessageOut)
def delete_analysis(
    analysis_id: int,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> MessageOut:
    """Delete an analysis and its stored image (ownership enforced)."""
    analysis = _owned_analysis(analysis_id, current_user.id, db)
    image_path = analysis.image_path

    db.delete(analysis)
    db.commit()
    _safe_unlink(image_path)

    return MessageOut(message="Analysis deleted successfully.")
