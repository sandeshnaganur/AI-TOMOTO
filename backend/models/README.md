# Bundled AI model

`EfficientNetV2B0_best.h5` is a real, pretrained tomato leaf disease classifier.

* **Source:** [wisamWR/Tomato_Leaf_Diseases-CNN_Comparative_Analysis](https://huggingface.co/wisamWR/Tomato_Leaf_Diseases-CNN_Comparative_Analysis)
* **License:** MIT (see the source repository)
* **Dataset:** PlantVillage tomato leaf subset (10 classes). The source and the
  balanced 10,000-image preparation workflow are documented in
  [`../dataset/README.md`](../dataset/README.md); the images are not bundled.
* **Architecture:** EfficientNetV2B0 transfer learning + GAP → Dense(128) → Dropout → Dense(10, softmax)
* **Reported validation accuracy:** 97.38% (F1 0.9664)
* **Input:** RGB, 224 × 224, **raw 0–255 pixels** (no `preprocess_input` scaling — verified experimentally against labeled images)

## How this app uses the 10-class model

`raw_classes.json` lists the model's outputs in index order. At prediction time:

* All ten PlantVillage tomato classes are mapped to canonical app names:
  Bacterial Spot, Early Blight, Late Blight, Leaf Mold, Septoria Leaf Spot,
  Spider Mites, Target Spot, Yellow Leaf Curl Virus, Mosaic Virus and Healthy.
* Images not confidently recognised as one of those tomato-leaf conditions —
  including other leaves, objects and blurry photos — return `status: "uncertain"`
  with no disease name.
* Predictions below `CONFIDENCE_THRESHOLD` are also `uncertain`.

## Validation performed locally

A historical check of 36 labelled PlantVillage images (6 per class for the
original six-class configuration) reported 100% accuracy. Nine images of spider
mites, target spot and yellow leaf curl virus were rejected as `uncertain` under
that earlier configuration; those classes are now enabled. These figures are
cited from the earlier check and are not reproduced by the automated test suite.

`EfficientNetV2B0_best.h5` is git-ignored because of its size. If it is missing,
download it again from the source URL above, or leave `MODEL_PATH` empty to run
the application with detection disabled (the API will report this honestly).
