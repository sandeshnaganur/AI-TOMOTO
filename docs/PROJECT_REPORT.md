# Project Report

**Title:** TomatoCare AI  
**System:** Responsive farmer web application with FastAPI backend, TensorFlow CNN inference and MySQL/SQLite persistence  
**Institution context:** APS College of Engineering, Bengaluru — Computer Science and Engineering  
**Report version:** 1.0  
**Date:** 23 November 2026

---

## Abstract

Tomato leaf diseases reduce crop yield when they are detected late. This project delivers a full-stack decision-support website where a farmer can capture or upload a leaf photograph, receive a prediction from a real trained classifier, read curated treatment guidance, store a private history, export reports, and record manual farm observations.

The frontend is a responsive React 18/Vite single-page application with a persistent eleven-destination sidebar. The backend is a FastAPI service using SQLAlchemy 2.0, JWT authentication, bcrypt password hashing, ReportLab exports and a lazily loaded TensorFlow/Keras model with OpenCV preprocessing. MySQL is used in the containerised deployment; SQLite is available for local development.

The system deliberately avoids fabricated data. Ten canonical tomato-leaf classes are supported: Bacterial Spot, Early Blight, Healthy, Late Blight, Leaf Mold, Mosaic Virus, Septoria Leaf Spot, Spider Mites, Target Spot and Yellow Leaf Curl Virus. Images not confidently recognised as one of those tomato-leaf conditions, unsupported raw outputs and low-confidence results become `uncertain` with no disease name. Affected area, severity and health score are reported as **Not Available** because no validated segmentation or measurement method exists. Farm Monitoring uses only clearly labelled manual or sample observations and displays a permanent NOT LIVE banner.

Final verification in the development environment recorded 20/20 backend API tests passing, a clean Python compile check, a successful Vite production build, and a successful real checkpoint load. The real guard rejected a flat green object with no disease name, while a textured leaf-like image produced a real model prediction.

---

## 1. Introduction

Early detection of foliar disease helps farmers intervene before symptoms spread. Traditional diagnosis depends on expert visits, which are slow and expensive. Image-based machine learning can provide a first-pass screening tool, but a student project must also be honest about its limits: a classifier output is not a laboratory diagnosis, and a confidence percentage is not a severity measurement.

This project addresses both the technical and ethical sides of the problem. It provides an end-to-end application while enforcing explicit rules that prevent invented predictions, invented confidence, fake sensor readings, or fabricated measurements.

### 1.1 Problem statement

Design and implement a web-based system that:

1. Allows farmers to register, log in and manage a profile.
2. Accepts a leaf image through camera capture or file upload.
3. Classifies it with a real trained model into one of ten supported tomato-leaf conditions.
4. Reports uncertain cases without assigning a disease name.
5. Provides disease information, prediction history, dashboard analytics and exportable reports.
6. Displays farm observations that are clearly labelled as manual or sample data.
7. Runs on desktop, tablet and mobile screens.

---

## 2. Aim and objectives

**Aim:** Build an integrated, demonstrable and honest AI-assisted tomato leaf disease prediction platform.

**Objectives:**

- Implement a premium green/white responsive farmer interface with the exact requested navigation order.
- Build a secure FastAPI backend with per-user data ownership.
- Integrate a real TensorFlow model with OpenCV preprocessing and fixed class ordering.
- Persist analyses, settings, farm readings and reset tokens in a relational database.
- Provide CSV/PDF reports derived only from stored data.
- Maintain a curated disease information centre for the ten supported tomato-leaf classes.
- Document architecture, data flow, API contract, installation, testing and future work.
- Avoid all fabricated predictions, measurements and live-sensor claims.

---

## 3. Scope

### 3.1 In scope

- React SPA with public and protected routes.
- JWT auth, registration, forgot/reset, change password and profile editing.
- Leaf camera/upload and real model inference.
- Ten-class canonical mapping from the ten-output bundled checkpoint.
- Disease centre, results page, history, dashboard, reports and notifications.
- Manual/sample farm monitoring with threshold-based alerts.
- SQLite local development, MySQL container deployment, Alembic migrations.
- Optional ten-class CNN training pipeline with real evaluation metrics.
- Mermaid diagrams and VS Code-oriented execution/testing documentation.

### 3.2 Out of scope

- Physical IoT hardware or paid weather providers. Live weather is consumed from the free Open-Meteo API.
- Validated lesion segmentation, affected-area percentage or health-score calculation.
- Email/SMS delivery for password reset.
- Model retraining from user uploads (active learning).
- Clinical/agronomic certification or autonomous pesticide recommendation.
- GPU autoscaling, A/B model serving and batch inference.

---

## 4. Technology stack

| Layer | Technology | Reason |
|---|---|---|
| Frontend | HTML5, CSS3, JavaScript, React 18, Vite | Component reuse, fast build, responsive SPA |
| Charts/icons | Recharts, Lucide React | Clear visual analytics and consistent iconography |
| Backend | Python, FastAPI, Pydantic v2 | Typed contracts, automatic OpenAPI docs, async-friendly |
| ORM/migrations | SQLAlchemy 2.0, Alembic | Portable schema and versioned migrations |
| Database | MySQL 8 (deployment), SQLite (local) | Production durability and zero-setup demo |
| AI | TensorFlow/Keras, OpenCV, NumPy | Real inference and image preprocessing |
| Auth | bcrypt, PyJWT | Hashed passwords and bearer tokens |
| Reports | ReportLab, CSV module | Printable PDF and spreadsheet export |
| Deployment | Docker Compose, Nginx, Uvicorn | Reproducible multi-service stack |
| Tooling | VS Code, unittest, Mermaid | Development, testing and documentation |

---

## 5. Requirements analysis

### 5.1 Functional requirements

| ID | Requirement | Implementation |
|---|---|---|
| FR-01 | Farmer registration/login | `/api/auth/*`, Login page, AuthContext |
| FR-02 | Password recovery and change | Persisted hashed tokens, reset/change endpoints |
| FR-03 | Leaf capture/upload | Camera API + drag/drop in Detect page |
| FR-04 | Real classification | TensorFlow wrapper and bundled checkpoint |
| FR-05 | Exact ten tomato-leaf classes | `MODEL_CLASSES` shared order and raw-class mapping |
| FR-06 | Honest uncertainty | Confidence gate, strict tomato-leaf guard and unsupported-class checks |
| FR-07 | Disease guidance | Curated knowledge base + Disease Information page |
| FR-08 | Results/history | Results list/detail and paginated History page |
| FR-09 | Dashboard analytics | `/api/stats` with charts and recent activity |
| FR-10 | Reports | CSV and summary PDF exports |
| FR-11 | Farm monitoring | Manual/sample readings, averages, alerts, charts |
| FR-12 | Profile/settings | Profile edit, change password, thresholds |
| FR-13 | Notifications | Derived from real stored rows and model state |
| FR-14 | Responsive UI | Sidebar drawer, fluid grids, breakpoints |

### 5.2 Non-functional requirements

- **Security:** hashed passwords, JWT, explicit CORS, user-scoped queries.
- **Reliability:** API boots without TensorFlow/model and reports 503 instead of guessing.
- **Usability:** clear empty states, loading states, badges, labels and error messages.
- **Maintainability:** modular routers, typed schemas, central contract, documented diagrams.
- **Portability:** SQLite locally, MySQL in Docker, environment-driven config.
- **Integrity:** measurement fields never populated without validated measurement.

---

## 6. System design

### 6.1 Architecture summary

The application follows a three-tier architecture:

1. **Presentation** — React pages, Layout/sidebar, axios client.
2. **Application** — FastAPI routers, Pydantic validation, security dependency, ML/report services.
3. **Data** — ORM entities, MySQL/SQLite, uploads, model files.

Detailed diagrams are in [`DIAGRAMS.md`](DIAGRAMS.md): context, layered architecture, use-case overview, detection sequence, auth/reset sequence, farm sequence, ERD, DFD and deployment topology.

### 6.2 Navigation structure

The sidebar contains exactly:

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

AI Assistant and Contact remain available as secondary links so pre-existing features are not lost.

### 6.3 Database design

Seven tables support the application:

- `users` — farmer identity and bcrypt hash.
- `analyses` — prediction metadata, confidence, image path and status.
- `chat_messages` — assistant conversation with optional analysis grounding.
- `contact_messages` — public contact submissions.
- `password_reset_tokens` — SHA-256 token digest, expiry and use marker.
- `farm_readings` — labelled manual/sample metrics.
- `user_settings` — one row per farmer for thresholds and preferences.

The complete ERD is in `DIAGRAMS.md` §7. Alembic migration `0002_platform_extensions` adds the last three tables.

---

## 7. AI model and methodology

### 7.1 Bundled model

The repository configuration points to `EfficientNetV2B0_best.h5`, a real pretrained EfficientNetV2B0 classifier with ten PlantVillage-style outputs. Its source and MIT licence reference are recorded in `backend/models/README.md`. That file reports 97.38% validation accuracy from the source and a historical local check of 36 labelled images; those figures are cited, not reproduced by this build's automated tests.

### 7.2 Preprocessing

OpenCV performs all image operations:

1. Decode bytes to RGB (handling grayscale and alpha).
2. Reject empty, oversized (>10 MB) or corrupt uploads.
3. Resize to 224×224 with `INTER_AREA`.
4. Preserve raw 0–255 scaling (`MODEL_INPUT_RANGE=0-255`, `MODEL_PREPROCESS=none`).
5. Add a batch dimension.
6. Measure vegetation coverage and internal edge texture to reject flat objects and blurred images before accepting a label.

### 7.3 Class mapping and decision logic

`raw_classes.json` contains the model's ten raw output names. Every raw class maps to a canonical app class. For each prediction:

- Scores are used as probabilities if already normalised, otherwise softmax is applied.
- `argmax` selects the top index and confidence.
- A failed OpenCV leaf-texture guard, confidence below `0.60`, an unsupported mapped value, or a result not confidently matching an enabled tomato-leaf condition → uncertain, no label.
- Otherwise the canonical label and curated guidance are returned.
- Severity, affected area and health score are never inferred.

The exact order is:

```text
0 Bacterial Spot
1 Early Blight
2 Healthy
3 Late Blight
4 Leaf Mold
5 Mosaic Virus
6 Septoria Leaf Spot
7 Spider Mites
8 Target Spot
9 Yellow Leaf Curl Virus
```

### 7.4 Custom CNN path

For users who train their own model, `scripts/prepare_dataset.py` maps raw folders into the canonical ten folders, and `scripts/train_cnn.py` trains a compact CNN with:

- 224×224 normalised input.
- In-model random flip/rotation/zoom/contrast augmentation.
- Four convolutional blocks with batch norm, dropout and max pooling.
- Class weights for imbalance.
- Early stopping and evaluation.
- Accuracy/loss plots, labelled confusion matrix, precision/recall/F1 and saved metrics.

No metric is hard-coded in the source; all values come from the supplied dataset.

---

## 8. Implementation details

### 8.1 Backend modules

- `main.py` registers eleven routers, CORS, uploads and health check.
- `routers/auth.py` handles registration, JWT login, persisted reset tokens, profile and password change.
- `routers/detect.py` validates uploads, calls the ML wrapper and persists analyses.
- `routers/history.py`, `stats.py`, `reports.py`, `notifications.py` derive reads from stored analyses.
- `routers/diseases.py` exposes the curated information centre.
- `routers/farm.py` handles manual/sample readings, summary and threshold alerts.
- `routers/settings.py` persists farmer thresholds.
- `services/pdf.py` builds per-analysis and summary PDFs.
- `ml/model.py` implements the lazy singleton, mapping and honesty rules.

### 8.2 Frontend modules

- `components/Layout.jsx` implements the persistent sidebar, mobile drawer, topbar and notification panel.
- `App.jsx` defines public/protected routing.
- `pages/*.jsx` implement each requested destination plus Assistant and Contact.
- `api/client.js` centralises JWT handling, image URLs and blob downloads.
- `styles/global.css`, `pages.css`, `app.css` define the green/white design system and responsive breakpoints.
- Six labelled SVG reference visuals live in `public/reference/`.

### 8.3 Honesty enforcement in the UI

- Results show "Actual model confidence" and `Not Available` for the three unavailable measurements.
- The uncertainty state explicitly says no disease name is being reported.
- Farm Monitoring displays a permanent MANUAL / SAMPLE DATA — NOT LIVE SENSOR READINGS banner.
- Settings requires acknowledgement that affected area, severity and health score remain Not Available.
- Reports state that only the farmer's own analyses are exported.

---

## 9. Testing and results

### 9.1 Executed verification

| Check | Result |
|---|---|
| Backend unittest suite | 20 tests, **OK** |
| Python compile check | Passed with no output |
| Frontend `npm run build` | Vite 6.4.6, 2085 modules, built in 6.11 s |
| Real model load | Input `(None,224,224,3)`, output `(None,10)` |
| Real inference guard check | Flat green object rejected with no disease name; textured leaf-like image returned a real prediction |

Full details and the manual test matrix are in [`TESTING.md`](TESTING.md).

### 9.2 Interpretation

- The API tests validate auth isolation, detection pipeline branches, PDF/CSV generation, disease centre order, farm ownership, settings validation, reset-token behaviour and privacy.
- The build verifies that all frontend routes and components compile.
- The real model smoke check confirms the checkpoint is loadable and the mapping/threshold logic functions with a real tensor.
- No claim is made that browser/manual UI cases or labelled-image accuracy evaluation have been completed in this environment.

---

## 10. Deployment

Local development uses SQLite and two terminals (Uvicorn and Vite). Container deployment uses Docker Compose with MySQL, a backend image, and an Nginx-served frontend on port 3000. Alembic runs before Uvicorn. Model files and uploads are mounted/persistent volumes.

Exact commands and environment values are in [`INSTALLATION.md`](INSTALLATION.md). Production must set a strong `SECRET_KEY`, disable `DEV_PRINT_RESET_TOKEN`, restrict CORS, terminate TLS, and back up the database plus uploads.

---

## 11. Conclusion

The project delivers a complete, documented farmer-facing application for tomato leaf disease screening. Its strongest design property is honesty: it uses a real model but refuses to guess, labels all demo data, and leaves unavailable measurements explicitly unavailable. The modular architecture makes future improvements—validated segmentation, real sensors, email delivery and model versioning—straightforward without changing the public contract.

---

## 12. References

1. PlantVillage tomato leaf dataset and the MIT-licensed source model noted in `backend/models/README.md`.
2. FastAPI documentation — <https://fastapi.tiangolo.com/>
3. SQLAlchemy 2.0 documentation — <https://docs.sqlalchemy.org/>
4. TensorFlow/Keras documentation — <https://www.tensorflow.org/api_docs/python/tf/keras>
5. OpenCV documentation — <https://docs.opencv.org/>
6. React documentation — <https://react.dev/>
7. Vite documentation — <https://vite.dev/>
8. ReportLab documentation — <https://docs.reportlab.com/>
9. Mermaid documentation — <https://mermaid.js.org/>

---

## Appendix A — Linked documents

- [`CONTRACT.md`](../CONTRACT.md) — API contract and class order
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — layered design and decisions
- [`DATA_FLOW.md`](DATA_FLOW.md) — data movement and transformation
- [`DIAGRAMS.md`](DIAGRAMS.md) — Mermaid diagrams
- [`INSTALLATION.md`](INSTALLATION.md) — VS Code and Docker setup
- [`TESTING.md`](TESTING.md) — executed and manual test cases
- [`FUTURE_ENHANCEMENTS.md`](FUTURE_ENHANCEMENTS.md) — roadmap

## Appendix B — Canonical class order

`Bacterial Spot · Early Blight · Healthy · Late Blight · Leaf Mold · Mosaic Virus · Septoria Leaf Spot · Spider Mites · Target Spot · Yellow Leaf Curl Virus`

This order must remain identical in `MODEL_CLASSES`, dataset folders, `prepare_dataset.py`, `train_cnn.py`, `raw_classes.json` mapping and frontend filter lists.
