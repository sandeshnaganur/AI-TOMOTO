# TomatoCare AI

A complete full-stack final-year CSE project: a responsive farmer website that captures or uploads a tomato leaf photo, runs **real TensorFlow inference**, shows curated disease guidance, keeps a private prediction history, exports reports, and records clearly labelled farm observations.

**Stack:** React 18 + Vite (HTML5/CSS3/JavaScript) · FastAPI + SQLAlchemy 2.0 · MySQL/SQLite · TensorFlow/Keras + OpenCV · JWT/bcrypt · ReportLab · Docker Compose/Nginx

---

## 1. Honesty rules (read this first)

This project deliberately avoids fake results:

- The ten supported tomato-leaf classes, in fixed order, are:

  ```text
  Bacterial Spot · Early Blight · Healthy · Late Blight · Leaf Mold · Mosaic Virus · Septoria Leaf Spot · Spider Mites · Target Spot · Yellow Leaf Curl Virus
  ```

- The bundled model has ten raw outputs. `backend/models/raw_classes.json` maps every raw output to a canonical class above.
- Images not confidently recognised as one of those tomato-leaf conditions — including other leaves, objects and blurry photos — return `status: "uncertain"` with **no disease name**. A deterministic OpenCV vegetation/texture guard blocks flat green objects and colour cards before a label is accepted. Confidence below `CONFIDENCE_THRESHOLD` (default `0.60`) also returns `uncertain`.
- If the model cannot be loaded, `/api/detect` returns **503 `MODEL_UNAVAILABLE`**. It never fabricates a prediction.
- `affected_area`, `severity` and `health_score` are **always `Not Available`** in this build because no validated segmentation/measurement is implemented. Every analysis response includes a `measurement_note` explaining this.
- Farm Monitoring has **no physical IoT sensors**. Every row is `manual` or `sample`, visibly badged, with a permanent **NOT LIVE SENSOR READINGS** banner.
- Notifications are derived only from stored user data and real model availability.

See [`CONTRACT.md`](CONTRACT.md) for the full API contract.

---

## 2. Documentation

| Document | Purpose |
|---|---|
| [`CONTRACT.md`](CONTRACT.md) | Endpoint inventory, payloads, class order, honesty rules |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layers, components, data model, deployment design |
| [`docs/DATA_FLOW.md`](docs/DATA_FLOW.md) | Step-by-step data movement for every major flow |
| [`docs/DIAGRAMS.md`](docs/DIAGRAMS.md) | Mermaid context, architecture, use-case, sequence, ERD, DFD and deployment diagrams |
| [`docs/INSTALLATION.md`](docs/INSTALLATION.md) | VS Code setup, local/SQLite, Docker/MySQL, training, troubleshooting |
| [`docs/TESTING.md`](docs/TESTING.md) | Executed results plus manual test matrix |
| [`docs/PROJECT_REPORT.md`](docs/PROJECT_REPORT.md) | Academic report with aims, methodology, results and conclusion |
| [`docs/FUTURE_ENHANCEMENTS.md`](docs/FUTURE_ENHANCEMENTS.md) | Honest roadmap of unimplemented improvements |

---

## 3. Features

### Farmer website

- Green/white premium agricultural UI with animated cards, charts and responsive layouts.
- Requested top navigation on every page: **Home, Detect Disease, Disease Library, History, Reports**.
- Persistent sidebar keeps the full project navigation, including the secondary AI Assistant and Contact links.
- Home hero with a tomato-leaf photograph, **Get Started**, feature cards, real scan totals, live weather and a labelled photo gallery preview.
- Mobile drawer, notification bell, status badges, empty states and accessible form labels.

### AI and data

- Camera capture and drag-and-drop upload (JPG/JPEG/PNG, ≤ 10 MB).
- Real EfficientNetV2B0 checkpoint with OpenCV 224×224 preprocessing and raw 0–255 scaling.
- Ten canonical tomato-leaf classes, strict non-tomato rejection, confidence thresholding and curated guidance.
- Per-user dashboard, results detail, filtered history, CSV export and PDF reports.
- Disease library with ten labelled PlantVillage reference photographs plus offline SVG fallbacks, and a public leaf image gallery.
- Home dashboard with real scan totals, live date/time and free Open-Meteo weather (location search or browser geolocation). When the weather request fails the UI shows an error, never a guessed value.
- Manual/sample farm readings with averages, trend chart and configurable threshold alerts.
- Profile editing, change password, hashed persisted reset tokens, settings and derived notifications.

### Backend

- Eleven FastAPI routers with Pydantic v2 validation and automatic `/docs`.
- bcrypt password hashing, JWT bearer auth, explicit CORS and per-user ownership checks.
- SQLAlchemy 2.0 ORM with Alembic migrations `0001_initial` and `0002_platform_extensions`.
- SQLite for local demo, MySQL 8 in Docker Compose.
- Thread-safe lazy TensorFlow singleton; API boots even when ML dependencies are absent.

---

## 4. Project structure

```text
tomato-ai/
├── CONTRACT.md
├── README.md
├── docker-compose.yml
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATA_FLOW.md
│   ├── DIAGRAMS.md
│   ├── INSTALLATION.md
│   ├── PROJECT_REPORT.md
│   ├── TESTING.md
│   └── FUTURE_ENHANCEMENTS.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt                 # FastAPI, SQLAlchemy, OpenCV, PDF, etc.
│   ├── requirements-model.txt           # TensorFlow + matplotlib
│   ├── alembic.ini
│   ├── migrations/versions/
│   │   ├── 0001_initial.py
│   │   └── 0002_platform_extensions.py
│   ├── scripts/
│   │   ├── prepare_dataset.py
│   │   └── train_cnn.py
│   ├── dataset/README.md                 # 10,000-image preparation instructions
│   ├── models/
│   │   ├── EfficientNetV2B0_best.h5
│   │   ├── raw_classes.json
│   │   └── README.md
│   ├── uploads/                          # runtime: {user_id}/{uuid}.ext
│   └── app/
│       ├── main.py
│       ├── config.py
│       ├── database.py
│       ├── models.py
│       ├── schemas.py
│       ├── security.py
│       ├── deps.py
│       ├── routers/
│       │   ├── auth.py          detect.py       diseases.py
│       │   ├── history.py       stats.py        assistant.py
│       │   ├── farm.py          notifications.py reports.py
│       │   ├── settings.py      contact.py
│       ├── ml/
│       │   ├── model.py         preprocessing.py disease_info.py
│       └── services/
│           ├── pdf.py           assistant_kb.py
└── frontend/
    ├── package.json
    ├── nginx.conf
    ├── public/reference/                 # ten labelled SVG offline fallbacks
    ├── public/gallery/                   # labelled PlantVillage leaf photos + CREDITS.md
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── api/client.js
        ├── components/
        │   ├── WeatherCard.jsx           # live clock + Open-Meteo weather
        │   └── TreatmentGeneral.jsx      # shared after-detection care
        ├── context/AuthContext.jsx
        ├── pages/
        │   ├── Home.jsx          Dashboard.jsx   Detect.jsx
        │   ├── Results.jsx       Diseases.jsx    Gallery.jsx
        │   ├── History.jsx       FarmMonitoring.jsx Reports.jsx
        │   ├── Profile.jsx       Settings.jsx    Assistant.jsx
        │   ├── Contact.jsx       Login.jsx
        └── styles/
            ├── global.css       pages.css       app.css       enhancements.css
```

---

## 5. Quick start

### Option A — Local development with SQLite

Requires Python 3.11/3.12 and Node 18+.

```powershell
# Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pip install -r requirements-model.txt
copy .env.example .env
```

Use these key values in `backend/.env` for the zero-setup demo:

```dotenv
DATABASE_URL=sqlite:///./dev.db
AUTO_CREATE_TABLES=true
SECRET_KEY=replace-with-a-long-random-string-at-least-32-chars
MODEL_PATH=models/EfficientNetV2B0_best.h5
MODEL_INPUT_SIZE=224
MODEL_INPUT_RANGE=0-255
MODEL_PREPROCESS=none
MODEL_RAW_CLASSES_FILE=models/raw_classes.json
DEV_PRINT_RESET_TOKEN=true
```

```powershell
uvicorn app.main:app --reload --port 8000
```

In a second terminal:

```powershell
# Frontend
cd frontend
npm install
copy .env.example .env        # VITE_API_URL=http://localhost:8000
npm run dev                   # http://localhost:5173
```

Open <http://localhost:5173>, register, and start using the sidebar.

### Camera access

On the **Detect Disease** page, choose **Use camera** and click **Allow** when your browser asks for permission. The camera starts automatically when you open that tab. If you previously denied access, click the camera icon in the browser address bar and allow `localhost`. Camera access requires `localhost` or an HTTPS site; if no camera is available, upload a JPG/PNG leaf photo instead.

### Option B — Docker Compose with MySQL

Create a `.env` in the project root:

```dotenv
MYSQL_ROOT_PASSWORD=choose-a-root-password
MYSQL_PASSWORD=choose-a-database-password
SECRET_KEY=choose-a-long-random-jwt-secret
VITE_API_URL=http://localhost:8000
INSTALL_TENSORFLOW=1
```

```powershell
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | <http://localhost:3000> |
| API docs | <http://localhost:8000/docs> |
| MySQL | `localhost:3306` / database `tomato_ai` |

Alembic migrations run before Uvicorn. Full instructions are in [`INSTALLATION.md`](docs/INSTALLATION.md).

---

## 6. Environment variables

| Variable | Purpose | Default/example |
|---|---|---|
| `DATABASE_URL` | SQLAlchemy connection | `mysql+pymysql://...` / `sqlite:///./dev.db` |
| `SECRET_KEY` | JWT signing key | must be changed in production |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Standard session | `1440` |
| `REMEMBER_TOKEN_EXPIRE_MINUTES` | Remember-me session | `43200` |
| `UPLOAD_DIR` | Image storage | `uploads` |
| `CONFIDENCE_THRESHOLD` | Below this → uncertain | `0.60` |
| `MODEL_PATH` | Model file; empty disables detection | `models/EfficientNetV2B0_best.h5` |
| `MODEL_INPUT_SIZE` | Image size | `224` |
| `MODEL_INPUT_RANGE` | Pixel scaling for bundled model | `0-255` |
| `MODEL_PREPROCESS` | `none` or `efficientnet_v2` | `none` |
| `MODEL_RAW_CLASSES_FILE` | Raw 10-class name list | `models/raw_classes.json` |
| `AUTO_CREATE_TABLES` | Create tables at startup | `false` (use `true` only for local SQLite demo) |
| `CORS_ORIGINS` | Allowed frontend origins | localhost:5173 / localhost:3000 |
| `DEV_PRINT_RESET_TOKEN` | Print reset token locally | `true` locally, **false in production** |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | Optional assistant fallback | empty → curated KB only |
| `VITE_API_URL` | Frontend API base URL | `http://localhost:8000` |

---

## 7. AI integration and training

`backend/app/ml/model.py` loads the model once behind a thread-safe lock. OpenCV validates and preprocesses the image; raw scores are mapped through `raw_classes.json`; low-confidence, unsupported-class and non-tomato-looking outputs become `uncertain` with no disease name.

Final environment verification confirmed:

- TensorFlow loaded `EfficientNetV2B0_best.h5`.
- Input shape `(None, 224, 224, 3)`, output shape `(None, 10)`.
- A flat green object was rejected as `uncertain` with **no disease name** even though the classifier scored it `0.6301`; the OpenCV leaf-texture guard blocked it.
- A deterministic leaf-like textured image produced a real prediction from the loaded checkpoint.
- These checks prove the pipeline works; they are **not** an accuracy measurement. Historical model validation details are in [`backend/models/README.md`](backend/models/README.md).

To train your own ten-class tomato-leaf model:

```powershell
cd backend
python scripts\prepare_dataset.py --source "C:\path\to\raw\Tomato" --target dataset
python scripts\train_cnn.py --dataset dataset --epochs 30
```

Then set `MODEL_PATH=models/tomato_cnn.keras`, `MODEL_INPUT_RANGE=0-1`, `MODEL_PREPROCESS=none`, and clear `MODEL_RAW_CLASSES_FILE`. The class folder order must remain identical to the canonical list above.

### Ten-thousand-image dataset

`scripts/prepare_dataset.py` defaults to a balanced **10,000-image** training set:
1,000 images per class across the ten supported tomato-leaf classes. It copies
from a licensed raw PlantVillage-style folder you supply, writes a
`dataset_manifest.json` with exact counts, and fails loudly if the source does
not contain enough images. The 10,000 images themselves are **not bundled** in
this repository (they are large and separately licensed); the bundled
`EfficientNetV2B0_best.h5` checkpoint was trained on the PlantVillage tomato leaf
subset, whose source and licence are documented in
[`backend/models/README.md`](backend/models/README.md).

```powershell
python scripts\prepare_dataset.py --source "C:\path\to\raw\Tomato" --target dataset
python scripts\train_cnn.py --dataset dataset --epochs 30
```

Use `--expected-total 0 --sample-per-class 0` if you intentionally want every
available image instead of the 10,000-image balanced sample.

---

## 8. Authentication and privacy

- Registration bcrypt-hashes the password and creates a settings row.
- Login issues a JWT; the browser stores it and attaches it to every protected request.
- Every analysis, chat, farm reading and setting query is scoped to `user.id`; cross-user access returns `404`.
- Forgot-password tokens are **persisted as SHA-256 hashes**, expire after 30 minutes, and are single-use. The response is identical whether or not the email exists.
- Local demo prints the raw reset token to the server console. Production must disable this and add email/SMS delivery.
- Uploaded images are saved as `uploads/{user_id}/{uuid}.{ext}`.

---

## 9. Testing

Executed final results:

```powershell
cd backend
python -m unittest discover -s tests -v
# Ran 20 tests — OK

python -m compileall -q app scripts migrations\versions
# no output/errors
```

```powershell
cd frontend
npm run build
# Vite 6.4.6, 2085 modules transformed, built in 6.11s
```

Browser/camera/device responsiveness and labelled-image accuracy tests were **not** run in this environment. See [`docs/TESTING.md`](docs/TESTING.md) for the complete executed evidence and manual test matrix.

---

## 10. Deployment checklist

1. Set strong `SECRET_KEY`, MySQL passwords and CORS origins.
2. Keep `EfficientNetV2B0_best.h5` and `raw_classes.json` in `backend/models/`.
3. Set `DEV_PRINT_RESET_TOKEN=false` and add email/SMS delivery.
4. Run `docker compose up -d --build`; confirm Alembic applies `0002`.
5. Mount persistent volumes for MySQL and uploads.
6. Terminate TLS at a reverse proxy and restrict admin access.
7. Monitor `/api/health`, `/api/detect/status` and backend logs.
8. Back up the database, uploads and model directory together.

---

## 11. Known limitations

- No validated segmentation: affected area, severity and health score remain `Not Available`.
- No physical sensors: farm data is manual/sample only.
- No email/SMS provider is configured for reset tokens or contact notifications.
- GPU serving, model A/B testing and batch inference are not implemented.
- The curated disease guidance supports agriculture education; it is not a substitute for a local agronomist. Chemical treatments include safety precautions.
- Browser/manual UI tests and real-device responsiveness checks remain for the reviewer.

Planned work is documented in [`FUTURE_ENHANCEMENTS.md`](docs/FUTURE_ENHANCEMENTS.md).
#   t o m o t o 1  
 #   t o m o t o 1  
 #   A I - T O M O T O  
 #   A I - T O M O T O  
 