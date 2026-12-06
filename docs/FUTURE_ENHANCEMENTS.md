# Future Enhancements

This document lists improvements that are **not implemented** in the current build. Each item includes the contract impact so the student team can plan safely.

---

## 1. Priority roadmap

| Priority | Enhancement | Benefit | Effort | Contract impact |
|---|---|---|---|---|
| P0 | Validated lesion segmentation | Enables real affected-area and health-score values | High | Add measurement fields with provenance; keep `Not Available` until validated |
| P0 | Email/SMS password reset delivery | Makes reset usable outside local console | Medium | No API shape change; set `DEV_PRINT_RESET_TOKEN=false` |
| P1 | Real IoT sensor gateway | Replaces labelled manual/sample observations with verified readings | High | Add `source: "sensor"` plus device_id, calibration and timestamp provenance |
| P1 | Model versioning and metrics registry | Auditable model lineage and safe rollbacks | Medium | Add `model_version` to responses; already present on `analyses` |
| P1 | Labelled-image accuracy regression suite | Prevents silent model-quality regressions | Medium | New scripts/artifacts only; no runtime contract change |
| P2 | Explainability overlay (Grad-CAM) | Shows which leaf region influenced the prediction | Medium | New optional image field; must be labelled as an explanation, not a measurement |
| P2 | Offline/PWA mobile capture | Helps farmers with poor connectivity | Medium | Frontend-only plus sync queue |
| P2 | Multi-language UI | Kannada, Hindi and regional language support | Medium | Frontend i18n; no API change |
| P3 | Batch inference | Process many photos for research studies | Medium | New admin endpoint; keep single-image endpoint unchanged |
| P3 | Active learning queue | Review uncertain uploads and improve the dataset | High | New admin role and review endpoints |

---

## 2. Detailed recommendations

### 2.1 Validated segmentation and measurement

This is the most important scientific enhancement. A U-Net or Mask R-CNN model trained with expert lesion masks could produce a mask, from which affected leaf area could be computed.

Required before changing the UI:

1. Curate expert-labelled masks with documented inter-rater agreement.
2. Evaluate segmentation IoU/Dice on a held-out set.
3. Define the health-score formula explicitly and publish it.
4. Store `mask_url`, `measurement_method`, `measurement_version`, and `measured_at`.
5. Keep `measurement_note` until all validations pass.

Until then, `affected_area`, `severity` and `health_score` must remain `Not Available`.

### 2.2 Password reset delivery

The token storage is already production-shaped: SHA-256 digest, 30-minute expiry, single use, generic response. Add an SMTP/SMS provider behind a small `NotificationGateway` interface and send the raw token only through that channel. Disable console printing in production.

### 2.3 Real farm sensors

The current `farm_readings.source` enum accepts `manual` and `sample`. A sensor gateway should add:

- `device_id` and `calibration_id`.
- Signed ingestion payloads.
- Freshness checks; stale rows must not be shown as live.
- A separate `LIVE` badge only after validation.
- Alert thresholds that include "sensor offline" and "stale reading" states.

Do not relabel existing sample rows as sensor readings.

### 2.4 Model operations

Add a `model_registry` table or artifact store with model hash, training dataset version, metrics, preprocessing recipe and deployed-at timestamp. `GET /detect/status` can then expose `model_version` and `metrics_source`. Never compute accuracy from user traffic; use a fixed labelled test set.

### 2.5 Explainability

A Grad-CAM overlay can help users understand *where* the model looked. It must be labelled "model attention", not "lesion mask". It should not unlock severity or area fields because attention maps are not segmentation masks.

### 2.6 Data governance

- Add consent text for image storage and retention.
- Provide "delete all my data" endpoint that also removes uploads.
- Add role-based access for researchers/admin review.
- Encrypt upload volumes and database backups at rest.
- Add audit logs for login, reset, deletion and exports.

### 2.7 Performance and reliability

- Serve the model behind a dedicated worker pool if prediction latency grows.
- Add request IDs and structured JSON logs.
- Add rate limiting on login, reset and detection endpoints.
- Add health checks for database, model file and disk space.
- Use a CDN for the SPA and cache static reference visuals.

---

## 3. Suggested implementation order

1. Email/SMS reset delivery and production environment hardening.
2. Labelled-image regression evaluation script and saved metrics.
3. Model registry and `model_version` exposure.
4. Consent/retention controls and full-data deletion.
5. Segmentation research prototype, still behind a feature flag.
6. Only after validation: enable area/health-score fields and update `MEASUREMENT_NOTE`.

---

## 4. Rule to preserve

Every future feature must keep the project's central promise:

> Show real results from real models and real stored data. If something is not validated, label it `Not Available` instead of estimating it.
