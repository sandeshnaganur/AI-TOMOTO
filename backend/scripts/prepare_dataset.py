"""Prepare a ten-class tomato leaf dataset from a raw PlantVillage-style folder.

Usage (from backend/)::

    python scripts/prepare_dataset.py --source /path/to/Tomato --target dataset

By default this prepares a balanced 10,000-image set (1,000 images per class).
Use ``--expected-total 0 --sample-per-class 0`` to copy every available image,
or override the totals when a smaller licensed dataset is being used.

Raw folder names are matched case-insensitively after removing non-alphanumeric
characters. Only the ten tomato classes supported by this project are copied;
any other class is skipped and reported. The target directory always uses the
canonical class names in alphabetical order, which is required by the training
script. A ``dataset_manifest.json`` records the exact counts used.

This script does not download data. Use a dataset you are licensed to use, e.g.
the PlantVillage tomato subset referenced in backend/models/README.md.
"""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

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

# Common raw names from PlantVillage-style archives. Additional variants are
# matched by the normalizer below, so this list is only a readability aid.
RAW_ALIASES: dict[str, tuple[str, ...]] = {
    "Bacterial Spot": ("Tomato_Bacterial_spot", "Bacterial_spot", "Bacterial Spot"),
    "Early Blight": ("Tomato_Early_blight", "Early_blight", "Early Blight"),
    "Healthy": ("Tomato_Healthy", "Healthy"),
    "Late Blight": ("Tomato_Late_blight", "Late_blight", "Late Blight"),
    "Leaf Mold": ("Tomato_Leaf_Mold", "Leaf_Mold", "Leaf Mold"),
    "Mosaic Virus": (
        "Tomato_Tomato_mosaic_virus",
        "Tomato_Mosaic_virus",
        "Mosaic_virus",
        "Mosaic Virus",
    ),
    "Septoria Leaf Spot": (
        "Tomato_Septoria_leaf_spot",
        "Septoria_leaf_spot",
        "Septoria Leaf Spot",
    ),
    "Spider Mites": (
        "Tomato_Spider_mites_Two_spotted_spider_mite",
        "Spider_mites",
        "Spider Mites",
    ),
    "Target Spot": ("Tomato_Target_Spot", "Target_Spot", "Target Spot"),
    "Yellow Leaf Curl Virus": (
        "Tomato_Tomato_Yellow_Leaf_Curl_Virus",
        "Tomato_Yellow_Leaf_Curl_Virus",
        "Yellow_Leaf_Curl_Virus",
        "Yellow Leaf Curl Virus",
    ),
}

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def normalize(name: str) -> str:
    return "".join(character for character in name.casefold() if character.isalnum())


def canonical_for(raw_folder: str) -> str | None:
    normalized = normalize(raw_folder)
    for canonical, aliases in RAW_ALIASES.items():
        if any(normalize(alias) == normalized for alias in aliases):
            return canonical
    return None


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True, help="Raw dataset root")
    parser.add_argument("--target", type=Path, required=True, help="Canonical dataset root")
    parser.add_argument(
        "--expected-total",
        type=int,
        default=10000,
        help="Required image total (default: 10000; use 0 to disable the check)",
    )
    parser.add_argument(
        "--sample-per-class",
        type=int,
        default=None,
        help="Images to copy per class (default: expected-total / 10; 0 copies all)",
    )
    args = parser.parse_args()

    source = args.source.expanduser().resolve()
    target = args.target.expanduser().resolve()
    if not source.is_dir():
        raise SystemExit(f"Source directory not found: {source}")
    if args.expected_total < 0:
        raise SystemExit("--expected-total cannot be negative")
    if args.sample_per_class is not None and args.sample_per_class < 0:
        raise SystemExit("--sample-per-class cannot be negative")

    if args.sample_per_class is None:
        per_class = args.expected_total // len(CLASS_NAMES) if args.expected_total else 0
        remainder = args.expected_total % len(CLASS_NAMES) if args.expected_total else 0
    else:
        per_class, remainder = args.sample_per_class, 0
    limits = {
        name: (per_class + (1 if index < remainder else 0))
        for index, name in enumerate(CLASS_NAMES)
    }

    target.mkdir(parents=True, exist_ok=True)
    copied = {name: 0 for name in CLASS_NAMES}
    available = {name: 0 for name in CLASS_NAMES}
    skipped: list[str] = []

    for child in sorted(source.iterdir(), key=lambda path: path.name.casefold()):
        if not child.is_dir():
            continue
        canonical = canonical_for(child.name)
        if canonical is None:
            skipped.append(child.name)
            continue
        destination = target / canonical
        destination.mkdir(parents=True, exist_ok=True)
        images = sorted(
            (
                image
                for image in child.iterdir()
                if image.is_file() and image.suffix.lower() in IMAGE_SUFFIXES
            ),
            key=lambda path: path.name.casefold(),
        )
        available[canonical] += len(images)
        limit = limits[canonical]
        selected = images if limit == 0 else images[:limit]
        for image in selected:
            shutil.copy2(image, destination / image.name)
            copied[canonical] += 1

    total = sum(copied.values())
    print("Prepared ten-class dataset:")
    for name in CLASS_NAMES:
        print(
            f"  {name:<22} {copied[name]:>6} images copied "
            f"(limit {limits[name] or 'all'}, {available[name]} available)"
        )
    if skipped:
        print("Skipped unsupported classes:")
        for skipped_name in skipped:
            print(f"  - {skipped_name}")

    if args.expected_total and total != args.expected_total:
        raise SystemExit(
            f"Expected {args.expected_total} images but prepared {total}. "
            "Supply a larger source dataset or pass --expected-total/--sample-per-class."
        )

    empty = [name for name, count in copied.items() if count == 0]
    if empty:
        print("WARNING: no images copied for: " + ", ".join(empty))

    manifest = {
        "source": str(source),
        "target": str(target),
        "expected_total": args.expected_total,
        "sample_per_class": args.sample_per_class,
        "limits": limits,
        "available": available,
        "counts": copied,
        "total": total,
        "classes": list(CLASS_NAMES),
    }
    (target / "dataset_manifest.json").write_text(
        json.dumps(manifest, indent=2), encoding="utf-8"
    )
    print(f"Total: {total} images | manifest: {target / 'dataset_manifest.json'}")


if __name__ == "__main__":
    main()
