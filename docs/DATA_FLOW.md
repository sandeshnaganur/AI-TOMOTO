# Data Flow

This document traces what data enters, where it is stored, what transforms it, and what leaves the system. It complements [`ARCHITECTURE.md`](ARCHITECTURE.md) and the Mermaid diagrams in [`DIAGRAMS.md`](DIAGRAMS.md).

---

## 1. Data stores

| Store | Contents | Owner/scope | Notes |
|---|---|---|---|
| `users` | Identity and hashed password | One row per farmer | Email unique |
| `analyses` | Prediction metadata and upload paths | `user_id` | Disease text derived at read time |
| `chat_messages` | Assistant turns | `user_id` | Optionally references an analysis |
| `contact_messages` | Public contact submissions | No auth owner | Stored as submitted |
| `password_reset_tokens` | Token digest, expiry, use timestamp | `user_id` | Raw token never stored |
| `farm_readings` | Manual/sample observations | `user_id` | `source` always labelled |
| `user_settings` | Thresholds and preferences | `user_id` unique | Created at registration |
| `backend/uploads/{user_id}/` | Original leaf images | `user_id` directory | UUID filename |
| `backend/models/` | Model/checkpoint and class map | Global deployment asset | Read-only at runtime |
| Browser `localStorage` | JWT token and basic session state | Browser profile | Cleared on 401/logout |

---

## 2. Registration and session flow

```text
Farmer → Register form
       → POST /api/auth/register
       → validate email/password (8–72 chars)
       → bcrypt(password)
       → INSERT users + INSERT user_settings
       → 201 UserOut
       → client automatically calls login
       → POST /api/auth/login → JWT → localStorage
       → redirect to / (or original protected destination)
```

**Outputs:** `access_token`, `expires_in`, and public profile fields. No password hash is returned.

**Remember me:** the login payload includes `remember`. When true, `REMEMBER_TOKEN_EXPIRE_MINUTES` (default 43,200) is used instead of `ACCESS_TOKEN_EXPIRE_MINUTES` (default 1,440).

---

## 3. Password reset flow

```text
Farmer → Forgot password → POST /auth/forgot-password { email }
       → if account exists:
            delete older reset rows for user
            token = secrets.token_urlsafe(32)
            store SHA256(token) + expires_at = now + 30 min
            DEV_PRINT_RESET_TOKEN=true → print to server console
       → always return the same generic message

Farmer → Reset form → POST /auth/reset-password { token, new_password }
       → hash submitted token → find row → reject if used/expired
       → bcrypt(new_password) → UPDATE users.password_hash
       → mark row used_at → 200
```

The generic response prevents account enumeration. Production must disable console printing and add an email/SMS delivery provider.

**Change password while signed in:** `POST /auth/change-password` verifies the current password before replacing the hash. It does not use a reset token.

---

## 4. Leaf detection flow

This is the core data flow.

```text
Camera or file picker
   │  JPEG/PNG/WebP ≤ 10 MB
   ▼
GET /detect/status ──► model_available? ──No──► UI banner; no upload inference
   │ Yes
   ▼
POST /detect (multipart "file")
   │
   ├─ content-type/size validation ──fail──► 400
   ├─ OpenCV decode/resize/normalise ──fail──► 400
   ├─ TensorFlow predict (lazy singleton) ──fail──► 503 MODEL_UNAVAILABLE
   ├─ raw 10 scores → raw_classes.json mapping
   ├─ confidence < 0.60 ──────────────────► uncertain result, no disease name
   ├─ mapped class is unsupported ────────► uncertain result, no disease name
   ├─ OpenCV leaf-texture guard fails ────► uncertain result, no disease name
    └─ otherwise ──────────────────────────► canonical prediction
   │
   ├─ write uploads/{user_id}/{uuid}.ext
   ├─ INSERT analyses (severity = NULL)
   └─ return AnalysisOut + curated disease_info
```

### 4.1 Transformations

| Stage | Input | Output |
|---|---|---|
| Decode/resize | Uploaded bytes | RGB array → `(1,224,224,3)` float32 |
| Scale | Raw 0–255 pixels | Preserved as 0–255 via `MODEL_INPUT_RANGE=0-255` |
| Model | Batch tensor | 10 probability scores |
| Mapping | Raw class names + scores | Six canonical labels or `None` |
| Decision | Top probability + threshold | `healthy` / `diseased` / `uncertain` |
| Persistence | Result + image bytes | Analysis row + upload path |
| Enrichment | Canonical prediction | Disease guidance from knowledge base |

### 4.2 What is deliberately absent

- No lesion mask or segmentation.
- No pixel/percentage affected-area calculation.
- No health-score formula.
- No severity derived from confidence.
- No fabricated sensor values. Live weather is fetched from Open-Meteo and shown as-is; if the request fails the UI shows an error instead of a guessed value.

All three measurement fields therefore return `null`; the frontend renders `Not Available`, and exports include the same text.

---

## 5. Results, history and reporting flow

```text
POST /detect ──► analyses row ──┬──► /results list (latest 20)
                                ├──► /results/:id detail
                                ├──► /history filters + pagination
                                ├──► /stats aggregates + charts
                                ├──► /notifications (uncertain retake prompts)
                                └──► /reports exports
                                      ├─ CSV rows → "Not Available" fields
                                      └─ PDF summary → farmer name + real rows
```

Every read and export starts with `Analysis.user_id == current_user.id`. Filters are applied afterwards, so a filter can never widen access. PDF downloads are generated on demand from stored rows; no data is sent to an external document service.

---

## 6. Disease information flow

```text
Curated source (backend/app/ml/disease_info.py)
   ├─ GET /diseases → summary cards + labelled reference SVG path
   └─ GET /diseases/{slug} → full guidance
        ↓
frontend/src/pages/Diseases.jsx renders description, symptoms,
causes, treatment, prevention, organic options, chemical options,
safety notes and an explicit "Not Available" fallback
```

The information centre is static, curated content. It is not generated by the classifier and does not change based on a photo.

---

## 7. Farm monitoring flow

There is no device gateway. Data enters in exactly two ways:

### 7.1 Manual entry

```text
Farmer types field observations
   → client validation (required numeric fields and ranges)
   → POST /api/farm/readings { source: "manual", ... }
   → INSERT farm_readings
   → UI shows a "Manual" badge and the entered timestamp
```

### 7.2 Labelled sample loader

```text
Farmer clicks "Load labelled sample data"
   → POST /api/farm/sample
   → DELETE existing rows where source == "sample"
   → INSERT seven fixed rows dated over the last 7 days
   → UI shows "Sample" badges and the NOT LIVE banner
```

Manual rows are never replaced by the sample loader.

### 7.3 Summary, charts and alerts

```text
farm_readings (latest + averages)
   + user_settings thresholds
   → GET /api/farm/summary
   → latest value, 5 averages, deterministic alerts, disclaimer
   → GET /api/notifications reuses the same alert derivation
   → FarmMonitoring page renders trend chart + source-labelled table
```

Alerts are simple threshold comparisons on the latest stored row. They are recommendations ("check irrigation", "improve airflow"), not diagnoses, and always refer to manual/sample data.

---

## 8. Settings and notification flow

```text
GET /settings ──► existing thresholds (created if missing)
PUT /settings ──► validate low < high ──► UPDATE user_settings
                                      │
                                      ├──► /farm/summary thresholds
                                      └──► /notifications farm alerts

GET /notifications
   ├── latest manual/sample farm row + thresholds → farm alerts
   ├── latest 3 uncertain analyses → retake prompts
   └── real is_model_available() → model-unavailable notice
```

Notifications are recomputed per request from current data. There is no notification table and no synthetic event stream.

---

## 9. Assistant and contact flow

### Assistant

```text
User message (+ optional analysis_id)
   → POST /assistant/chat
   → INSERT user message
   → knowledge-base intent match (optionally grounded in stored analysis)
   → optional OpenAI-compatible LLM only if configured and needed
   → INSERT assistant message
   → return reply + suggestions
```

`GET /assistant/history` returns both roles ordered by creation time. All rows are scoped to the user.

### Contact

```text
Public contact form → POST /contact → INSERT contact_messages
Public project info → GET /contact/info → static college/team metadata
```

No email is sent from the application in this version.

---

## 10. Report export fields

| Field | Source | Unavailable behaviour |
|---|---|---|
| `prediction` | `analyses.prediction` | Empty string for uncertain rows |
| `confidence_percent` | `analyses.confidence × 100` | `0.0` only if legacy row has no value |
| `severity` | `analyses.severity` | `Not Available` |
| `affected_area` | None in this build | `Not Available` |
| `health_score` | None in this build | `Not Available` |
| `measurement_note` | `MEASUREMENT_NOTE` | Always present |

---

## 11. Privacy and retention

- All analysis, farm, chat, and setting queries are user-scoped.
- Uploaded images live under a per-user directory but are served by a public static mount; filenames are random UUIDs. If private access is required later, replace the static mount with an authorised download endpoint.
- Deleting an analysis removes the DB row; the upload file is left on disk in this version and can be cleaned by a scheduled job.
- No production telemetry, tracking, or external AI training use is performed.
- Back up the database, uploads directory and model directory together for a complete deployment restore.
