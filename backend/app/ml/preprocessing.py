"""Image validation, decoding and preprocessing helpers for the ML layer.

OpenCV is used for every image operation so the behaviour matches training-time
preprocessing and stays independent of Pillow.
"""

from __future__ import annotations

import cv2
import numpy as np

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB upload limit from the API contract

# Conservative OpenCV-only guard used before a prediction is accepted. This is
# NOT a species classifier: it only checks that the photo contains enough
# vegetation area and internal leaf texture (veins, spots, serrations) to
# plausibly be a photographed tomato leaf rather than a flat object/colour card.
MIN_GREEN_COVERAGE = 0.10
MIN_LEAF_TEXTURE_EDGE_DENSITY = 0.03


class InvalidImageError(ValueError):
    """Uploaded bytes are empty, too large, or cannot be decoded as an image."""


def decode_image(data: bytes) -> np.ndarray:
    """Decode image bytes to an RGB ``uint8`` array (alpha channel discarded).

    ``cv2.imdecode`` returns BGR (or BGRA) data, so a colour conversion is
    always applied. Grayscale uploads are expanded to three channels.
    """
    if not data:
        raise InvalidImageError("The uploaded file is empty.")

    buffer = np.frombuffer(data, dtype=np.uint8)
    image = cv2.imdecode(buffer, cv2.IMREAD_UNCHANGED)
    if image is None:
        raise InvalidImageError("The file could not be read as an image. Use JPG, JPEG or PNG.")

    if image.ndim == 2:
        return cv2.cvtColor(image, cv2.COLOR_GRAY2RGB)
    if image.ndim == 3 and image.shape[2] == 4:
        return cv2.cvtColor(image, cv2.COLOR_BGRA2RGB)
    if image.ndim == 3 and image.shape[2] == 3:
        return cv2.cvtColor(image, cv2.COLOR_BGR2RGB)

    raise InvalidImageError("The image has an unsupported channel layout.")


def validate_image_bytes(data: bytes) -> None:
    """Reject empty, oversized or corrupt uploads before model inference."""
    if not data:
        raise InvalidImageError("The uploaded file is empty.")
    if len(data) > MAX_IMAGE_BYTES:
        raise InvalidImageError("The image exceeds the 10 MB size limit.")
    # Decoding here guarantees the bytes are a real image, not just a renamed file.
    decode_image(data)


def has_leaf_like_texture(data: bytes) -> bool:
    """Return whether the photo plausibly contains a textured leaf surface.

    Uses only measurable OpenCV features: vegetation coverage and Canny edge
    density inside that vegetation. It cannot prove the species, but it rejects
    flat green objects, blank colour cards and heavily blurred images before the
    classifier's label is accepted.
    """
    image = decode_image(data)
    hsv = cv2.cvtColor(image, cv2.COLOR_RGB2HSV)
    vegetation = (
        (hsv[:, :, 0] >= 15)
        & (hsv[:, :, 0] <= 95)
        & (hsv[:, :, 1] >= 35)
        & (hsv[:, :, 2] >= 35)
    )
    pixel_count = int(vegetation.sum())
    if pixel_count / vegetation.size < MIN_GREEN_COVERAGE:
        return False

    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    edges = cv2.Canny(gray, 60, 160)
    edge_density = float(np.count_nonzero((edges > 0) & vegetation)) / pixel_count
    return edge_density >= MIN_LEAF_TEXTURE_EDGE_DENSITY


def preprocess_for_model(
    data: bytes,
    input_size: int,
    input_range: str = "0-1",
    model_preprocess: str = "none",
) -> np.ndarray:
    """Return a batched ``float32`` tensor shaped ``(1, input_size, input_size, 3)``.

    ``input_range`` selects the value scale expected by the model:
    ``"0-1"`` (default) or ``"0-255"``.

    ``model_preprocess`` selects an architecture-specific scaling applied after
    resizing. ``"efficientnet_v2"`` reproduces
    ``tf.keras.applications.efficientnet_v2.preprocess_input`` on 0-255 pixels
    (``x / 127.5 - 1``). ``"none"`` (default) only applies ``input_range``.
    """
    image = decode_image(data)
    resized = cv2.resize(
        image,
        (int(input_size), int(input_size)),
        interpolation=cv2.INTER_AREA,
    )
    batch = resized.astype(np.float32)

    mode = str(model_preprocess).strip().lower().replace("-", "_")
    if mode in {"efficientnet_v2", "efficientnetv2", "efficientnet", "tf"}:
        # Matches EfficientNet/EfficientNetV2 preprocess_input(mode="tf").
        batch = batch / 127.5 - 1.0
    else:
        batch /= 255.0
        if str(input_range).strip().lower() in {"0-255", "0255", "255"}:
            batch *= 255.0

    return np.expand_dims(batch, axis=0)
