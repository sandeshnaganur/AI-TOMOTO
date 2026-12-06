# Diagrams

All diagrams use [Mermaid](https://mermaid.js.org/) and can be pasted into a Markdown viewer that supports Mermaid (GitHub, VS Code Markdown Preview Mermaid Enhanced, or mermaid.live).

---

## 1. System context

```mermaid
flowchart LR
    Farmer["Farmer<br/>desktop / tablet / phone"]

    subgraph System["TomatoCare AI"]
        UI["React SPA<br/>pages + sidebar + charts"]
        API["FastAPI REST API<br/>routers + services"]
        ML["TensorFlow / OpenCV<br/>leaf classifier"]
        DB[("MySQL / SQLite<br/>users, analyses, readings")]
        Uploads[("Uploads<br/>per-user images")]
        Model[("Model files<br/>HDF5 + class map")]
    end

    Farmer -->|"HTTP / HTTPS"| UI
    UI -->|"JSON / multipart"| API
    API -->|"SQL"| DB
    API -->|"read / write"| Uploads
    API -->|"load once"| Model
    API -->|"image batch"| ML
    ML -->|"10 scores + mapping"| API
    UI -->|"display /uploads"| Uploads
```

**Boundary note:** there is no IoT sensor or automatic telemetry source. The browser fetches live weather directly from Open-Meteo; those values are never used for disease classification.

---

## 2. Layered architecture

```mermaid
flowchart TD
    subgraph Presentation["Presentation layer"]
        L["Layout / sidebar / mobile drawer"]
        P["Pages: Home, Dashboard, Detect, Results,<br/>Diseases, History, Farm, Reports,<br/>Profile, Settings, Assistant, Contact"]
        C["API client + AuthContext"]
    end

    subgraph Application["Application layer"]
        R["FastAPI routers"]
        S["Pydantic schemas + validation"]
        SEC["JWT + bcrypt + ownership checks"]
        SV["Services: ML wrapper, disease info,<br/>assistant KB, PDF builder"]
    end

    subgraph Data["Data layer"]
        ORM["SQLAlchemy ORM + Alembic"]
        SQL[("MySQL production / SQLite local")]
        FILE[("Uploaded images")]
        MODEL[("EfficientNetV2B0_best.h5<br/>raw_classes.json")]
    end

    L --> P --> C
    C --> R
    R --> S
    R --> SEC
    R --> SV
    SV --> ORM
    SEC --> ORM
    ORM --> SQL
    R --> FILE
    SV --> MODEL
```

---

## 3. Use-case overview

Mermaid does not provide a dedicated use-case diagram type in every viewer, so the system boundary is expressed as a flowchart.

```mermaid
flowchart LR
    Farmer(("Farmer"))
    Admin(("Administrator /<br/>researcher"))

    subgraph Boundary["TomatoCare AI system boundary"]
        UC1["Create account / login"]
        UC2["Capture or upload leaf"]
        UC3["Receive real prediction<br/>or honest uncertain result"]
        UC4["Review results and history"]
        UC5["Read disease information"]
        UC6["Enter manual farm readings"]
        UC7["Load labelled sample data"]
        UC8["Export CSV / PDF reports"]
        UC9["Manage profile and settings"]
        UC10["Ask agriculture assistant"]
        UC11["Train a custom ten-class CNN"]
        UC12["Deploy and monitor the service"]
    end

    Farmer --> UC1
    Farmer --> UC2
    Farmer --> UC3
    Farmer --> UC4
    Farmer --> UC5
    Farmer --> UC6
    Farmer --> UC7
    Farmer --> UC8
    Farmer --> UC9
    Farmer --> UC10
    Admin --> UC11
    Admin --> UC12
```

---

## 4. Leaf detection sequence

```mermaid
sequenceDiagram
    participant F as Farmer
    participant UI as React /detect page
    participant API as FastAPI /api/detect
    participant ML as ML wrapper
    participant TF as TensorFlow model
    participant DB as SQLite / MySQL
    participant FS as Uploads directory

    F->>UI: Capture photo or choose file
    UI->>API: GET /api/detect/status
    API-->>UI: model_available, 10 classes, threshold

    alt Model not available
        UI-->>F: Honest unavailable banner
    else Model available
        UI->>API: POST /api/detect (multipart file + JWT)
        API->>API: Check type and 10 MB limit
        API->>ML: predict_image(bytes)
        ML->>ML: Validate + OpenCV decode/resize
        ML->>TF: predict(batch)
        TF-->>ML: 10 raw scores
        ML->>ML: Map raw names → 10 canonical classes
        alt Confidence < 0.60 or not a confident tomato leaf
            ML-->>API: status=uncertain, prediction=null
        else Supported class
            ML-->>API: prediction, confidence, severity=null
        end
        API->>FS: Write {user_id}/{uuid}.ext
        API->>DB: Insert analyses row
        API-->>UI: AnalysisOut + measurement_note
        UI-->>F: Result card or uncertain message
    end
```

---

## 5. Registration and password reset sequence

```mermaid
sequenceDiagram
    participant F as Farmer
    participant UI as React auth pages
    participant API as FastAPI /api/auth
    participant DB as Database
    participant Console as Server console (local only)

    F->>UI: Register
    UI->>API: POST /auth/register
    API->>DB: Insert users (bcrypt hash)
    API->>DB: Insert user_settings
    API-->>UI: 201 UserOut
    UI->>API: POST /auth/login
    API-->>UI: JWT + expires_in
    UI->>UI: Store token, redirect

    F->>UI: Forgot password
    UI->>API: POST /auth/forgot-password
    API->>DB: Delete old tokens, insert SHA256 digest + 30 min expiry
    opt DEV_PRINT_RESET_TOKEN=true
        API->>Console: Print raw one-time token
    end
    API-->>UI: Generic confirmation message

    F->>UI: Enter token + new password
    UI->>API: POST /auth/reset-password
    API->>DB: Verify digest, expiry, used_at
    API->>DB: Update password hash, mark token used
    API-->>UI: 200 success
```

---

## 6. Farm monitoring sequence

```mermaid
sequenceDiagram
    participant F as Farmer
    participant UI as React /farm page
    participant API as FastAPI /api/farm
    participant DB as Database
    participant N as /api/notifications

    F->>UI: Type field observation
    UI->>UI: Validate numeric ranges locally
    UI->>API: POST /farm/readings {source: manual}
    API->>DB: Insert labelled manual row
    API-->>UI: 201 FarmReadingOut

    F->>UI: Click "Load labelled sample data"
    UI->>API: POST /farm/sample
    API->>DB: Replace only source=sample rows (7 fixed rows)
    API-->>UI: 201 sample items

    UI->>API: GET /farm/summary + GET /farm/readings
    API->>DB: Latest row, averages, count
    API->>DB: Load user_settings thresholds
    API-->>UI: Summary with NOT LIVE disclaimer + source-labelled rows
    UI->>N: GET /notifications (via shared layout)
    N-->>UI: Alerts derived from same stored rows
```

---

## 7. Entity relationship diagram

```mermaid
erDiagram
    USERS ||--o{ ANALYSES : owns
    USERS ||--o{ CHAT_MESSAGES : chats
    USERS ||--o{ FARM_READINGS : records
    USERS ||--o| USER_SETTINGS : configures
    USERS ||--o{ PASSWORD_RESET_TOKENS : resets
    ANALYSES |o--o{ CHAT_MESSAGES : grounds

    USERS {
        int id PK
        string email UK
        string name
        string password_hash
        string phone
        string farm_location
        datetime created_at
    }
    ANALYSES {
        int id PK
        int user_id FK
        string status
        string prediction
        float confidence
        string severity
        string image_url
        string image_path
        datetime created_at
    }
    CHAT_MESSAGES {
        int id PK
        int user_id FK
        int analysis_id FK
        string role
        text content
        json suggestions
    }
    FARM_READINGS {
        int id PK
        int user_id FK
        string source
        datetime recorded_at
        float temperature
        float humidity
        float soil_moisture
        float soil_ph
        float rainfall
    }
    USER_SETTINGS {
        int id PK
        int user_id FK
        float alert_temperature_high
        float alert_temperature_low
        float alert_humidity_high
        float alert_soil_moisture_low
        float alert_soil_ph_low
        float alert_soil_ph_high
        boolean email_alerts
        boolean measurement_disclaimer_ack
    }
    PASSWORD_RESET_TOKENS {
        int id PK
        int user_id FK
        string token_hash UK
        datetime expires_at
        datetime used_at
    }
    CONTACT_MESSAGES {
        int id PK
        string name
        string email
        string subject
        text message
    }
```

---

## 8. Level-0 data flow diagram

```mermaid
flowchart LR
    Farmer[("Farmer")]
    Admin[("Administrator")]

    System["TomatoCare AI application"]

    DB[("Database")]
    Uploads[("Upload store")]
    Model[("Trained model")]
    KB[("Curated disease<br/>knowledge base")]
    Printer[("Local server console<br/>reset token only")]

    Farmer -->|"photos, profile, manual readings, queries"| System
    System -->|"predictions, guidance, charts, PDF/CSV"| Farmer
    Admin -->|"dataset + deployment config"| System
    System <-->|"all application rows"| DB
    System <-->|"leaf images"| Uploads
    System <-->|"load + inference"| Model
    System <-->|"disease text"| KB
    System -->|"one-time reset token in local demo"| Printer
```

---

## 9. Level-1 detection DFD

```mermaid
flowchart TD
    Farmer[("Farmer")]
    P1["1. Validate upload"]
    P2["2. Preprocess image"]
    P3["3. Run model"]
    P4["4. Map classes + decide"]
    P5["5. Persist + enrich"]

    D1[("Uploaded image bytes")]
    D2[("Raw 10-class scores")]
    D3[("Canonical result")]
    DB[("Analyses table")]
    FS[("Uploads directory")]
    KB[("Disease knowledge base")]
    Model[("Model + raw_classes.json")]

    Farmer -->|"JPEG/PNG/WebP"| P1
    P1 -->|"valid bytes"| D1
    D1 --> P2
    P2 -->|"224x224 batch"| P3
    Model --> P3
    P3 --> D2
    D2 --> P4
    Model -->|"class names + threshold"| P4
    P4 -->|"prediction or uncertain"| D3
    D3 --> P5
    P5 --> DB
    P5 --> FS
    P5 --> KB
    P5 -->|"AnalysisOut"| Farmer
```

---

## 10. Deployment topology

```mermaid
flowchart LR
    User["Farmer browser"]
    Internet["Internet / LAN"]
    Nginx["Nginx :3000<br/>frontend/dist SPA fallback"]
    Uvicorn["Uvicorn :8000<br/>FastAPI"]
    MySQL[("MySQL :3306<br/>mysql_data volume")]
    UploadVol[("uploads volume")]
    ModelVol[("backend/models<br/>read-only mount")]

    User --> Internet --> Nginx
    Nginx -->|"/api/* proxy"| Uvicorn
    Uvicorn --> MySQL
    Uvicorn --> UploadVol
    Uvicorn --> ModelVol
```

Local development replaces Nginx with the Vite dev server on `:5173` and MySQL with `backend/dev.db` when `AUTO_CREATE_TABLES=true`.

---

## 11. Measurement availability state

```mermaid
stateDiagram-v2
    [*] --> NoSegmentation: Build has no validated segmentation
    NoSegmentation --> NotAvailable: API returns null
    NotAvailable --> UI: Frontend renders "Not Available"
    NotAvailable --> Exports: CSV/PDF write "Not Available"
    UI --> [*]
    Exports --> [*]

    note right of NoSegmentation
        Future validated segmentation could add a new state,
        but no severity/area/score is invented in this version.
    end note
```
