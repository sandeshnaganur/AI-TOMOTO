"""Leaf image upload and detection endpoints (mounted under ``/api/detect``)."""

from __future__ import annotations

from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import CurrentUser
from ..ml.disease_info import get_disease_info
from ..ml.model import (
    InvalidImageError,
    ModelOutputError,
    ModelUnavailableError,
    get_model_status,
    predict_image,
)
from ..ml.preprocessing import MAX_IMAGE_BYTES
from ..models import Analysis
from ..schemas import AnalysisOut, DetectStatusOut, DiseaseInfoOut

router = APIRouter(prefix="/detect", tags=["detect"])

_ALLOWED_CONTENT_TYPES = {"image/jpeg": "jpg", "image/png": "png"}
_MODEL_UNAVAILABLE_DETAIL = {
    "code": "MODEL_UNAVAILABLE",
    "message": (
        "AI model is not configured. Ask the administrator to add a trained model file "
        "(see README)."
    ),
}


@router.get("/status", response_model=DetectStatusOut)
def detect_status() -> dict[str, object]:
    """Report model configuration without exposing any prediction logic."""
    return get_model_status()


@router.post("", response_model=AnalysisOut, status_code=status.HTTP_201_CREATED)
async def detect_disease(
    current_user: CurrentUser,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> AnalysisOut | JSONResponse:
    """Classify an uploaded leaf photo and persist the result for the user."""
    content_type = (file.content_type or "").strip().lower()
    if content_type not in _ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Upload a JPG, JPEG or PNG tomato leaf image.",
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The uploaded file is empty.")
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The image exceeds the 10 MB size limit.",
        )

    try:
        result = predict_image(data)
    except ModelUnavailableError:
        return JSONResponse(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, content={"detail": _MODEL_UNAVAILABLE_DETAIL})
    except (InvalidImageError, ModelOutputError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    filename = f"{uuid4().hex}.{_ALLOWED_CONTENT_TYPES[content_type]}"
    user_dir = settings.upload_dir_path / str(current_user.id)
    user_dir.mkdir(parents=True, exist_ok=True)
    image_path = user_dir / filename
    image_path.write_bytes(data)

    analysis = Analysis(
        user_id=current_user.id,
        status=result["status"],
        prediction=result["prediction"],
        confidence=float(result["confidence"]),
        # No validated lesion segmentation or measurement exists in this build.
        # Do not persist a severity value even if a custom model emits one.
        severity=None,
        image_url=f"/uploads/{current_user.id}/{filename}",
        image_path=str(image_path.resolve()),
        message=result["message"],
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)

    out = AnalysisOut.model_validate(analysis)
    if analysis.prediction is not None:
        info = get_disease_info(analysis.prediction)
        if info is not None:
            out.disease_info = DiseaseInfoOut.model_validate(info)
    return out
