"""Public contact form and project information endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import ContactMessage
from ..schemas import ContactInfoOut, ContactIn, MessageOut

router = APIRouter(prefix="/contact", tags=["contact"])


@router.post("", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
def send_contact_message(payload: ContactIn, db: Session = Depends(get_db)) -> MessageOut:
    """Persist a message submitted from the public contact form."""
    message = ContactMessage(
        name=payload.name.strip(),
        email=payload.email.strip().lower(),
        phone=payload.phone,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
    )
    db.add(message)
    db.commit()
    return MessageOut(message="Thank you for your message. We will get back to you soon.")


@router.get("/info", response_model=ContactInfoOut)
def contact_info() -> ContactInfoOut:
    """Return college/project details.

    The email, social links and team entries are placeholders — replace them
    with real details before deployment.
    """
    return ContactInfoOut(
        college="APS College of Engineering, Bengaluru",
        department="Computer Science and Engineering",
        project_title="Tomato Leaf Disease Prediction Using AI",
        description=(
            "A research project that helps farmers identify tomato leaf diseases "
            "from photographs using AI, and provides practical guidance for care "
            "and treatment."
        ),
        email="tomato-ai@apscollege.edu.in",
        social={
            "github": "https://github.com/",
            "linkedin": "https://www.linkedin.com/",
        },
        team=[
            {"name": "Student Project Lead", "role": "Project Lead"},
            {"name": "Student ML Engineer", "role": "ML Engineer"},
            {"name": "Student Frontend Developer", "role": "Frontend Developer"},
        ],
    )
