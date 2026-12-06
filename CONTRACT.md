# API Contract

**Project:** TomatoCare AI  
**API version:** 1.0.0  
**Base URL:** `http://localhost:8000` (local) / value of `VITE_API_URL` (frontend)  
**Interactive reference:** `/docs` (Swagger UI), `/openapi.json`

This document is the shared source of truth between the React frontend and the FastAPI backend. If a change is needed, update this file, the Pydantic schemas in `backend/app/schemas.py`, and the tests together.

---

## 1. Global rules

### 1.1 Formats

| Item | Rule |
|---|---|
| Request/response bodies | JSON (`application/json`) except image upload and file downloads |
| Image upload | `multipart/form-data` with field name `file` |
| Uploaded image types | JPEG, PNG, WebP |
| Upload size limit | 10 MB |
| Timestamps | ISO 8601, normalised to UTC where a timezone is absent |
| File downloads | CSV: `text/csv; charset=utf-8`; PDF: `application/pdf` |
| Successful create | HTTP `201` unless noted otherwise |

### 1.2 Authentication

Protected endpoints require:

```http
Authorization: Bearer <access_token>
```

The token is returned by `POST /api/auth/login`. The frontend stores it in `localStorage` and attaches it through an axios interceptor. A missing, expired or invalid token returns `401`; a `401` clears the local session and redirects to `/login`.

Endpoints marked **public** below do not require a token.

### 1.3 Ownership

Every user-owned row (analyses, chat messages, farm readings, settings) is scoped to the authenticated `user.id`. Requesting another farmer's row returns `404`, not `403`, so resources cannot be enumerated.

### 1.4 Error shape

FastAPI validation errors use the standard `detail` array. Application errors use:

```json
{ "detail": "Human-readable message" }
```

The model-unavailable error has a structured detail:

```json
{
  "detail": {
    "code": "MODEL_UNAVAILABLE",
    "message": "AI model is not configured. Ask the administrator to add a trained model file (see README)."
  }
}
```

| Status | Meaning |
|---|---|
| `400` | Bad input, invalid image, invalid reset token, invalid threshold range |
| `401` | Missing/invalid credentials or token |
| `404` | Resource missing or not owned by the caller |
| `409` | Email already registered |
| `503` | Model unavailable or PDF generator dependency missing |

---

## 2. Canonical disease classes

The order below is fixed in `backend/app/ml/model.py::MODEL_CLASSES`, in both training scripts, and in the frontend filter lists. **Do not reorder.**

| Index | Canonical class |
|---:|---|
| 0 | Bacterial Spot |
| 1 | Early Blight |
| 2 | Healthy |
| 3 | Late Blight |
| 4 | Leaf Mold |
| 5 | Mosaic Virus |
| 6 | Septoria Leaf Spot |
| 7 | Spider Mites |
| 8 | Target Spot |
| 9 | Yellow Leaf Curl Virus |

The bundled checkpoint has **ten** raw outputs. `backend/models/raw_classes.json` lists their names in index order, and every raw class maps to a canonical class above. Custom models without a raw mapping file must use the alphabetical canonical order in the table.

---

## 3. Honesty and measurement rules

These are contract requirements, not UI preferences.

1. A prediction is returned only when a real loaded model produces it. If no model is configured/loadable, `POST /api/detect` returns `503 MODEL_UNAVAILABLE`.
2. Confidence below `CONFIDENCE_THRESHOLD` (default `0.60`), an unsupported raw class, or an image not confidently recognised as an enabled tomato-leaf condition returns `status: "uncertain"`, `prediction: null`, and `disease_info: null`. An OpenCV vegetation/texture check rejects flat green objects, colour cards and heavily blurred photos before any label is accepted; it is a deterministic image guard, not a species classifier. Other leaves, objects and blurry photos must never receive a disease name.
3. `severity` is persisted as `null` in this build. The API does not infer severity from confidence, colour, or image area.
4. `affected_area` and `health_score` are always `null` until validated segmentation/measurement is implemented.
5. Every analysis response carries:

```json
{
  "measurement_note": "Not Available - no validated lesion segmentation or measurement is implemented."
}
```

6. Farm data always carries `source: "manual"` or `source: "sample"`. The summary includes the exact disclaimer:

```text
No physical IoT sensors are connected. Values below are MANUAL / SAMPLE DATA - NOT LIVE SENSOR READINGS.
```

7. Notifications are derived only from stored user data and real model availability. No simulated live events are generated.

---

## 4. Endpoint inventory

All paths below are relative to `/api`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness plus `model_available` |
| `POST` | `/auth/register` | Public | Create farmer account and default settings |
| `POST` | `/auth/login` | Public | Issue bearer token; supports `remember` |
| `GET` | `/auth/me` | Protected | Current farmer profile |
| `POST` | `/auth/forgot-password` | Public | Issue single-use hashed reset token (generic response) |
| `POST` | `/auth/reset-password` | Public | Consume valid token and set a new password |
| `PUT` | `/auth/profile` | Protected | Update name/phone/farm location |
| `POST` | `/auth/change-password` | Protected | Change password after verifying current one |
| `GET` | `/detect/status` | Public | Model availability, class order, threshold, input size |
| `POST` | `/detect` | Protected | Upload leaf image, infer, persist analysis |
| `GET` | `/diseases` | Public | Six disease summaries with labelled reference images |
| `GET` | `/diseases/{slug}` | Public | Full curated guidance for one disease |
| `GET` | `/history` | Protected | Paginated, filterable analysis list |
| `GET` | `/history/{id}` | Protected | One stored analysis |
| `GET` | `/history/{id}/pdf` | Protected | Per-analysis PDF report |
| `DELETE` | `/history/{id}` | Protected | Delete one analysis |
| `GET` | `/stats/public` | Public | Anonymous home-page scan totals |
| `GET` | `/stats` | Protected | Dashboard totals and distribution |
| `POST` | `/assistant/chat` | Protected | Persist one chat turn and return assistant reply |
| `GET` | `/assistant/history` | Protected | Recent chat turns |
| `GET` | `/farm/summary` | Protected | Latest reading, averages, alerts, disclaimer |
| `GET` | `/farm/readings` | Protected | Stored manual/sample readings, newest first |
| `POST` | `/farm/readings` | Protected | Add one manual or clearly labelled sample reading |
| `POST` | `/farm/sample` | Protected | Replace sample rows with fixed seven-day demo series |
| `DELETE` | `/farm/readings/{id}` | Protected | Delete one owned reading |
| `GET` | `/notifications` | Protected | Derived farm/analysis/system notifications |
| `GET` | `/settings` | Protected | Farmer alert thresholds and preferences |
| `PUT` | `/settings` | Protected | Validate and update thresholds/preferences |
| `GET` | `/reports/export.csv` | Protected | Filtered analyses as CSV |
| `GET` | `/reports/summary.pdf` | Protected | Filtered analyses as printable PDF |
| `POST` | `/contact` | Public | Persist contact message |
| `GET` | `/contact/info` | Public | College, department, project and team information |

---

## 5. Core payloads

### 5.1 Register / Login

```json
// POST /auth/register
{
  "name": "Farmer One",
  "email": "farmer@example.com",
  "password": "securepass123",
  "phone": "9876543210",
  "farm_location": "Bengaluru"
}
```

```json
// POST /auth/login
{
  "email": "farmer@example.com",
  "password": "securepass123",
  "remember": false
}
```

`LoginOut` contains `access_token`, `token_type`, `expires_in`, and `user`.

### 5.2 Password reset lifecycle

- `forgot-password` accepts `{ "email": "..." }` and always returns the same message whether or not the account exists.
- A raw token is generated with `secrets.token_urlsafe(32)`. Only its SHA-256 digest is stored in `password_reset_tokens`.
- Token lifetime: **30 minutes**. It is single-use (`used_at`) and issuing a new token deletes older rows for that user.
- Local demo mode prints the raw token to the server console when `DEV_PRINT_RESET_TOKEN=true`. Production must set this to `false` and add email/SMS delivery.
- `reset-password` accepts `{ "token": "...", "new_password": "..." }`. Passwords are 8–72 characters.

### 5.3 Detection

Request:

```http
POST /api/detect
Content-Type: multipart/form-data
Authorization: Bearer <token>

file: <JPEG | PNG | WebP, max 10 MB>
```

Response (`AnalysisOut`):

```json
{
  "id": 12,
  "created_at": "2026-11-23T10:15:30+00:00",
  "status": "diseased",
  "prediction": "Early Blight",
  "confidence": 0.93,
  "severity": null,
  "image_url": "/uploads/1/8f3e....jpg",
  "message": null,
  "disease_info": {
    "name": "Early Blight",
    "description": "...",
    "symptoms": ["..."],
    "causes": ["..."],
    "treatment": ["..."],
    "prevention": ["..."],
    "organic_treatment": ["..."],
    "chemical_treatment": ["..."],
    "chemical_safety": ["..."]
  },
  "affected_area": null,
  "health_score": null,
  "measurement_note": "Not Available - no validated lesion segmentation or measurement is implemented."
}
```

`status` is one of `healthy`, `diseased`, `uncertain`. For `uncertain`, `prediction` and `disease_info` are `null` and `message` explains the retake requirement.

### 5.4 History filters

`GET /api/history` accepts `page` (default `1`), `page_size` (default `12`), `search`, `disease`, `date_from`, `date_to`. It returns `{ items, total, page, page_size }`. All filters are applied after the `user_id` ownership condition.

### 5.5 Farm readings

```json
// POST /api/farm/readings
{
  "source": "manual",
  "temperature": 32.0,
  "humidity": 68.0,
  "soil_moisture": 42.0,
  "soil_ph": 6.4,
  "rainfall": 0.0,
  "notes": "Typed from a field thermometer",
  "recorded_at": "2026-11-23T06:00:00Z"
}
```

Ranges: temperature `-20…70`, humidity `0…100`, soil moisture `0…100`, soil pH `0…14`, rainfall `0…1000`. `recorded_at` is optional and must be ISO 8601 when supplied.

`POST /api/farm/sample` inserts seven fixed, clearly labelled demo rows dated over the past seven days. It replaces only rows with `source: "sample"`; manual rows are untouched.

### 5.6 Settings

`GET`/`PUT /api/settings` exchange:

```json
{
  "alert_temperature_high": 35.0,
  "alert_temperature_low": 10.0,
  "alert_humidity_high": 85.0,
  "alert_soil_moisture_low": 20.0,
  "alert_soil_ph_low": 5.5,
  "alert_soil_ph_high": 7.5,
  "email_alerts": false,
  "measurement_disclaimer_ack": false
}
```

`PUT` rejects `low >= high` for temperature and soil pH with `400`.

### 5.7 Reports

`GET /api/reports/export.csv` and `GET /api/reports/summary.pdf` accept the same filters as history except pagination: `search`, `disease`, `date_from`, `date_to`. CSV columns are:

```text
id, created_at, status, prediction, confidence_percent, severity,
affected_area, health_score, measurement_note, image_url, message
```

Missing measurements are written as `Not Available`. No global or sample data is included.

---

## 6. Frontend route mapping

| Route | Page | Contract calls |
|---|---|---|
| `/login` | Login | auth register/login/forgot/reset |
| `/` | Home (public) | `/stats/public`, browser → Open-Meteo geocoding + forecast |
| `/dashboard` | Dashboard | `/stats`, `/farm/summary`, `/notifications` |
| `/detect` | AI Disease Detection | `/detect/status`, `/detect` |
| `/results`, `/results/:id` | Prediction Results | `/history`, `/history/:id`, `/history/:id/pdf` |
| `/diseases` | Disease Library | `/diseases` |
| `/gallery` | Leaf Gallery (public) | `/diseases` |
| `/history` | Prediction History | `/history`, `/history/:id/pdf`, `DELETE /history/:id` |
| `/farm` | Farm Monitoring | `/farm/summary`, `/farm/readings`, `/farm/sample` |
| `/reports` | Reports | `/stats`, `/history`, `/reports/export.csv`, `/reports/summary.pdf` |
| `/profile` | My Profile | `/auth/me`, `/stats`, `/auth/change-password` |
| `/settings` | Settings | `/settings` |
| `/assistant` | AI Assistant (secondary link) | `/assistant/chat`, `/assistant/history` |
| `/contact` | Contact (secondary link) | `/contact`, `/contact/info` |

The primary sidebar starts with Home, Detect Disease, Disease Library, History and Reports, followed by Leaf Gallery, Dashboard, Prediction Results, Farm Monitoring, My Profile and Settings. Logout is an action after Settings; Assistant and Contact remain secondary footer links. Weather data is fetched by the browser directly from Open-Meteo and is never used for classification.
