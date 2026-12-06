"""Assistant chat endpoints (mounted under ``/api/assistant``)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import CurrentUser
from ..models import Analysis, ChatMessage
from ..schemas import ChatIn, ChatOut
from ..services import assistant_kb

router = APIRouter(prefix="/assistant", tags=["assistant"])


@router.post("/chat", response_model=ChatOut)
def chat(
    payload: ChatIn,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> ChatOut:
    """Answer a question, grounded in the user's latest or selected analysis."""
    message = str(payload.message or "").strip()
    if not message:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Message cannot be empty.")
    if len(message) > 1000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message must be 1000 characters or fewer.",
        )

    analysis: Analysis | None = None
    if payload.analysis_id is not None:
        analysis = db.get(Analysis, payload.analysis_id)
        if analysis is None or analysis.user_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")
    else:
        # Automatically use the most recent analysis so "explain my last result"
        # works without the client having to look up an id first.
        analysis = db.scalars(
            select(Analysis)
            .where(Analysis.user_id == current_user.id)
            .order_by(Analysis.created_at.desc(), Analysis.id.desc())
            .limit(1)
        ).first()

    reply, suggestions = assistant_kb.answer(message, analysis)
    analysis_id = analysis.id if analysis is not None else None

    user_message = ChatMessage(
        user_id=current_user.id,
        role="user",
        content=message,
        suggestions=[],
        analysis_id=analysis_id,
    )
    assistant_message = ChatMessage(
        user_id=current_user.id,
        role="assistant",
        content=reply,
        suggestions=list(suggestions),
        analysis_id=analysis_id,
    )
    db.add_all([user_message, assistant_message])
    db.commit()
    db.refresh(assistant_message)
    return ChatOut.model_validate(assistant_message)


@router.get("/history", response_model=dict[str, list[ChatOut]])
def chat_history(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
    limit: int = Query(default=50, ge=1, le=200),
) -> dict[str, list[ChatOut]]:
    """Return the latest chat turns, oldest first, for the current user."""
    latest_ids = db.scalars(
        select(ChatMessage.id)
        .where(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(limit)
    ).all()
    if not latest_ids:
        return {"items": []}

    rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.id.in_(latest_ids))
        .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
    ).all()
    return {"items": [ChatOut.model_validate(row) for row in rows]}
