"""Train the tomato leaf classifier with MobileNetV2 transfer learning.

Usage (from backend/)::

    pip install -r requirements-model.txt
    python scripts/train_model.py --dataset /path/to/labeled_dataset --epochs 30

The dataset directory must contain one subfolder per class, named EXACTLY after
the ten contract classes (alphabetical order is required by
``tf.keras.utils.image_dataset_from_directory``)::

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

Requirements: Python <= 3.12 (TensorFlow does not yet support newer versions)
and a labeled image dataset - this script does not download data. After
training, set ``MODEL_PATH=models/tomato_model.keras`` in ``backend/.env`` so
the API can load the result.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np

# Must stay identical to app.ml.model.MODEL_CLASSES in the API.
CLASS_NAMES = (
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

DEFAULT_OUTPUT = Path(__file__).resolve().parent.parent / "models" / "tomato_model.keras"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, required=True, help="Root folder with ten class folders")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="Where to save the .keras model")
    parser.add_argument("--epochs", type=int, default=30, help="Initial (frozen-base) epochs")
    parser.add_argument("--fine-tune-epochs", type=int, default=10, help="Fine-tuning epochs")
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--img-size", type=int, default=224)
    parser.add_argument("--fine-tune-layers", type=int, default=30, help="Last N base layers to unfreeze")
    return parser.parse_args()


def load_datasets(dataset: Path, img_size: int, batch_size: int) -> tuple[object, object, list[str]]:
    import tensorflow as tf

    if not dataset.is_dir():
        raise FileNotFoundError(f"Dataset directory not found: {dataset}")

    common = dict(
        directory=str(dataset),
        validation_split=0.2,
        seed=42,
        image_size=(img_size, img_size),
        batch_size=batch_size,
        label_mode="categorical",
    )
    train_ds = tf.keras.utils.image_dataset_from_directory(subset="training", **common)
    val_ds = tf.keras.utils.image_dataset_from_directory(subset="validation", **common)

    class_names = list(train_ds.class_names)
    if class_names != list(CLASS_NAMES):
        raise ValueError(
            f"Class folders must be {list(CLASS_NAMES)} in alphabetical order; found {class_names}"
        )

    autotune = tf.data.AUTOTUNE
    train_ds = train_ds.shuffle(1000).prefetch(autotune)
    val_ds = val_ds.prefetch(autotune)
    return train_ds, val_ds, class_names


def compute_class_weights(train_ds: object, num_classes: int) -> dict[int, float]:
    """Give rare classes more weight to counter an imbalanced dataset."""
    labels = np.concatenate([np.argmax(batch_labels.numpy(), axis=1) for _, batch_labels in train_ds])
    counts = np.bincount(labels, minlength=num_classes)
    total = int(counts.sum())
    return {
        index: float(total / (num_classes * count)) if count > 0 else 1.0
        for index, count in enumerate(counts)
    }


def build_model(img_size: int, num_classes: int) -> tuple[object, object]:
    import tensorflow as tf

    base = tf.keras.applications.MobileNetV2(
        input_shape=(img_size, img_size, 3),
        include_top=False,
        weights="imagenet",
    )
    base.trainable = False

    augmentation = tf.keras.Sequential(
        [
            tf.keras.layers.RandomFlip("horizontal"),
            tf.keras.layers.RandomRotation(0.12),
            tf.keras.layers.RandomZoom(0.15),
            tf.keras.layers.RandomContrast(0.1),
        ],
        name="augmentation",
    )

    inputs = tf.keras.Input(shape=(img_size, img_size, 3))
    x = augmentation(inputs)
    x = tf.keras.applications.mobilenet_v2.preprocess_input(x)
    x = base(x, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.3)(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax")(x)

    model = tf.keras.Model(inputs, outputs)
    model.compile(
        optimizer=tf.keras.optimizers.Adam(1e-4),
        loss="categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model, base


def main() -> None:
    args = parse_args()
    try:
        import tensorflow as tf  # noqa: F401 - imported here for a friendly error
    except ImportError as exc:
        raise SystemExit(
            "TensorFlow is required for training. Use Python <= 3.12 and run "
            "pip install -r requirements-model.txt first."
        ) from exc

    train_ds, val_ds, class_names = load_datasets(args.dataset, args.img_size, args.batch_size)
    print(f"Training on classes: {class_names}")

    class_weight = compute_class_weights(train_ds, len(class_names))
    print(f"Class weights: {class_weight}")

    model, base = build_model(args.img_size, len(class_names))
    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_accuracy", mode="max", patience=8, restore_best_weights=True
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.3, patience=4, min_lr=1e-6
        ),
    ]

    model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=args.epochs,
        class_weight=class_weight,
        callbacks=callbacks,
    )

    if args.fine_tune_epochs > 0:
        base.trainable = True
        for layer in base.layers[: -args.fine_tune_layers]:
            layer.trainable = False
        model.compile(
            optimizer=tf.keras.optimizers.Adam(1e-5),
            loss="categorical_crossentropy",
            metrics=["accuracy"],
        )
        model.fit(
            train_ds,
            validation_data=val_ds,
            epochs=args.fine_tune_epochs,
            class_weight=class_weight,
            callbacks=callbacks,
        )

    output = args.output.expanduser().resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    model.save(output)
    print(f"Saved model to {output}")
    print(f"Set MODEL_PATH={output.relative_to(output.parent.parent)} in backend/.env")


if __name__ == "__main__":
    main()
