"""FastAPI application entry point."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from . import models  # noqa: F401 — registers ORM models on Base.metadata
from .config import settings
from .database import Base, engine
from .routers import (
    assistant,
    auth,
    contact,
    detect,
    diseases,
    farm,
    history,
    notifications,
    reports,
    settings as settings_router,
    stats,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Prepare the upload directory and (optionally) create tables at startup."""
    settings.upload_dir_path.mkdir(parents=True, exist_ok=True)
    if settings.AUTO_CREATE_TABLES:
        Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="TomatoCare AI",
    description=(
        "AI, CNN and image-processing API for tomato leaf disease detection only. "
        "Predictions are returned only by a real loaded model."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(detect.router, prefix="/api")
app.include_router(diseases.router, prefix="/api")
app.include_router(assistant.router, prefix="/api")
app.include_router(history.router, prefix="/api")
app.include_router(farm.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(settings_router.router, prefix="/api")
app.include_router(stats.router, prefix="/api")
app.include_router(contact.router, prefix="/api")

# check_dir=False: the directory is created in the lifespan above, while the
# app object itself must be importable even before that directory exists.
app.mount(
    "/uploads",
    StaticFiles(directory=str(settings.upload_dir_path), check_dir=False),
    name="uploads",
)


@app.get("/api/health", tags=["health"])
def health() -> dict[str, object]:
    """Liveness check that also reports whether a model is loaded."""
    from app.ml.model import is_model_available

    return {"status": "ok", "model_available": bool(is_model_available())}
