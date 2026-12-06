"""CSV and summary-PDF report exports (mounted under ``/api/reports``)."""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import CurrentUser
from ..ml.disease_info import get_disease_info
from ..models import Analysis
from ..schemas import MEASUREMENT_NOTE
from ..services.pdf import build_summary_pdf
from .history import _parse_date

router = APIRouter(prefix="/reports", tags=["reports"])

_CSV_COLUMNS = [
    "id",
    "created_at",
    "status",
    "prediction",
    "confidence_percent",
    "severity",
    "affected_area",
    "health_score",
    "measurement_note",
    "image_url",
    "message",
]


def _filtered_rows(
    user_id: int,
    db: Session,
    search: str,
    disease: str,
    date_from: str | None,
    date_to: str | None,
) -> list[Analysis]:
    conditions: list[ColumnElement[bool]] = [Analysis.user_id == user_id]
    term = search.strip()
    if term:
        pattern = f"%{term}%"
        conditions.append(or_(Analysis.prediction.ilike(pattern), Analysis.message.ilike(pattern)))
    disease_term = disease.strip()
    if disease_term:
        conditions.append(Analysis.prediction.ilike(f"%{disease_term}%"))

    start = _parse_date(date_from, "date_from")
    end = _parse_date(date_to, "date_to")
    if start is not None:
        conditions.append(func.date(Analysis.created_at) >= start.isoformat())
    if end is not None:
        conditions.append(func.date(Analysis.created_at) <= end.isoformat())

    return list(
        db.scalars(
            select(Analysis)
            .where(*conditions)
            .order_by(Analysis.created_at.desc(), Analysis.id.desc())
        ).all()
    )


def _as_dict(row: Analysis) -> dict[str, Any]:
    return {
        "id": row.id,
        "created_at": row.created_at.isoformat() if row.created_at else "",
        "status": row.status,
        "prediction": row.prediction or "",
        "confidence": float(row.confidence or 0.0),
        "severity": row.severity or "Not Available",
        "affected_area": "Not Available",
        "health_score": "Not Available",
        "measurement_note": MEASUREMENT_NOTE,
        "image_url": row.image_url,
        "image_path": row.image_path,
        "message": row.message or "",
        "disease_info": get_disease_info(row.prediction),
    }


@router.get("/export.csv")
def export_csv(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
    search: str = Query(default=""),
    disease: str = Query(default=""),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
) -> Response:
    """Export the filtered analyses owned by the current farmer as CSV."""
    rows = _filtered_rows(current_user.id, db, search, disease, date_from, date_to)
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=_CSV_COLUMNS, extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        record = _as_dict(row)
        record["confidence_percent"] = f"{record['confidence'] * 100:.1f}"
        writer.writerow(record)

    filename = f"tomato-analyses-{datetime.now(timezone.utc):%Y%m%d}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/summary.pdf")
def summary_pdf(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
    search: str = Query(default=""),
    disease: str = Query(default=""),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
) -> Response:
    """Export a printable summary of the farmer's stored analyses."""
    rows = _filtered_rows(current_user.id, db, search, disease, date_from, date_to)
    try:
        pdf_bytes = build_summary_pdf(
            [_as_dict(row) for row in rows], farmer_name=current_user.name
        )
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="PDF generation is unavailable. Install reportlab on the server.",
        ) from exc
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="tomato-analysis-summary.pdf"'},
    )
