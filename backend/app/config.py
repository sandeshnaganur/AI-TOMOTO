"""Application settings loaded from environment variables and ``backend/.env``."""

from __future__ import annotations

import json
import warnings
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
_DEV_SECRET_KEY = "dev-secret-key-change-me-in-production"


class Settings(BaseSettings):
    """Typed application configuration.

    Values are read from the process environment first, then from
    ``backend/.env``. See ``backend/.env.example`` for all available keys.
    """

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    DATABASE_URL: str = "mysql+pymysql://tomato:tomato@localhost:3306/tomato_ai"
    SECRET_KEY: str = _DEV_SECRET_KEY
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    REMEMBER_TOKEN_EXPIRE_MINUTES: int = 43200
    UPLOAD_DIR: str = "uploads"
    CONFIDENCE_THRESHOLD: float = 0.60
    MODEL_PATH: str = ""
    MODEL_INPUT_SIZE: int = 224
    # "0-1" (default) or "0-255", depending on how the model was trained.
    # Declared here so values from backend/.env are honoured locally as well as
    # when the variable is injected by Docker Compose.
    MODEL_INPUT_RANGE: str = "0-1"
    # "none" (default) or "efficientnet_v2" (x / 127.5 - 1 on 0-255 pixels).
    MODEL_PREPROCESS: str = "none"
    # Optional JSON file with the raw model's output class names in index order.
    # When supplied, all bundled tomato classes map to canonical names; anything
    # unsupported is reported as "uncertain" instead of being mislabelled.
    MODEL_RAW_CLASSES_FILE: str = ""
    LLM_API_KEY: str = ""
    LLM_BASE_URL: str = ""
    LLM_MODEL: str = ""

    AUTO_CREATE_TABLES: bool = False
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    # Local demo convenience: print the reset token to the server console.
    # Set to false in production and deliver the token through email/SMS instead.
    DEV_PRINT_RESET_TOKEN: bool = True

    @property
    def upload_dir_path(self) -> Path:
        """Absolute path of the upload directory (resolved against backend/)."""
        path = Path(self.UPLOAD_DIR).expanduser()
        return path if path.is_absolute() else BACKEND_DIR / path

    @property
    def model_raw_classes(self) -> list[str]:
        """Raw output class names of an external multi-class model, if configured."""
        raw = str(self.MODEL_RAW_CLASSES_FILE or "").strip()
        if not raw:
            return []
        path = Path(raw).expanduser()
        if not path.is_absolute():
            path = BACKEND_DIR / path
        try:
            names = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return []
        if not isinstance(names, list):
            return []
        return [str(name) for name in names]

    @property
    def cors_origins_list(self) -> list[str]:
        """CORS origins as a cleaned list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


settings = Settings()

if settings.SECRET_KEY == _DEV_SECRET_KEY:
    warnings.warn(
        "SECRET_KEY is using the development default. Set a strong, random value "
        "in .env before deploying.",
        RuntimeWarning,
        stacklevel=2,
    )
