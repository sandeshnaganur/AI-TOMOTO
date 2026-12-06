# Testing Guide

## 1. Scope of verification

This file separates **checks that were actually executed** from **manual checks supplied for the reviewer**.

### Executed in the final environment

| Check | Command | Result |
|---|---|---|
| Backend API test suite | `python -m unittest discover -s tests -v` | **Ran 20 tests — OK** in 15.376 s |
| Python compile check | `python -m compileall -q app scripts migrations\versions` | No output/errors |
| Frontend production build | `npm run build` | Vite 6.4.6, 2085 modules transformed, built in 6.11 s |
| TensorFlow checkpoint load | Python `tf.keras.models.load_model(..., compile=False)` | Loaded; input `(None,224,224,3)`, output `(None,10)` |
| Real inference smoke check | `predict_image()` with a flat green object and a leaf-like textured image | Flat object: `uncertain`, no disease name; textured image: real prediction |

The real inference check proves that loading, preprocessing, raw-class mapping, the OpenCV leaf-texture guard, thresholding and response shaping work. It is **not** a measurement of model accuracy.

### Not executed here

- Browser interaction tests (clicking through every page).
- Camera permission flows on real hardware.
- Real-device desktop/tablet/mobile responsiveness checks.
- Accuracy evaluation on a labelled test set.
- MySQL/Docker end-to-end run.

These are listed as manual cases below so they can be completed deliberately and reported honestly.

### Non-failing warnings observed

- `StarletteDeprecationWarning` about `httpx` in `TestClient`.
- `InsecureKeyLengthWarning` because tests use a short test-only `SECRET_KEY`.
- oneDNN informational messages from TensorFlow.

None of these caused a test failure. Production should still use a long random `SECRET_KEY`.

---

## 2. Automated backend test cases

Run from `backend/`:

```powershell
python -m unittest discover -s tests -v
```

The suite uses a temporary SQLite database, a temporary upload directory and a `FakeModel` that returns fixed probability vectors. The fake model exists **only in tests**; the application never fabricates predictions at runtime.

| # | Test | Covers | Expected | Actual |
|---:|---|---|---|---|
| 1 | `test_auth_flow` | Register, duplicate email, bad login, `/auth/me`, unauthenticated 401, profile trim | 409/401/200/updated location | OK |
| 2 | `test_password_reset_endpoints` | Forgot-password generic response; unknown email | Same message for both | OK |
| 3 | `test_reset_token_is_persisted_and_single_use` | Hashed DB token, console output, successful reset, replay rejection, new login | 200 then 400 then 200 | OK |
| 4 | `test_change_password` | Wrong current password rejected; correct one updates login | 400 then 200 then 200 | OK |
| 5 | `test_model_unavailable_is_honest` | Status has ten classes; no model → structured 503 | 503 `MODEL_UNAVAILABLE` | OK |
| 6 | `test_prediction_history_pdf_and_delete` | Detection, history, filter, detail, PDF bytes, stats, delete | 201/200/PDF%/200/0 | OK |
| 7 | `test_uncertain_result_has_no_prediction` | Max score below threshold; strict tomato-leaf wording | `uncertain`, null prediction/info/severity | OK |
| 8 | `test_flat_green_object_is_rejected_without_a_disease_name` | OpenCV texture guard rejects an overconfident flat green object | Uncertain, no disease name | OK |
| 9 | `test_all_bundled_raw_classes_map_to_canonical_classes` | All ten raw names map to ten canonical names | 10/10, no `None` | OK |
| 10 | `test_every_canonical_class_can_be_predicted` | Each enabled class returns its own canonical label | 10/10 correct | OK |
| 11 | `test_unsupported_raw_class_is_rejected_without_a_disease_name` | Unsupported raw class becomes uncertain | Uncertain, no disease name | OK |
| 12 | `test_rejects_non_image_upload` | `notes.txt` upload | 400 | OK |
| 13 | `test_assistant_chat_is_persisted` | Chat reply and two persisted turns | 200, user + assistant | OK |
| 14 | `test_contact` | Contact form and project info | 201, correct college/department | OK |
| 15 | `test_disease_information_centre` | Ten summaries in canonical order, reference images, new slugs, 404 | All as expected | OK |
| 16 | `test_farm_readings_summary_and_ownership` | Manual row, disclaimer, alerts, sample loader, cross-user delete | 201, 7 sample rows, 404 | OK |
| 17 | `test_settings_and_notifications` | Defaults, update, invalid threshold range, system notification | 200/400/derived item | OK |
| 18 | `test_reports_csv_pdf_and_measurement_not_available` | Null measurements, CSV text, PDF summary, detail note | `Not Available` in exports | OK |
| 19 | `test_history_is_per_user` | Cross-user analysis detail/delete and stats isolation | 404/404/total 0 | OK |
| 20 | `test_public_stats_endpoint_is_anonymous` | Anonymous home-page totals route remains mounted | 200 with three non-negative integer totals | OK |

---

## 3. Frontend build verification

Run from `frontend/`:

```powershell
npm install
npm run build
```

Recorded output highlights:

```text
vite v6.4.6 building for production...
✓ 2085 modules transformed.
dist/index.html
dist/assets/index-DH1UE5MZ.css
dist/assets/react-Br7GGznd.js
dist/assets/index-B5Kv11_c.js
dist/assets/charts-DLqPuTny.js
✓ built in 6.11s
```

This verifies that every imported page, route, component and static asset compiles. It does **not** verify visual layout or interaction.

---

## 4. Manual test cases for the reviewer

Mark each case Pass/Fail after running it in a browser at <http://localhost:5173>.

### 4.1 Authentication

| ID | Steps | Expected result |
|---|---|---|
| M01 | Open `/dashboard` while signed out | Redirect to `/login`; original destination preserved |
| M02 | Register with a new email | Account created, user signed in, redirected Home |
| M03 | Register with an existing email | Clear duplicate error |
| M04 | Login with wrong password | 401 message, no token stored |
| M05 | Toggle show/hide password | Input changes between `password` and `text` |
| M06 | Check "Remember me" before login | Session lasts `REMEMBER_TOKEN_EXPIRE_MINUTES` |
| M07 | Use Forgot password with a registered email | Generic confirmation; token visible in local server console |
| M08 | Reset with the token, then reuse it | First succeeds; second shows invalid token |
| M09 | Logout from sidebar | Token cleared, redirected to `/login`, protected pages blocked |

### 4.2 Navigation and layout

| ID | Steps | Expected result |
|---|---|---|
| M10 | Inspect sidebar order | Home, Dashboard, AI Disease Detection, Prediction Results, Disease Information, Prediction History, Farm Monitoring, Reports, My Profile, Settings, Logout — in that order |
| M11 | Resize to tablet width (~768px) | Sidebar collapses/drawer works; cards reflow |
| M12 | Resize to phone width (~390px) | No horizontal scroll; hamburger opens/closes drawer |
| M13 | Open notification bell | Derived notifications appear; failures do not break navigation |
| M14 | Press Escape with drawer/panel open | Both close |

### 4.3 Detection

| ID | Steps | Expected result |
|---|---|---|
| M15 | Open `/detect` with model configured | Status banner shows model available and ten tomato-leaf classes |
| M16 | Deny camera permission | Specific permission error, no crash |
| M17 | Allow camera and capture a leaf | Preview appears; Retake stops tracks |
| M18 | Upload JPEG/PNG/WebP ≤ 10 MB | Preview shown; Analyze enabled |
| M19 | Upload a `.txt` renamed to `.jpg` | API/UI rejects it as not a readable image |
| M20 | Analyze a clear leaf | Real prediction or explicitly uncertain result; confidence from model |
| M21 | Analyze a blurry/blank image, another leaf or an object | Uncertain with a tomato-leaf retake message; **no disease name** |
| M22 | Inspect any result | Affected area, severity and health score show `Not Available` |
| M23 | Click "Open full result page" | Navigates to `/results/:id` with the same real analysis |

### 4.4 Results, history and reports

| ID | Steps | Expected result |
|---|---|---|
| M24 | Open `/results` | Latest real analyses; empty state if none |
| M25 | Open `/history` and filter by disease/date/search | Only matching own rows return |
| M26 | Paginate history | Page count and totals update |
| M27 | Delete an analysis | Confirmation, row disappears, stats update |
| M28 | Download per-analysis PDF | File starts with `%PDF`, contains real result and Not Available fields |
| M29 | Open `/reports`, apply filters, export CSV | CSV contains only own filtered rows and measurement note |
| M30 | Export summary PDF | Valid PDF with farmer name and stored rows |

### 4.5 Disease information and farm monitoring

| ID | Steps | Expected result |
|---|---|---|
| M31 | Open `/diseases` | Exactly ten canonical tomato-leaf classes, labelled reference visuals |
| M32 | Open a disease detail | Symptoms/causes/treatment/prevention/organic/chemical/safety shown |
| M33 | Open `/farm` before adding data | NOT LIVE banner and empty state |
| M34 | Add a manual reading | Row appears with **Manual** badge; chart updates |
| M35 | Click "Load labelled sample data" | Seven fixed rows with **Sample** badges; manual rows remain |
| M36 | Change alert threshold in `/settings` | Farm summary alerts/notifications use the new threshold |
| M37 | Try low threshold ≥ high threshold | 400 validation message, settings unchanged |
| M38 | Delete a farm reading | Row removed; other user's rows cannot be deleted |

### 4.6 Profile and assistant

| ID | Steps | Expected result |
|---|---|---|
| M39 | Edit farm location in `/profile` | Trimmed value saved and reflected in sidebar/header where shown |
| M40 | Change password with wrong current password | 400 message |
| M41 | Change password correctly | Login with new password works; old one fails |
| M42 | Ask assistant about Early Blight | Reply from curated KB; two turns persisted |
| M43 | Toggle "include my latest detection" | Reply references the real stored analysis only when available |

---

## 5. API smoke checks with curl

With the backend running:

```powershell
curl http://localhost:8000/api/health
curl http://localhost:8000/api/detect/status
curl http://localhost:8000/api/diseases
```

Register and login:

```powershell
curl -X POST http://localhost:8000/api/auth/register `
  -H "Content-Type: application/json" `
  -d '{"name":"Farmer One","email":"farmer@example.com","password":"securepass123"}'

curl -X POST http://localhost:8000/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email":"farmer@example.com","password":"securepass123"}'
```

Use the returned token as:

```text
Authorization: Bearer <access_token>
```

Upload a real leaf photo:

```powershell
curl -X POST http://localhost:8000/api/detect `
  -H "Authorization: Bearer <token>" `
  -F "file=@leaf.jpg"
```

Expected: `201` with a real prediction or a clearly explained uncertain result. If `503 MODEL_UNAVAILABLE` appears, check `MODEL_PATH`, the model file, and the TensorFlow installation.

---

## 6. Debugging checklist

| Problem | What to inspect |
|---|---|
| Test suite fails after schema change | `backend/app/models.py`, Alembic `0002`, test temp DB isolation |
| Detection returns wrong scale | `MODEL_INPUT_RANGE` must be `0-255` and `MODEL_PREPROCESS=none` for the bundled checkpoint |
| Raw class mismatch | `backend/models/raw_classes.json` order vs model output order |
| Class order wrong after custom training | `train_cnn.py::CLASS_NAMES`, folder names, and `MODEL_CLASSES` must match exactly |
| PDF endpoint 503 | `reportlab` installed? Check `requirements.txt` |
| Reset token missing from console | `DEV_PRINT_RESET_TOKEN=true` and backend stdout visible |
| CORS blocked | `CORS_ORIGINS` includes exact frontend URL; `VITE_API_URL` points to API |
| 401 loop | Clear `localStorage`, verify `SECRET_KEY` has not changed between restarts |
| Farm page looks like live data | Confirm `source` badges and disclaimer are rendered; never remove them |
| Accuracy question in viva | Report **only** metrics from `tomato_cnn_metrics.json` or the cited model README; do not invent a number |

---

## 7. Suggested final test report wording

> Backend API tests: 20/20 passed using a temporary SQLite database and a stub model. Python compile check passed. Frontend production build passed with Vite 6.4.6. The bundled TensorFlow checkpoint was loaded successfully: a flat green object was rejected as uncertain with no disease name, while a leaf-like textured image returned a real model prediction. Browser, camera, device-responsiveness and labelled-image accuracy tests remain to be completed by the reviewer on target hardware.
