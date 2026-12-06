# Tomato leaf dataset (10,000 images)

This folder is the **prepared training dataset** location. The repository does
not bundle 10,000 photographs: that would add hundreds of megabytes and the
licence for a source dataset must be accepted by the person running the
project. The preparation scripts never invent or generate images.

## Required set

The supported set is balanced and contains exactly **10,000 labelled images**:

| Canonical class | Images |
|---|---:|
| Bacterial Spot | 1,000 |
| Early Blight | 1,000 |
| Healthy | 1,000 |
| Late Blight | 1,000 |
| Leaf Mold | 1,000 |
| Mosaic Virus | 1,000 |
| Septoria Leaf Spot | 1,000 |
| Spider Mites | 1,000 |
| Target Spot | 1,000 |
| Yellow Leaf Curl Virus | 1,000 |
| **Total** | **10,000** |

The folder names are deliberately identical to the model's canonical output
order. Do not rename or reorder them.

## Source data

Use a licensed dataset with the ten tomato classes above, for example the
tomato subset of the PlantVillage Dataset:

- Project page: <https://plantvillage.psu.edu/>
- Image repository: <https://github.com/spMohanty/PlantVillage-Dataset/tree/master/raw/color>
- Citation: David P. Hughes, Marcel Salathé and Christian Nansen (2015),
  “An open access repository of images on plant health to enable the development
  of mobile disease diagnostics through machine learning and crowdsourcing”,
  arXiv:1511.08060.
- Licence: CC BY-SA 3.0. Check the upstream repository before redistributing.

The small photographs in `frontend/public/gallery/` were taken from correctly
labelled PlantVillage folders and are credited in `frontend/src/data/gallery.js`.
They are teaching examples only and are not a training set.

## Prepare the dataset

From `backend/`:

```powershell
python scripts\prepare_dataset.py --source "C:\path\to\raw\Tomato" --target dataset
```

The script:

1. Matches raw folder names case-insensitively against known PlantVillage aliases.
2. Copies 1,000 images per class into the canonical folders below.
3. Writes `dataset/dataset_manifest.json` with source, limits, available counts,
   copied counts and total.
4. Stops with a clear error when fewer than 10,000 images are available.

To use every available image or a smaller licensed subset, override the checks:

```powershell
# Copy everything available (no 10,000-image check)
python scripts\prepare_dataset.py --source "C:\path\to\raw\Tomato" --target dataset --expected-total 0 --sample-per-class 0

# Example: a 2,000-image pilot set
python scripts\prepare_dataset.py --source "C:\path\to\raw\Tomato" --target dataset --expected-total 2000
```

## Train and verify

```powershell
python scripts\train_cnn.py --dataset dataset --epochs 30 --expected-total 10000
```

Training reads `dataset_manifest.json`, validates that the dataset still has
10,000 images, and records `dataset_total` and `expected_total` in
`backend/models/tomato_cnn_metrics.json`.

The resulting `backend/models/tomato_cnn.keras` is a real trained model. The app
never uses a random or fabricated prediction; if no model is loaded, detection
returns `503 MODEL_UNAVAILABLE` and the UI clearly says demonstration mode.

## Resulting layout

```text
dataset/
├── Bacterial Spot/          # 1,000 images
├── Early Blight/            # 1,000 images
├── Healthy/                 # 1,000 images
├── Late Blight/             # 1,000 images
├── Leaf Mold/               # 1,000 images
├── Mosaic Virus/            # 1,000 images
├── Septoria Leaf Spot/      # 1,000 images
├── Spider Mites/            # 1,000 images
├── Target Spot/             # 1,000 images
├── Yellow Leaf Curl Virus/  # 1,000 images
└── dataset_manifest.json
```
