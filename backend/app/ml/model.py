"""Lazy, thread-safe TensorFlow/Keras model wrapper.

The API must boot successfully when TensorFlow is not installed and when no
model file is configured. Loading is deferred until the first prediction (or
status check); a failed load is logged and leaves the model permanently
unavailable for this process instead of crashing the app.

Prediction rules (contract):
  * Ten tomato-leaf classes in the exact order below. Anything else is a
    ModelOutputError.
  * Below CONFIDENCE_THRESHOLD the result is "uncertain" and NO disease name is
    returned. An OpenCV vegetation/texture check and the model's own confidence
    jointly guard against other leaves, objects and blurry photos; those also
    return "uncertain" with no disease name.
  * Severity is used ONLY when the model explicitly provides a second output or
    a dict entry whose key contains "severity". It is never inferred or invented.
"""

from __future__ import annotations

import logging
import os
import threading
from pathlib import Path
from typing import Any

import numpy as np

from ..config import BACKEND_DIR, settings
from .preprocessing import (
    InvalidImageError,
    has_leaf_like_texture,
    preprocess_for_model,
    validate_image_bytes,
)

# TensorFlow is an optional dependency (requirements-model.txt).
try:
    import tensorflow as tf  # type: ignore[import-not-found]
except ImportError:  # pragma: no cover - exercised only without TensorFlow
    tf = None  # type: ignore[assignment]

logger = logging.getLogger(__name__)

# Exact mapping from model output index -> label for a custom 10-class model.
# Folder names must match this alphabetical order. Do not reorder.
MODEL_CLASSES: tuple[str, ...] = (
    "Bacterial Spot",
    "Early Blight",
    "Healthy",
    "Late Blight",
    "Leaf Mold",
    "Mosaic Virus",
    "Septoria Leaf Spot",
    "Spider Mites",
    "Target Spot",
    "Yellow Leaf Curl Virus",
)

# The bundled EfficientNetV2B0 checkpoint outputs PlantVillage-style raw names.
# Map every raw class to a canonical name; no raw class is silently relabelled.
RAW_NAME_ALIASES: dict[str, str] = {
    "tomatobacterialspot": "Bacterial Spot",
    "tomatoearlyblight": "Early Blight",
    "tomatolateblight": "Late Blight",
    "tomatoleafmold": "Leaf Mold",
    "tomatoseptorialeafspot": "Septoria Leaf Spot",
    "tomatospidermitestwospottedspidermite": "Spider Mites",
    "tomatotargetspot": "Target Spot",
    "tomatotomatoyellowleafcurlvirus": "Yellow Leaf Curl Virus",
    "tomatotomatomosaicvirus": "Mosaic Virus",
    "tomatohealthy": "Healthy",
}

UNCERTAIN_MESSAGE = (
    "This image was not recognized as a tomato leaf with enough confidence. "
    "No disease name will be shown rather than guessing. Please upload another "
    "clear, well-lit photo of a single tomato leaf."
)

OUT_OF_SCOPE_MESSAGE = (
    "This image does not clearly match a tomato leaf condition this app supports. "
    "No disease name will be shown rather than guessing. Please upload another clear "
    "photo of a single tomato leaf, or consult a local agriculture expert."
)

NOT_TOMATO_LEAF_MESSAGE = (
    "Please upload a valid tomato leaf image. No disease name will be shown rather "
    "than guessing. Take a clear, close-up photo of a single tomato leaf."
)

__all__ = [
    "MODEL_CLASSES",
    "RAW_NAME_ALIASES",
    "UNCERTAIN_MESSAGE",
    "OUT_OF_SCOPE_MESSAGE",
    "NOT_TOMATO_LEAF_MESSAGE",
    "InvalidImageError",
    "ModelOutputError",
    "ModelUnavailableError",
    "get_model_status",
    "is_model_available",
    "predict_image",
]


class ModelUnavailableError(RuntimeError):
    """No trained model could be loaded; predictions must not be fabricated."""


class ModelOutputError(ValueError):
    """The loaded model returned output that cannot be interpreted safely."""


# Thread-safe singleton state. The lock is held for the whole (one-time) load.
_lock = threading.Lock()
_model: Any = None
_load_attempted = False
_load_error: str | None = None


def _configured_input_range() -> str:
    """Read MODEL_INPUT_RANGE from settings when present, else the environment.

    ``Settings`` currently ignores extra environment keys, so ``os.getenv`` is
    the reliable source until that field is added to config.py.
    """
    value = getattr(settings, "MODEL_INPUT_RANGE", None) or os.getenv("MODEL_INPUT_RANGE", "0-1")
    return str(value).strip().lower()


def _normalize_class_name(name: str) -> str:
    """Lowercase and strip punctuation for class-name matching."""
    return "".join(character for character in name.casefold() if character.isalnum())


def _canonical_from_raw(raw_name: str) -> str | None:
    """Map a raw model class name onto one of our ten canonical classes."""
    normalized = _normalize_class_name(raw_name)
    mapped = RAW_NAME_ALIASES.get(normalized)
    if mapped is not None:
        return mapped

    # Fallback for custom raw files: strip repeated "tomato" prefixes and match
    # a canonical name exactly. Never return a near or invented label.
    candidate = normalized
    while candidate.startswith("tomato"):
        candidate = candidate[len("tomato") :]
    for canonical in MODEL_CLASSES:
        if candidate == _normalize_class_name(canonical):
            return canonical
    return None


def _raw_class_mapping() -> list[str | None]:
    """Return the canonical class (or ``None`` when unsupported) per raw index."""
    return [_canonical_from_raw(name) for name in settings.model_raw_classes]


def _resolve_model_path() -> Path | None:
    raw = str(getattr(settings, "MODEL_PATH", "") or "").strip()
    if not raw:
        return None
    path = Path(raw).expanduser()
    # Accept paths relative to backend/ (e.g. "models/tomato_model.keras").
    return path if path.is_absolute() else BACKEND_DIR / path


def _load_model() -> Any:
    """Return the singleton model, loading it at most once; never raises."""
    global _model, _load_attempted, _load_error

    with _lock:
        if _load_attempted:
            return _model

        _load_attempted = True  # one attempt only: persist failures
        path = _resolve_model_path()
        if path is None:
            _load_error = "MODEL_PATH is not configured"
            logger.warning("No AI model configured (MODEL_PATH is empty).")
            return None
        if not path.exists():
            _load_error = f"Model file not found: {path}"
            logger.error("Configured model does not exist: %s", path)
            return None
        if tf is None:
            _load_error = "TensorFlow is not installed"
            logger.warning("TensorFlow is not installed; cannot load model from %s", path)
            return None

        try:
            # compile=False avoids requiring custom loss/metric objects at load
            # time. Works for .keras, .h5 and SavedModel directories.
            _model = tf.keras.models.load_model(str(path), compile=False)
            logger.info("Loaded tomato leaf model from %s", path)
        except Exception:
            _load_error = f"Failed to load model from {path}"
            logger.exception("Failed to load tomato leaf model from %s", path)
            _model = None

        return _model


def is_model_available() -> bool:
    """True only when a real trained model has been loaded."""
    return _load_model() is not None


def get_model_status() -> dict[str, Any]:
    """Return the payload for ``DetectStatusOut``."""
    available = is_model_available()
    path = _resolve_model_path()
    return {
        "model_available": available,
        "model_name": (path.stem or path.name) if (available and path is not None) else None,
        "classes": list(MODEL_CLASSES),
        "confidence_threshold": float(settings.CONFIDENCE_THRESHOLD),
        "input_size": int(settings.MODEL_INPUT_SIZE) if available else None,
    }


def _invoke_model(model: Any, batch: np.ndarray) -> Any:
    """Call the model and return raw outputs without assuming a Keras version."""
    predict = getattr(model, "predict", None)
    if callable(predict):
        try:
            return predict(batch, verbose=0)
        except TypeError:
            return predict(batch)

    result = model(batch, training=False)
    return result.numpy() if hasattr(result, "numpy") else result


def _severity_text(value: Any) -> str | None:
    """Convert an explicit severity output to a short string, if meaningful."""
    if value is None:
        return None
    try:
        arr = np.asarray(value)
        # One-hot severity encodings carry no label mapping, so do not guess.
        if arr.size > 1 and np.issubdtype(arr.dtype, np.number):
            flat = arr.reshape(-1)
            if np.all(np.isin(flat, [0, 1])) and int(flat.sum()) == 1:
                return None
        item = arr.item() if arr.ndim == 0 else arr.reshape(-1)[0].item() if arr.size else None
    except Exception:
        item = value

    if item is None:
        return None
    if isinstance(item, bytes):
        text = item.decode("utf-8", errors="replace")
    else:
        text = str(item)
    text = text.strip()
    return text[:40] if text else None


def _parse_outputs(raw: Any, expected_size: int | None = None) -> tuple[np.ndarray, str | None]:
    """Extract class scores and an optional explicit severity value."""
    severity: str | None = None
    class_source = raw

    if isinstance(raw, dict):
        for key, value in raw.items():
            if "severity" in str(key).casefold():
                severity = _severity_text(value)
                break
        for key, value in raw.items():
            if "severity" in str(key).casefold():
                continue
            class_source = value
            break
    elif isinstance(raw, (list, tuple)):
        if not raw:
            raise ModelOutputError("The model returned no outputs.")
        class_source = raw[0]
        if len(raw) > 1:
            severity = _severity_text(raw[1])

    try:
        scores = np.asarray(class_source, dtype=np.float64).reshape(-1)
    except (TypeError, ValueError) as exc:
        raise ModelOutputError("The model's class output is not numeric.") from exc

    expected = int(expected_size or len(MODEL_CLASSES))
    if scores.size != expected:
        raise ModelOutputError(
            f"The model returned {scores.size} class scores; exactly {expected} were expected. "
            f"For a custom model use this order: {', '.join(MODEL_CLASSES)}. For the bundled "
            "model, configure MODEL_RAW_CLASSES_FILE with its output class names."
        )
    if not np.all(np.isfinite(scores)):
        raise ModelOutputError("The model returned non-finite class scores.")

    # Accept already-normalised probabilities; otherwise treat values as logits
    # and apply a numerically stable softmax. (Applying softmax twice would
    # incorrectly flatten the model's confidence.)
    if np.all(scores >= 0) and abs(float(scores.sum()) - 1.0) < 1e-3:
        probabilities = scores
    else:
        shifted = scores - np.max(scores)
        exponentials = np.exp(shifted)
        probabilities = exponentials / exponentials.sum()

    return probabilities.astype(np.float32), severity


def predict_image(file_bytes: bytes) -> dict[str, Any]:
    """Run inference and return a contract-shaped result; never invent a label."""
    model = _load_model()
    if model is None:
        raise ModelUnavailableError(
            "No trained model is loaded. Configure MODEL_PATH and install TensorFlow "
            "to enable disease detection."
        )

    validate_image_bytes(file_bytes)
    batch = preprocess_for_model(
        file_bytes,
        settings.MODEL_INPUT_SIZE,
        _configured_input_range(),
        getattr(settings, "MODEL_PREPROCESS", "none"),
    )

    try:
        raw = _invoke_model(model, batch)
    except ModelOutputError:
        raise
    except Exception as exc:
        raise ModelOutputError(f"Model inference failed: {exc}") from exc

    raw_mapping = _raw_class_mapping()
    probabilities, severity = _parse_outputs(raw, len(raw_mapping) if raw_mapping else None)
    index = int(np.argmax(probabilities))
    confidence = float(probabilities[index])
    prediction = raw_mapping[index] if raw_mapping else MODEL_CLASSES[index]

    # OpenCV guard: a flat green object, colour card or heavily blurred photo
    # must not receive a disease name even if the classifier is overconfident.
    # Confidence is still the model's real score, never a fabricated number.
    if not has_leaf_like_texture(file_bytes):
        return {
            "prediction": None,
            "confidence": confidence,
            "severity": None,
            "status": "uncertain",
            "message": NOT_TOMATO_LEAF_MESSAGE,
        }

    # Strict tomato-leaf guard: low confidence must never become a diagnosis.
    # Random objects, other leaves and blurry photos are reported as uncertain
    # with no disease name rather than being forced into a tomato class.
    if confidence < float(settings.CONFIDENCE_THRESHOLD):
        return {
            "prediction": None,
            "confidence": confidence,
            "severity": None,
            "status": "uncertain",
            "message": UNCERTAIN_MESSAGE,
        }

    # A confident raw class outside the enabled tomato conditions is also
    # uncertain. Relabelling it as the closest supported disease would be a lie.
    if prediction is None:
        return {
            "prediction": None,
            "confidence": confidence,
            "severity": None,
            "status": "uncertain",
            "message": OUT_OF_SCOPE_MESSAGE,
        }

    return {
        "prediction": prediction,
        "confidence": confidence,
        # Severity is passed through only when the model supplies it explicitly.
        "severity": severity,
        "status": "healthy" if prediction == "Healthy" else "diseased",
        "message": None,
    }
