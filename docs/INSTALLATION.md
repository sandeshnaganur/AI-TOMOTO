# Installation and VS Code Execution Guide

This guide assumes Windows + VS Code, but the commands also work on macOS/Linux with the noted path changes.

---

## 1. Prerequisites

| Tool | Recommended version | Purpose |
|---|---|---|
| Python | 3.11 or 3.12 (3.14 also worked in final verification) | Backend + TensorFlow |
| Node.js | 18+ (Node with npm) | Frontend build/dev server |
| VS Code | Current stable | Editor, terminals, debugger |
| Git | Optional | Version control |
| MySQL | 8.0 or Docker | Production database |
| Docker Desktop | Optional | One-command MySQL/API/frontend stack |

Recommended VS Code extensions: **Python**, **Pylance**, **ESLint**, **Prettier**, **Markdown Preview Mermaid Enhanced**, and optionally **Thunder Client** for API testing.

---

## 2. Open the project

If you have a Git remote:

```powershell
git clone <your-repository-url> tomato-ai
cd tomato-ai
code .
```

If you received the folder directly:

```powershell
cd "C:\Users\cw\OneDrive\Documents\Default Project\tomato-ai"
code .
```

In VS Code, use **File → Open Folder** and select `tomato-ai`.

---

## 3. Backend setup (local SQLite demo)

Open a VS Code terminal in `backend/`.

### 3.1 Create and activate a virtual environment

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

On macOS/Linux:

```bash
source .venv/bin/activate
```

If PowerShell blocks activation, run once:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

### 3.2 Install dependencies

```powershell
pip install -r requirements.txt
pip install -r requirements-model.txt
```

`requirements-model.txt` installs TensorFlow, needed for real detection. The API can still boot without it, but `/api/detect` will honestly return `503 MODEL_UNAVAILABLE`.

### 3.3 Create `backend/.env`

Copy `.env.example` to `.env`, then use these values for the fastest local demo:

```dotenv
DATABASE_URL=sqlite:///./dev.db
SECRET_KEY=replace-with-a-long-random-string-at-least-32-chars
ACCESS_TOKEN_EXPIRE_MINUTES=1440
REMEMBER_TOKEN_EXPIRE_MINUTES=43200
UPLOAD_DIR=uploads
CONFIDENCE_THRESHOLD=0.60

MODEL_PATH=models/EfficientNetV2B0_best.h5
MODEL_INPUT_SIZE=224
MODEL_INPUT_RANGE=0-255
MODEL_PREPROCESS=none
MODEL_RAW_CLASSES_FILE=models/raw_classes.json

LLM_API_KEY=
LLM_BASE_URL=
LLM_MODEL=

AUTO_CREATE_TABLES=true
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
DEV_PRINT_RESET_TOKEN=true
```

> `DEV_PRINT_RESET_TOKEN=true` is for local demonstration only. In production set it to `false` and connect an email/SMS provider.

### 3.4 Prepare the database

For the SQLite demo above, no command is needed: tables are created at startup because `AUTO_CREATE_TABLES=true`.

For MySQL, set `AUTO_CREATE_TABLES=false` and run:

```powershell
alembic upgrade head
```

Migration `0002_platform_extensions` creates `password_reset_tokens`, `farm_readings` and `user_settings`.

### 3.5 Start the API

```powershell
uvicorn app.main:app --reload --port 8000
```

Verify in a browser:

- Swagger UI: <http://localhost:8000/docs>
- Health: <http://localhost:8000/api/health>
- Model status: <http://localhost:8000/api/detect/status>

Expected model status when TensorFlow and the checkpoint are present:

```json
{
  "model_available": true,
  "model_name": "EfficientNetV2B0_best",
  "classes": [
    "Bacterial Spot",
    "Early Blight",
    "Healthy",
    "Late Blight",
    "Leaf Mold",
    "Mosaic Virus",
    "Septoria Leaf Spot",
    "Spider Mites",
    "Target Spot",
    "Yellow Leaf Curl Virus"
  ],
  "confidence_threshold": 0.6,
  "input_size": 224
}
```

---

## 4. Frontend setup

Open a second VS Code terminal in `frontend/`.

```powershell
cd frontend
npm install
```

Create `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:8000
```

Start the dev server:

```powershell
npm run dev
```

Open <http://localhost:5173>.

Register a farmer account, then use the sidebar to navigate the eleven requested destinations.

---

## 5. Optional VS Code launch configuration

Create `.vscode/launch.json` in the project root:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "FastAPI: Uvicorn",
      "type": "debugpy",
      "request": "launch",
      "module": "uvicorn",
      "args": ["app.main:app", "--reload", "--port", "8000"],
      "cwd": "${workspaceFolder}/backend",
      "python": "${workspaceFolder}/backend/.venv/Scripts/python.exe",
      "justMyCode": false
    },
    {
      "name": "Frontend: Vite",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "dev"],
      "cwd": "${workspaceFolder}/frontend",
      "console": "integratedTerminal"
    }
  ]
}
```

On macOS/Linux change the Python path to `${workspaceFolder}/backend/.venv/bin/python`. Then press **F5** and choose the configuration.

---

## 6. Docker alternative

Create a `.env` file in the **project root** (next to `docker-compose.yml`):

```dotenv
MYSQL_ROOT_PASSWORD=choose-a-root-password
MYSQL_PASSWORD=choose-a-database-password
SECRET_KEY=choose-a-long-random-jwt-secret
VITE_API_URL=http://localhost:8000
INSTALL_TENSORFLOW=1
```

Then:

```powershell
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | <http://localhost:3000> |
| API docs | <http://localhost:8000/docs> |
| MySQL | `localhost:3306`, database `tomato_ai` |

Compose mounts `backend/models` read-only and stores MySQL/ uploads in named volumes. Alembic runs before Uvicorn.

---

## 7. Training your own ten-class CNN

The bundled model works out of the box. To train a replacement, supply a
licensed raw dataset; the repository does **not** bundle the 10,000 training
images. Full source, citation and licence details are in
[`backend/dataset/README.md`](../backend/dataset/README.md).

### 7.1 Prepare the 10,000-image dataset

```powershell
cd backend
python scripts\prepare_dataset.py --source "C:\path\to\raw\Tomato" --target dataset
```

By default this copies a balanced **1,000 images per class = 10,000 images**.
The target must contain exactly:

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
└── dataset_manifest.json    # written by prepare_dataset.py
```

The script writes `dataset_manifest.json` with the source path, per-class limits,
available counts, copied counts and total. It stops with an error if the source
does not contain enough images. To use a smaller licensed set instead:

```powershell
python scripts\prepare_dataset.py --source "C:\path\to\raw\Tomato" --target dataset --expected-total 2000
python scripts\prepare_dataset.py --source "C:\path\to\raw\Tomato" --target dataset --expected-total 0 --sample-per-class 0
```

### 7.2 Train

```powershell
python scripts\train_cnn.py --dataset dataset --epochs 30 --expected-total 10000
```

Training validates the manifest and image count before starting. The metrics
file records `dataset_total` and `expected_total`; no accuracy is hard-coded.

Outputs in `backend/models/`:

- `tomato_cnn.keras`
- `tomato_cnn_classes.json`
- `tomato_cnn_metrics.json`
- `training_history.png`
- `confusion_matrix.png`

### 7.3 Point the app at it

```dotenv
MODEL_PATH=models/tomato_cnn.keras
MODEL_INPUT_SIZE=224
MODEL_INPUT_RANGE=0-1
MODEL_PREPROCESS=none
MODEL_RAW_CLASSES_FILE=
```

Restart the backend. Metrics in `tomato_cnn_metrics.json` come from your evaluation run; the application never hard-codes accuracy.

---

## 8. Verification commands

From `backend/`:

```powershell
python -m unittest discover -s tests -v
python -m compileall -q app scripts migrations\versions
```

From `frontend/`:

```powershell
npm run build
```

Recorded final results in this environment:

- Backend: **Ran 20 tests — OK**
- Compile check: no errors
- Frontend: Vite 6.4.6, 2085 modules transformed, built in 6.11 s
- Real model smoke check: loaded `(None,224,224,3) → (None,10)`; a flat green object was rejected as `uncertain` with no disease name and a leaf-like textured image returned a real prediction

The real inference check verifies the pipeline only. It is **not** an accuracy measurement.

---

## 9. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `/api/detect/status` shows `model_available: false` | Wrong `MODEL_PATH`, missing HDF5 file, or TensorFlow import failed | Check paths, install `requirements-model.txt`, inspect backend logs |
| Detection returns `503 MODEL_UNAVAILABLE` | No real model loaded | Same as above. The app never invents a prediction |
| TensorFlow DLL/Application Control error | Local security policy or unsupported Python build | Use Python 3.11/3.12 and a clean venv; if blocked, leave `MODEL_PATH` empty and use the API without detection |
| CORS error in browser | `VITE_API_URL` or `CORS_ORIGINS` mismatch | Both must include the exact frontend origin |
| MySQL connection refused | Wrong credentials/port or container not healthy | Check `.env`, Compose logs, and `3306` |
| JWT 401 loop in browser | Stale token in `localStorage` | Clear site data or use a private window, then log in again |
| Reset token not visible | `DEV_PRINT_RESET_TOKEN=false` or logs hidden | Enable locally; production requires an email/SMS provider |
| Alembic says revision missing | `0002_platform_extensions.py` not present | Restore `backend/migrations/versions/` and rerun `alembic upgrade head` |
| `npm run build` fails | Node modules missing or wrong Node version | Delete `node_modules`, run `npm install`, use Node 18+ |
| Port already in use | Another process on 8000/5173/3000 | Stop it or pass a different `--port` |

---

## 10. First-run checklist

- [ ] Backend health returns `status: ok`
- [ ] Model status reports ten canonical tomato-leaf classes
- [ ] Registration creates a settings row
- [ ] Login returns a JWT and redirects correctly
- [ ] Leaf upload creates a real analysis with `measurement_note`
- [ ] Uncertain result shows no disease name
- [ ] History, results, reports and PDF downloads are user-scoped
- [ ] Disease Library shows all ten classes with labelled PlantVillage photos and full guidance
- [ ] Leaf Gallery shows two labelled photos for each of the ten conditions
- [ ] Home shows real totals and either live Open-Meteo weather or a clear failure message
- [ ] Reports shows totals, disease-wise statistics, image/disease/confidence/treatment rows and both export buttons
- [ ] Farm page shows the NOT LIVE banner and `Manual`/`Sample` badges
- [ ] Top navigation shows exactly Home, Detect Disease, Disease Library, History and Reports
- [ ] Mobile drawer opens/closes and layout has no horizontal overflow
