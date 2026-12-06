"""Disease Information Centre endpoints (mounted under ``/api/diseases``)."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from ..ml.disease_info import get_disease_by_slug, list_disease_info
from ..schemas import DiseaseListOut, DiseaseOut, DiseaseSummaryOut

router = APIRouter(prefix="/diseases", tags=["diseases"])


@router.get("", response_model=DiseaseListOut)
def list_diseases() -> DiseaseListOut:
    """List every tomato-leaf condition the trained model can predict."""
    items = [
        DiseaseSummaryOut(
            slug=str(entry["slug"]),
            name=str(entry["name"]),
            display_name=str(entry["display_name"]),
            short_description=str(entry["short_description"]),
            reference_image=str(entry["reference_image"]),
            photo=entry.get("photo"),
        )
        for entry in list_disease_info()
    ]
    return DiseaseListOut(items=items)


@router.get("/{slug}", response_model=DiseaseOut)
def disease_detail(slug: str) -> DiseaseOut:
    """Return curated, farmer-friendly guidance for one disease slug."""
    entry = get_disease_by_slug(slug)
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Disease not found")
    return DiseaseOut.model_validate(entry)
