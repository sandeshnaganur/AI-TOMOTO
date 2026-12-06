"""Train a ten-class CNN tomato leaf classifier with TensorFlow/Keras.

Usage (from backend/, after installing requirements-model.txt)::

    python scripts/train_cnn.py --dataset dataset --epochs 30

Training requires a validated 10,000-image dataset by default. Prepare it with
``prepare_dataset.py`` or pass ``--expected-total 0`` for a smaller licensed
dataset. The dataset root must contain exactly these ten folders (alphabetical
order is enforced)::

    dataset/
      Bacterial Spot/
      Early Blight/
      Healthy/
      Late Blight/
      Leaf Mold/
      Mosaic Virus/
      Septoria Leaf Spot/
      Spider Mites/
      Target Spot/
      Yellow Leaf Curl Virus/

The script performs dataset validation, 224x224 resizing, normalisation,
augmentation, training, validation, evaluation, accuracy/loss plots, a
confusion matrix, precision/recall/F1 calculation and model export. All metrics
are computed from the supplied dataset — no accuracy number is hard-coded.

Outputs (default backend/models/):
    tomato_cnn.keras           trained model (ten softmax outputs)
    tomato_cnn_classes.json    exact class order used during training
    tomato_cnn_metrics.json    real evaluation metrics and per-class report
    training_history.png       accuracy/loss curves
    confusion_matrix.png       labelled confusion matrix

After training, set in backend/.env:
    MODEL_PATH=models/tomato_cnn.keras
    MODEL_INPUT_SIZE=224
    MODEL_INPUT_RANGE=0-1
    MODEL_PREPROCESS=none
    MODEL_RAW_CLASSES_FILE=
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import numpy as np

# MUST stay identical to app.ml.model.MODEL_CLASSES and to folder names.
CLASS_NAMES: tuple[str, ...] = (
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

DEFAULT_OUTPUT = Path(__file__).resolve().parent.parent / "models" / "tomato_cnn.keras"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, required=True, help="Ten-class dataset root")
    parser.add_argument(
        "--expected-total",
        type=int,
        default=10000,
        help="Required image total (default: 10000; use 0 to disable the check)",
    )
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="Model output path")
    parser.add_argument("--artifacts", type=Path, default=None, help="Directory for plots/metrics")
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--img-size", type=int, default=224)
    parser.add_argument("--validation-split", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=42)
    return parser.parse_args()


def validate_dataset(dataset: Path, expected_total: int = 10000) -> int:
    """Fail early with a helpful message if the folder contract is broken."""
    if not dataset.is_dir():
        raise FileNotFoundError(f"Dataset directory not found: {dataset}")
    if expected_total < 0:
        raise ValueError("--expected-total cannot be negative")
    found = sorted(
        (child.name for child in dataset.iterdir() if child.is_dir()),
        key=str.casefold,
    )
    if found != list(CLASS_NAMES):
        raise ValueError(
            "Dataset must contain exactly these ten class folders in this order: "
            f"{list(CLASS_NAMES)}. Found: {found}"
        )

    counts: dict[str, int] = {}
    for name in CLASS_NAMES:
        images = [
            path
            for path in (dataset / name).iterdir()
            if path.is_file() and path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
        ]
        if not images:
            raise ValueError(f"Class folder '{name}' contains no supported images.")
        counts[name] = len(images)

    total = sum(counts.values())
    if expected_total and total != expected_total:
        raise ValueError(
            f"Expected {expected_total} images across the ten classes but found {total}. "
            "Prepare a balanced 10,000-image set with scripts/prepare_dataset.py, "
            "or pass --expected-total to match a different validated dataset."
        )
    return total


def load_datasets(args: argparse.Namespace) -> tuple[Any, Any]:
    import tensorflow as tf

    common = dict(
        directory=str(args.dataset.resolve()),
        validation_split=args.validation_split,
        subset="both",
        seed=args.seed,
        image_size=(args.img_size, args.img_size),
        batch_size=args.batch_size,
        label_mode="categorical",
        interpolation="bilinear",
    )
    train_ds, val_ds = tf.keras.utils.image_dataset_from_directory(**common)
    if list(train_ds.class_names) != list(CLASS_NAMES):
        raise ValueError(
            f"TensorFlow inferred class order {train_ds.class_names}; expected {list(CLASS_NAMES)}"
        )

    autotune = tf.data.AUTOTUNE
    train_ds = train_ds.shuffle(1000, seed=args.seed).prefetch(autotune)
    val_ds = val_ds.prefetch(autotune)
    return train_ds, val_ds


def compute_class_weights(train_ds: Any) -> dict[int, float]:
    """Weight rare classes more heavily using only training labels."""
    labels = np.concatenate(
        [np.argmax(batch_labels.numpy(), axis=1) for _, batch_labels in train_ds]
    )
    counts = np.bincount(labels, minlength=len(CLASS_NAMES))
    total = int(counts.sum())
    return {
        index: float(total / (len(CLASS_NAMES) * count)) if count > 0 else 1.0
        for index, count in enumerate(counts)
    }


def build_model(img_size: int) -> Any:
    """A compact CNN with in-model augmentation and 0-1 normalisation."""
    import tensorflow as tf

    augmentation = tf.keras.Sequential(
        [
            tf.keras.layers.RandomFlip("horizontal"),
            tf.keras.layers.RandomRotation(0.08),
            tf.keras.layers.RandomZoom(0.10),
            tf.keras.layers.RandomContrast(0.08),
        ],
        name="augmentation",
    )

    inputs = tf.keras.Input(shape=(img_size, img_size, 3), name="leaf_image")
    x = augmentation(inputs)
    x = tf.keras.layers.Rescaling(1.0 / 255.0, name="normalize_0_1")(x)

    filters = (32, 64, 128, 256)
    for index, count in enumerate(filters, start=1):
        x = tf.keras.layers.Conv2D(count, 3, padding="same", name=f"conv{index}a")(x)
        x = tf.keras.layers.BatchNormalization(name=f"bn{index}a")(x)
        x = tf.keras.layers.Activation("relu", name=f"relu{index}a")(x)
        x = tf.keras.layers.Conv2D(count, 3, padding="same", name=f"conv{index}b")(x)
        x = tf.keras.layers.BatchNormalization(name=f"bn{index}b")(x)
        x = tf.keras.layers.Activation("relu", name=f"relu{index}b")(x)
        x = tf.keras.layers.MaxPooling2D(2, name=f"pool{index}")(x)
        x = tf.keras.layers.Dropout(0.10 + 0.05 * index, name=f"dropout{index}")(x)

    x = tf.keras.layers.GlobalAveragePooling2D(name="global_avg")(x)
    x = tf.keras.layers.Dense(128, activation="relu", name="dense")(x)
    x = tf.keras.layers.Dropout(0.35, name="final_dropout")(x)
    outputs = tf.keras.layers.Dense(len(CLASS_NAMES), activation="softmax", name="classes")(x)

    model = tf.keras.Model(inputs, outputs, name="tomato_leaf_cnn")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-4),
        loss="categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, Any]:
    """Compute a confusion matrix and per-class precision/recall/F1 manually."""
    labels = np.arange(len(CLASS_NAMES))
    matrix = np.zeros((len(labels), len(labels)), dtype=np.int64)
    for true, predicted in zip(y_true, y_pred):
        matrix[int(true), int(predicted)] += 1

    diagonal = np.diag(matrix).astype(np.float64)
    row_sums = matrix.sum(axis=1).astype(np.float64)
    column_sums = matrix.sum(axis=0).astype(np.float64)
    precision = np.divide(diagonal, column_sums, out=np.zeros_like(diagonal), where=column_sums > 0)
    recall = np.divide(diagonal, row_sums, out=np.zeros_like(diagonal), where=row_sums > 0)
    denominator = precision + recall
    f1 = np.divide(2 * precision * recall, denominator, out=np.zeros_like(denominator), where=denominator > 0)

    per_class = {
        name: {
            "precision": round(float(precision[index]), 4),
            "recall": round(float(recall[index]), 4),
            "f1": round(float(f1[index]), 4),
            "support": int(row_sums[index]),
        }
        for index, name in enumerate(CLASS_NAMES)
    }
    supported = row_sums > 0
    return {
        "confusion_matrix": matrix.tolist(),
        "per_class": per_class,
        "macro_precision": round(float(precision[supported].mean()) if supported.any() else 0.0, 4),
        "macro_recall": round(float(recall[supported].mean()) if supported.any() else 0.0, 4),
        "macro_f1": round(float(f1[supported].mean()) if supported.any() else 0.0, 4),
    }


def save_plots(history: Any, metrics: dict[str, Any], artifacts: Path) -> None:
    """Save real accuracy/loss curves and the labelled confusion matrix."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    artifacts.mkdir(parents=True, exist_ok=True)

    fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))
    axes[0].plot(history.history["accuracy"], label="Training accuracy")
    axes[0].plot(history.history["val_accuracy"], label="Validation accuracy")
    axes[0].set_title("Model accuracy")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("Accuracy")
    axes[0].legend()

    axes[1].plot(history.history["loss"], label="Training loss")
    axes[1].plot(history.history["val_loss"], label="Validation loss")
    axes[1].set_title("Model loss")
    axes[1].set_xlabel("Epoch")
    axes[1].set_ylabel("Loss")
    axes[1].legend()
    fig.tight_layout()
    fig.savefig(artifacts / "training_history.png", dpi=140)
    plt.close(fig)

    matrix = np.asarray(metrics["confusion_matrix"])
    fig, axis = plt.subplots(figsize=(8, 6.5))
    image = axis.imshow(matrix, cmap="Greens")
    axis.set_xticks(np.arange(len(CLASS_NAMES)), labels=CLASS_NAMES, rotation=45, ha="right")
    axis.set_yticks(np.arange(len(CLASS_NAMES)), labels=CLASS_NAMES)
    axis.set_xlabel("Predicted")
    axis.set_ylabel("Actual")
    axis.set_title("Validation confusion matrix")
    for row in range(len(CLASS_NAMES)):
        for column in range(len(CLASS_NAMES)):
            axis.text(column, row, str(matrix[row, column]), ha="center", va="center")
    fig.colorbar(image, ax=axis)
    fig.tight_layout()
    fig.savefig(artifacts / "confusion_matrix.png", dpi=140)
    plt.close(fig)


def load_trained_model(path: Path) -> Any:
    """Load a model saved by this script for inference or re-evaluation."""
    import tensorflow as tf

    return tf.keras.models.load_model(str(path), compile=False)


def main() -> None:
    args = parse_args()
    try:
        import tensorflow as tf  # noqa: F401 - friendly failure before any work
    except ImportError as exc:
        raise SystemExit(
            "TensorFlow is required for training. Use Python 3.11/3.12 and run "
            "pip install -r requirements-model.txt first."
        ) from exc

    dataset_total = validate_dataset(args.dataset, args.expected_total)
    train_ds, val_ds = load_datasets(args)

    class_weight = compute_class_weights(train_ds)
    print(f"Class order: {list(CLASS_NAMES)}")
    print(f"Class weights: {class_weight}")

    model = build_model(args.img_size)
    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_accuracy", mode="max", patience=8, restore_best_weights=True
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.3, patience=4, min_lr=1e-7
        ),
    ]

    history = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=args.epochs,
        class_weight=class_weight,
        callbacks=callbacks,
    )

    loss, accuracy = model.evaluate(val_ds, verbose=0)

    probabilities = model.predict(val_ds, verbose=0)
    y_pred = np.argmax(probabilities, axis=1)
    y_true = np.concatenate(
        [np.argmax(batch_labels.numpy(), axis=1) for _, batch_labels in val_ds]
    )
    metrics = compute_metrics(y_true, y_pred)

    output = args.output.expanduser().resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    model.save(output)

    artifacts = (args.artifacts or output.parent).expanduser().resolve()
    artifacts.mkdir(parents=True, exist_ok=True)
    (artifacts / "tomato_cnn_classes.json").write_text(
        json.dumps(list(CLASS_NAMES), indent=2), encoding="utf-8"
    )
    report = {
        "model": output.name,
        "dataset": str(args.dataset.resolve()),
        "dataset_total": dataset_total,
        "expected_total": args.expected_total,
        "input_size": args.img_size,
        "input_range": "0-1",
        "classes": list(CLASS_NAMES),
        "validation_loss": round(float(loss), 6),
        "validation_accuracy": round(float(accuracy), 6),
        **{key: value for key, value in metrics.items() if key != "confusion_matrix"},
        "confusion_matrix": metrics["confusion_matrix"],
    }
    (artifacts / "tomato_cnn_metrics.json").write_text(
        json.dumps(report, indent=2), encoding="utf-8"
    )
    save_plots(history, metrics, artifacts)

    print(f"Saved trained model to {output}")
    print(f"Validation loss: {loss:.4f} | Validation accuracy: {accuracy:.4f}")
    print(f"Macro F1: {metrics['macro_f1']:.4f}")
    print("Artifacts written to", artifacts)
    print("Use these backend/.env values with this model:")
    print(f"  MODEL_PATH=models/{output.name}")
    print(f"  MODEL_INPUT_SIZE={args.img_size}")
    print("  MODEL_INPUT_RANGE=0-1")
    print("  MODEL_PREPROCESS=none")
    print("  MODEL_RAW_CLASSES_FILE=")


if __name__ == "__main__":
    main()
