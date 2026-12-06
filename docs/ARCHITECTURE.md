# Architecture

## 1. Purpose

TomatoCare AI is a three-tier web application:

1. **Presentation tier** — responsive React 18 + Vite frontend written in JavaScript/JSX with CSS3.
2. **Application tier** — FastAPI REST API with SQLAlchemy 2.0, JWT authentication, PDF generation and a lazily loaded TensorFlow model.
3. **Data tier** — MySQL in production/Docker, SQLite for local development, plus a filesystem upload directory.

The design goal is **honest AI**: the system may only report what a real loaded model produced, and it must explicitly say `Not Available` for measurements it cannot validate.

See [`DIAGRAMS.md`](DIAGRAMS.md) for Mermaid diagrams and [`CONTRACT.md`](../CONTRACT.md) for endpoint-level details.

---

## 2. System context

```text
Farmer (desktop / tablet / phone)
        │  HTTPS / HTTP
        ▼
React SPA ────────────────► FastAPI ───────────────► MySQL / SQLite
  │  pages, sidebar,          │  routers, services      │  users, analyses,
  │  charts, forms            │  ML wrapper, PDF        │  readings, settings
  │                           │                         │
  └──── uploads display ◄─────┼──── /uploads static ────┘
                              │
                              └──── TensorFlow/Keras + OpenCV
                                        │
                                        └──── EfficientNetV2B0_best.h5
                                              (10 raw → 10 canonical classes)
```

External inputs are leaf photographs, manually typed farm observations, and live weather requested directly by the browser from the public Open-Meteo API. There are **no physical IoT sensors** and no fabricated weather values in this version.

---

## 3. Layer responsibilities

| Layer | Code location | Responsibility |
|---|---|---|
| UI shell | `frontend/src/components/Layout.jsx` | Persistent sidebar, mobile drawer, topbar, notifications, logout |
| Routing | `frontend/src/App.jsx` | Public/protected routes, redirect on auth state |
| Pages | `frontend/src/pages/*.jsx` | Forms, charts, result views, filters, downloads |
| API client | `frontend/src/api/client.js` | Axios base URL, JWT interceptor, `imageUrl()` helper |
| Auth state | `frontend/src/context/AuthContext.jsx` | Session bootstrap, login/register/profile mutations |
| API assembly | `backend/app/main.py` | CORS, router registration, static uploads, lifespan, health check |
| Routers | `backend/app/routers/*.py` | HTTP validation, ownership scoping, response shaping |
| Schemas | `backend/app/schemas.py` | Pydantic v2 contracts and `MEASUREMENT_NOTE` |
| Persistence | `backend/app/models.py`, `database.py` | ORM entities and session factory |
| Security | `backend/app/security.py`, `deps.py` | bcrypt, JWT, `get_current_user` |
| ML | `backend/app/ml/*.py` | Image validation, preprocessing, lazy model load, mapping, uncertainty |
| Knowledge | `backend/app/ml/disease_info.py`, `services/assistant_kb.py` | Curated disease guidance and assistant intents |
| Reporting | `backend/app/services/pdf.py` | Per-analysis and summary PDF generation |
| Migrations | `backend/migrations/versions/` | Alembic schema versions `0001_initial`, `0002_platform_extensions` |
| Training | `backend/scripts/prepare_dataset.py`, `train_cnn.py` | Dataset preparation and ten-class CNN training |
| Deployment | `Dockerfile`, `docker-compose.yml`, `nginx.conf` | Container build, MySQL, API, static SPA |

---

## 4. Backend design

### 4.1 Request lifecycle

1. Uvicorn receives the request.
2. CORS middleware validates the origin from `CORS_ORIGINS`.
3. The matching router receives it. Protected routes depend on `get_current_user`.
4. Pydantic validates the body/query/path before the handler runs.
5. The handler opens a SQLAlchemy `Session` via `get_db`, applies `user_id` scoping, and calls the relevant service.
6. The response model serialises ORM objects to the documented shape.
7. Exceptions become structured HTTP errors.

### 4.2 Router groups

- **Auth** — registration, login, profile, change password, persisted reset tokens.
- **Detect** — model status and leaf inference.
- **Diseases** — read-only information centre driven by the curated knowledge base.
- **History** — per-user analysis list/detail/delete/PDF.
- **Stats** — dashboard aggregates from stored analyses.
- **Assistant** — persisted chat turns with knowledge-base answers.
- **Farm** — manual/sample readings, summary, thresholds and alerts.
- **Notifications** — derived from farm rows, uncertain analyses, and real model state.
- **Settings** — per-user thresholds and disclaimer acknowledgement.
- **Reports** — filtered CSV and summary PDF exports.
- **Contact** — public contact form and project information.

### 4.3 Data model

| Table | Key fields | Notes |
|---|---|---|
| `users` | `id`, `name`, `email` unique, `password_hash`, `phone`, `farm_location` | One row per farmer |
| `analyses` | `user_id`, `status`, `prediction`, `confidence`, `severity`, `image_url`, `image_path`, `message`, `model_version` | `severity` intentionally stays null in this build |
| `chat_messages` | `user_id`, `role`, `content`, `analysis_id`, `suggestions` | Optional link to a real analysis |
| `contact_messages` | name/email/subject/message | Public form submissions |
| `password_reset_tokens` | `user_id`, `token_hash`, `expires_at`, `used_at` | SHA-256 digest only; 30-minute TTL |
| `farm_readings` | `user_id`, `source`, five metrics, `notes`, `recorded_at` | `source` is `manual` or `sample` |
| `user_settings` | `user_id` unique, six thresholds, `email_alerts`, `measurement_disclaimer_ack` | One row per user, created at registration |

Disease guidance is **not duplicated** into `analyses`; it is looked up from `disease_info.py` by canonical prediction name at read time. This avoids stale text when guidance is edited.

---

## 5. Frontend design

### 5.1 Persistent shell

`Layout.jsx` renders a fixed sidebar on desktop and a drawer on smaller screens. Navigation order is exactly:

1. Home
2. Dashboard
3. AI Disease Detection
4. Prediction Results
5. Disease Information
6. Prediction History
7. Farm Monitoring
8. Reports
9. My Profile
10. Settings
11. Logout

AI Assistant and Contact are secondary footer links so the original project features remain reachable without breaking the requested sidebar order.

### 5.2 Visual system

- Green/white agricultural palette with accent colours for status and charts.
- Cards, soft shadows, hover transitions, animated bars/charts and responsive grids.
- Recharts for dashboard and farm trend visualisation.
- Lucide React icons.
- CSS in `src/styles/global.css`, `pages.css` and `app.css`; breakpoints for desktop/tablet/mobile.
- Six labelled SVG reference visuals in `frontend/public/reference/` are explicitly illustrative, not predictions.

### 5.3 State and data access

- `AuthContext` loads the current user on startup and owns login/register/profile mutations.
- Page components fetch their own data with axios and keep local loading/error/empty states.
- A `401` response clears the token and returns the user to `/login`.
- Download helpers convert API blobs to temporary object URLs, then revoke them.

---

## 6. Machine-learning design

### 6.1 Bundled model

- File: `backend/models/EfficientNetV2B0_best.h5` (MIT-licensed source noted in `backend/models/README.md`).
- Architecture: EfficientNetV2B0 + GAP → Dense(128) → Dropout → Dense(10, softmax).
- Input: RGB 224×224, raw 0–255 pixels, no extra `preprocess_input` scaling.
- Output: 10 raw PlantVillage-style scores.

### 6.2 Inference pipeline

1. `validate_image_bytes()` rejects empty, oversized, or non-decodable files.
2. OpenCV decodes BGR/BGRA/grayscale to RGB, resizes with `INTER_AREA`, and batches to `(1, 224, 224, 3)`.
3. `MODEL_INPUT_RANGE=0-255` and `MODEL_PREPROCESS=none` preserve the checkpoint's expected scale.
4. `tf.keras.models.load_model(..., compile=False)` loads once behind a thread-safe singleton lock.
5. Raw 10 scores are mapped through `raw_classes.json`; every raw class maps to a canonical tomato-leaf name.
6. A stable softmax is applied only if the scores are not already probabilities.
7. `argmax` gives the index; confidence is the probability at that index.
8. An OpenCV vegetation/texture check rejects flat objects, colour cards and heavily blurred images while keeping the model's real confidence value.
9. Confidence `< 0.60`, an unsupported mapped value, or a result not confidently matching an enabled tomato-leaf condition → uncertain with no disease name. Otherwise the canonical label is returned.
10. Severity is only passed through if a model explicitly emits a severity output; this build stores `None`.

### 6.3 Training path

`scripts/prepare_dataset.py` maps raw PlantVillage-style folders into ten canonical folders. `scripts/train_cnn.py` trains a new ten-class CNN with augmentation, class weights, early stopping, evaluation plots, confusion matrix and precision/recall/F1. Metrics are computed from the supplied dataset; none are hard-coded. The class order is validated before training and saved to `tomato_cnn_classes.json`.

---

## 7. Security and privacy

- Passwords hashed with bcrypt; plaintext is never stored.
- JWT HS256 with configurable `SECRET_KEY` and separate normal/remember expiry.
- Reset tokens hashed with SHA-256, single-use, 30-minute expiry, single HTTP response shape to prevent account enumeration.
- Every user-scoped query includes `user_id`; cross-user access returns `404`.
- Uploads are stored as `{user_id}/{uuid}.{ext}` and served from `/uploads`.
- CORS origins are explicit; production should terminate TLS and use a strong secret.
- `DEV_PRINT_RESET_TOKEN` must be `false` in production.
- No analytics, third-party tracking, or fake telemetry is included.

---

## 8. Deployment topology

### Local development

```text
Browser :5173 ──► Vite dev server ──► Browser calls http://localhost:8000/api/*
Browser ─────────► Uvicorn :8000 ───► SQLite dev.db + uploads/
                              └────► TensorFlow model from backend/models/
```

### Docker production-style

```text
Internet ──► :3000 Nginx (frontend/dist) ──► :8000 Uvicorn ──► :3306 MySQL
                                                      ├──► /app/uploads volume
                                                      └──► /app/models read-only mount
```

Alembic runs before Uvicorn in the backend container. MySQL and upload volumes are persistent. Environment variables for secrets and model settings come from the root `.env` used by Compose.

---

## 9. Non-functional considerations

| Concern | Approach |
|---|---|
| Responsiveness | Sidebar drawer, fluid grids, card layouts, responsive charts |
| Availability | API boots even without TensorFlow/model; detection returns honest 503 |
| Performance | Model loaded once; DB queries indexed on `user_id`; history paginated |
| Maintainability | Router/service separation, typed schemas, central contract, migration files |
| Testability | Temporary SQLite DB and stub model in tests; real model smoke check separate |
| Safety | Treatment text includes chemical safety notes; uncertainty prevents false diagnosis |
| Extensibility | `source` field allows a future validated sensor gateway; settings support future alerts |

---

## 10. Key design decisions

1. **React retained as the JavaScript implementation layer** rather than rewriting the existing project in plain HTML files. It still produces standard HTML/CSS/JS and satisfies the frontend requirement while providing routing and state management.
2. **SQLite for local demo, MySQL for deployment** — low setup friction without weakening the production story.
3. **Ten-class bundled model with strict tomato-leaf guard** — preserves a real pretrained checkpoint, enables every bundled tomato class, and refuses low-confidence or unsupported images without naming a disease.
4. **No invented measurements** — severity, affected area and health score remain unavailable until validated segmentation exists.
5. **Manual/sample-only farm data** — charts are useful for demonstration but never presented as live sensor readings.
6. **Persisted reset tokens** — more robust than the original in-memory approach and safe across restarts and multiple workers.
