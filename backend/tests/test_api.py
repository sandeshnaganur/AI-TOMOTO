"""End-to-end API tests using a temporary SQLite database and a stub model.

Run from backend/:
    python -m unittest discover -s tests -v

No pytest required. The stub model is used ONLY to exercise the pipeline in
tests; the application itself never fabricates predictions at runtime.
"""

from __future__ import annotations

import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

_TMP = tempfile.mkdtemp(prefix="tomato-tests-")
os.environ.update(
    {
        "DATABASE_URL": f"sqlite:///{Path(_TMP) / 'test.db'}",
        "UPLOAD_DIR": str(Path(_TMP) / "uploads"),
        "SECRET_KEY": "test-only-secret-key",
        "AUTO_CREATE_TABLES": "true",
        "MODEL_PATH": "",
        "MODEL_RAW_CLASSES_FILE": "",
        "MODEL_PREPROCESS": "none",
        "LLM_API_KEY": "",
    }
)

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.config import settings  # noqa: E402
from app.main import app  # noqa: E402
from app.ml import model as model_module  # noqa: E402


def make_image() -> bytes:
    """A deterministic in-memory JPEG with leaf-like veins and texture."""
    rng = np.random.default_rng(7)
    image = np.zeros((256, 256, 3), dtype=np.uint8)
    image[:] = (210, 225, 200)
    cv2.ellipse(image, (128, 128), (95, 65), 0, 0, 360, (45, 150, 55), -1)
    for x in range(40, 220, 12):
        cv2.line(image, (128, 128), (x, 70 + int(rng.integers(-15, 15))), (70, 175, 75), 2)
        cv2.line(image, (128, 128), (x, 186 + int(rng.integers(-15, 15))), (70, 175, 75), 2)
    for _ in range(80):
        x, y = int(rng.integers(45, 211)), int(rng.integers(70, 186))
        cv2.circle(image, (x, y), int(rng.integers(1, 4)), (25, 105, 40), -1)
    ok, encoded = cv2.imencode(".jpg", image)
    assert ok
    return encoded.tobytes()


def make_flat_green_image() -> bytes:
    """A smooth green object with no leaf texture; must be rejected."""
    image = np.zeros((256, 256, 3), dtype=np.uint8)
    image[:] = (60, 140, 60)
    cv2.circle(image, (128, 128), 70, (30, 100, 40), -1)
    ok, encoded = cv2.imencode(".jpg", image)
    assert ok
    return encoded.tobytes()


class FakeModel:
    """Returns a fixed ten-class probability vector for pipeline testing."""

    def __init__(self, scores: list[float]):
        self.scores = scores

    def predict(self, batch, verbose=0):
        return np.tile(np.asarray(self.scores, dtype=np.float32), (len(batch), 1))


def install_fake_model(scores: list[float]) -> None:
    model_module._model = FakeModel(scores)
    model_module._load_attempted = True
    model_module._load_error = None


def uninstall_fake_model() -> None:
    model_module._model = None
    model_module._load_attempted = False
    model_module._load_error = None


class ApiTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.client.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None, None, None)

    def setUp(self):
        uninstall_fake_model()
        self.email = f"farmer{id(self)}@example.com"
        self.password = "securepass123"

    def register_and_login(self):
        created = self.client.post(
            "/api/auth/register",
            json={
                "name": "Test Farmer",
                "email": self.email,
                "password": self.password,
                "phone": "9876543210",
                "farm_location": "Bengaluru",
            },
        )
        self.assertEqual(created.status_code, 201, created.text)
        response = self.client.post(
            "/api/auth/login", json={"email": self.email, "password": self.password}
        )
        self.assertEqual(response.status_code, 200, response.text)
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    # ---------------------------------------------------------------- auth
    def test_auth_flow(self):
        headers = self.register_and_login()

        duplicate = self.client.post(
            "/api/auth/register", json={"name": "Dup", "email": self.email, "password": self.password}
        )
        self.assertEqual(duplicate.status_code, 409)

        bad = self.client.post(
            "/api/auth/login", json={"email": self.email, "password": "wrongpassword"}
        )
        self.assertEqual(bad.status_code, 401)

        me = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["email"], self.email)

        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

        updated = self.client.put(
            "/api/auth/profile", headers=headers, json={"farm_location": " Mysore "}
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["farm_location"], "Mysore")

    def test_password_reset_endpoints(self):
        self.register_and_login()
        forgot = self.client.post(
            "/api/auth/forgot-password", json={"email": self.email}
        )
        self.assertEqual(forgot.status_code, 200)
        self.assertIn("message", forgot.json())
        missing = self.client.post(
            "/api/auth/forgot-password", json={"email": "nobody@example.com"}
        )
        self.assertEqual(missing.json(), forgot.json())  # no account enumeration

    # -------------------------------------------------------------- detect
    def test_public_stats_endpoint_is_anonymous(self):
        response = self.client.get("/api/stats/public")
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual(
            set(body), {"total_scans", "healthy_leaves", "detected_diseases"}
        )
        for value in body.values():
            self.assertIsInstance(value, int)
            self.assertGreaterEqual(value, 0)

    def test_model_unavailable_is_honest(self):
        headers = self.register_and_login()
        status = self.client.get("/api/detect/status").json()
        self.assertFalse(status["model_available"])
        self.assertEqual(len(status["classes"]), 10)

        response = self.client.post(
            "/api/detect",
            headers=headers,
            files={"file": ("leaf.jpg", make_image(), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["detail"]["code"], "MODEL_UNAVAILABLE")

    def test_prediction_history_pdf_and_delete(self):
        headers = self.register_and_login()
        # index 1 = Early Blight
        install_fake_model([0.01, 0.91, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01])
        self.assertTrue(model_module.is_model_available())

        response = self.client.post(
            "/api/detect",
            headers=headers,
            files={"file": ("leaf.jpg", make_image(), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 201, response.text)
        result = response.json()
        self.assertEqual(result["prediction"], "Early Blight")
        self.assertEqual(result["status"], "diseased")
        self.assertAlmostEqual(result["confidence"], 0.91, places=2)
        self.assertIsNotNone(result["disease_info"])
        self.assertIn("symptoms", result["disease_info"])
        analysis_id = result["id"]

        history = self.client.get("/api/history", headers=headers).json()
        self.assertEqual(history["total"], 1)
        self.assertEqual(history["items"][0]["prediction"], "Early Blight")

        filtered = self.client.get(
            "/api/history", headers=headers, params={"disease": "Bacterial Spot"}
        ).json()
        self.assertEqual(filtered["total"], 0)

        detail = self.client.get(f"/api/history/{analysis_id}", headers=headers)
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()["id"], analysis_id)

        pdf = self.client.get(f"/api/history/{analysis_id}/pdf", headers=headers)
        self.assertEqual(pdf.status_code, 200)
        self.assertEqual(pdf.headers["content-type"], "application/pdf")
        self.assertTrue(pdf.content.startswith(b"%PDF"))

        stats = self.client.get("/api/stats", headers=headers).json()
        self.assertEqual(stats["total"], 1)
        self.assertEqual(stats["diseased"], 1)
        self.assertEqual(stats["distribution"][0]["name"], "Early Blight")

        deleted = self.client.delete(f"/api/history/{analysis_id}", headers=headers)
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(self.client.get("/api/history", headers=headers).json()["total"], 0)

    def test_uncertain_result_has_no_prediction(self):
        headers = self.register_and_login()
        install_fake_model(
            [0.15, 0.14, 0.13, 0.12, 0.11, 0.10, 0.09, 0.08, 0.05, 0.03]  # max < 0.60
        )

        response = self.client.post(
            "/api/detect",
            headers=headers,
            files={"file": ("leaf.jpg", make_image(), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 201, response.text)
        result = response.json()
        self.assertEqual(result["status"], "uncertain")
        self.assertIsNone(result["prediction"])
        self.assertIsNone(result["disease_info"])
        self.assertIsNone(result["severity"])
        self.assertIn("tomato leaf", result["message"].lower())
        self.assertIn("no disease name", result["message"].lower())
        self.assertIn("another clear", result["message"].lower())

    def test_flat_green_object_is_rejected_without_a_disease_name(self):
        headers = self.register_and_login()
        scores = [0.01] * 10
        scores[7] = 0.91  # Spider Mites, even if the classifier is overconfident
        install_fake_model(scores)

        response = self.client.post(
            "/api/detect",
            headers=headers,
            files={"file": ("object.jpg", make_flat_green_image(), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 201, response.text)
        result = response.json()
        self.assertEqual(result["status"], "uncertain")
        self.assertIsNone(result["prediction"])
        self.assertIsNone(result["disease_info"])
        self.assertIn("please upload a valid tomato leaf image", result["message"].lower())
        self.assertIn("no disease name", result["message"].lower())

    def test_all_bundled_raw_classes_map_to_canonical_classes(self):
        raw_path = Path(__file__).resolve().parents[1] / "models" / "raw_classes.json"
        raw_names = json.loads(raw_path.read_text(encoding="utf-8"))
        mapped = [model_module._canonical_from_raw(name) for name in raw_names]

        self.assertEqual(len(raw_names), 10)
        self.assertNotIn(None, mapped)
        self.assertEqual(len(set(mapped)), 10)
        self.assertEqual(
            mapped,
            [
                "Bacterial Spot",
                "Early Blight",
                "Late Blight",
                "Leaf Mold",
                "Septoria Leaf Spot",
                "Spider Mites",
                "Target Spot",
                "Yellow Leaf Curl Virus",
                "Mosaic Virus",
                "Healthy",
            ],
        )
        self.assertEqual(
            set(mapped),
            set(model_module.MODEL_CLASSES),
        )

    def test_every_canonical_class_can_be_predicted(self):
        for index, name in enumerate(model_module.MODEL_CLASSES):
            with self.subTest(name=name):
                scores = [0.01] * 10
                scores[index] = 0.91
                install_fake_model(scores)
                result = model_module.predict_image(make_image())
                self.assertEqual(result["prediction"], name)
                self.assertEqual(
                    result["status"], "healthy" if name == "Healthy" else "diseased"
                )
                self.assertGreaterEqual(result["confidence"], settings.CONFIDENCE_THRESHOLD)

    def test_unsupported_raw_class_is_rejected_without_a_disease_name(self):
        raw_file = Path(_TMP) / "unsupported_classes.json"
        raw_file.write_text(
            json.dumps(["Some_other_leaf", "Tomato_Healthy"]), encoding="utf-8"
        )
        with patch.object(settings, "MODEL_RAW_CLASSES_FILE", str(raw_file)):
            install_fake_model([0.95, 0.05])
            result = model_module.predict_image(make_image())

        self.assertIsNone(result["prediction"])
        self.assertEqual(result["status"], "uncertain")
        self.assertIn("tomato leaf", result["message"].lower())
        self.assertIn("no disease name", result["message"].lower())

    def test_rejects_non_image_upload(self):
        headers = self.register_and_login()
        response = self.client.post(
            "/api/detect",
            headers=headers,
            files={"file": ("notes.txt", b"not an image", "text/plain")},
        )
        self.assertEqual(response.status_code, 400)

    # ----------------------------------------------------------- assistant
    def test_assistant_chat_is_persisted(self):
        headers = self.register_and_login()
        reply = self.client.post(
            "/api/assistant/chat", headers=headers, json={"message": "How can I control Early Blight?"}
        )
        self.assertEqual(reply.status_code, 200, reply.text)
        body = reply.json()
        self.assertEqual(body["role"], "assistant")
        self.assertTrue(body["content"])

        history = self.client.get("/api/assistant/history", headers=headers).json()
        self.assertEqual(len(history["items"]), 2)
        self.assertEqual(history["items"][0]["role"], "user")
        self.assertEqual(history["items"][1]["role"], "assistant")

    # -------------------------------------------------------------- contact
    def test_contact(self):
        response = self.client.post(
            "/api/contact",
            json={
                "name": "Test Farmer",
                "email": "farmer@example.com",
                "subject": "Question",
                "message": "Hello, I have a question about leaf spots.",
            },
        )
        self.assertEqual(response.status_code, 201, response.text)

        info = self.client.get("/api/contact/info").json()
        self.assertEqual(info["college"], "APS College of Engineering, Bengaluru")
        self.assertEqual(info["department"], "Computer Science and Engineering")

    # -------------------------------------------------------- disease centre
    def test_disease_information_centre(self):
        response = self.client.get("/api/diseases")
        self.assertEqual(response.status_code, 200, response.text)
        items = response.json()["items"]
        self.assertEqual([item["name"] for item in items], list(model_module.MODEL_CLASSES))
        self.assertEqual(len(items), 10)
        self.assertTrue(all(item["reference_image"] for item in items))

        for slug in (
            "early-blight",
            "mosaic-virus",
            "spider-mites",
            "target-spot",
            "yellow-leaf-curl-virus",
        ):
            with self.subTest(slug=slug):
                detail = self.client.get(f"/api/diseases/{slug}")
                self.assertEqual(detail.status_code, 200)
                self.assertEqual(detail.json()["slug"], slug)
                self.assertTrue(detail.json()["symptoms"])
        self.assertEqual(self.client.get("/api/diseases/not-a-disease").status_code, 404)

    # --------------------------------------------------------------- farm
    def test_farm_readings_summary_and_ownership(self):
        headers = self.register_and_login()

        created = self.client.post(
            "/api/farm/readings",
            headers=headers,
            json={
                "source": "manual",
                "temperature": 39.0,
                "humidity": 90.0,
                "soil_moisture": 15.0,
                "soil_ph": 8.1,
                "rainfall": 0.0,
                "notes": "Manual observation",
            },
        )
        self.assertEqual(created.status_code, 201, created.text)
        self.assertEqual(created.json()["source"], "manual")

        summary = self.client.get("/api/farm/summary", headers=headers).json()
        self.assertEqual(summary["reading_count"], 1)
        self.assertIn("NOT LIVE SENSOR READINGS", summary["disclaimer"])
        levels = [alert["level"] for alert in summary["alerts"]]
        self.assertIn("warning", levels)  # high temp/humidity, low moisture, high pH

        sample = self.client.post("/api/farm/sample", headers=headers)
        self.assertEqual(sample.status_code, 201, sample.text)
        self.assertEqual(len(sample.json()["items"]), 7)
        self.assertTrue(all(row["source"] == "sample" for row in sample.json()["items"]))

        readings = self.client.get("/api/farm/readings", headers=headers).json()["items"]
        self.assertEqual(len(readings), 8)

        self.email = f"other{id(self)}@example.com"
        other_headers = self.register_and_login()
        self.assertEqual(
            self.client.delete(
                f"/api/farm/readings/{created.json()['id']}", headers=other_headers
            ).status_code,
            404,
        )
        self.assertEqual(
            self.client.get("/api/farm/summary", headers=other_headers).json()["reading_count"],
            0,
        )

    # --------------------------------------------------- settings/alerts
    def test_settings_and_notifications(self):
        headers = self.register_and_login()

        settings = self.client.get("/api/settings", headers=headers).json()
        self.assertEqual(settings["alert_temperature_high"], 35.0)
        self.assertFalse(settings["measurement_disclaimer_ack"])

        updated = self.client.put(
            "/api/settings",
            headers=headers,
            json={**settings, "alert_temperature_high": 30.0, "measurement_disclaimer_ack": True},
        )
        self.assertEqual(updated.status_code, 200, updated.text)
        self.assertEqual(updated.json()["alert_temperature_high"], 30.0)
        self.assertTrue(updated.json()["measurement_disclaimer_ack"])

        invalid = self.client.put(
            "/api/settings",
            headers=headers,
            json={**settings, "alert_temperature_high": 5.0},  # below low threshold
        )
        self.assertEqual(invalid.status_code, 400)

        notifications = self.client.get("/api/notifications", headers=headers).json()["items"]
        self.assertTrue(any(item["type"] == "system" for item in notifications))

    # ------------------------------------------------------------ reports
    def test_reports_csv_pdf_and_measurement_not_available(self):
        headers = self.register_and_login()
        install_fake_model([0.01, 0.91, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01])

        created = self.client.post(
            "/api/detect",
            headers=headers,
            files={"file": ("leaf.jpg", make_image(), "image/jpeg")},
        )
        result = created.json()
        self.assertIsNone(result["affected_area"])
        self.assertIsNone(result["health_score"])
        self.assertIn("Not Available", result["measurement_note"])

        csv_response = self.client.get("/api/reports/export.csv", headers=headers)
        self.assertEqual(csv_response.status_code, 200, csv_response.text)
        self.assertIn("Early Blight", csv_response.text)
        self.assertIn("Not Available", csv_response.text)

        pdf = self.client.get("/api/reports/summary.pdf", headers=headers)
        self.assertEqual(pdf.status_code, 200)
        self.assertTrue(pdf.content.startswith(b"%PDF"))

        detail = self.client.get(f"/api/history/{result['id']}", headers=headers).json()
        self.assertIsNone(detail["health_score"])
        self.assertIn("Not Available", detail["measurement_note"])

    # ------------------------------------------------ password lifecycle
    def test_reset_token_is_persisted_and_single_use(self):
        headers = self.register_and_login()

        output = io.StringIO()
        with redirect_stdout(output):
            self.client.post("/api/auth/forgot-password", json={"email": self.email})
        line = next(line for line in output.getvalue().splitlines() if "[password-reset]" in line)
        token = line.rsplit(":", 1)[1].strip()

        reset = self.client.post(
            "/api/auth/reset-password", json={"token": token, "new_password": "newsecure123"}
        )
        self.assertEqual(reset.status_code, 200, reset.text)
        self.assertEqual(
            self.client.post(
                "/api/auth/reset-password",
                json={"token": token, "new_password": "another123"},
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/auth/login", json={"email": self.email, "password": "newsecure123"}
            ).status_code,
            200,
        )

    def test_change_password(self):
        headers = self.register_and_login()
        wrong = self.client.post(
            "/api/auth/change-password",
            headers=headers,
            json={"current_password": "wrongpass", "new_password": "changed123"},
        )
        self.assertEqual(wrong.status_code, 400)

        changed = self.client.post(
            "/api/auth/change-password",
            headers=headers,
            json={"current_password": self.password, "new_password": "changed123"},
        )
        self.assertEqual(changed.status_code, 200, changed.text)
        self.assertEqual(
            self.client.post(
                "/api/auth/login", json={"email": self.email, "password": "changed123"}
            ).status_code,
            200,
        )

    # ------------------------------------------------------------- security
    def test_history_is_per_user(self):
        headers_a = self.register_and_login()
        install_fake_model([0.01, 0.91, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01])
        created = self.client.post(
            "/api/detect",
            headers=headers_a,
            files={"file": ("leaf.jpg", make_image(), "image/jpeg")},
        )
        analysis_id = created.json()["id"]

        self.email = f"other{id(self)}@example.com"
        headers_b = self.register_and_login()
        self.assertEqual(
            self.client.get(f"/api/history/{analysis_id}", headers=headers_b).status_code, 404
        )
        self.assertEqual(
            self.client.delete(f"/api/history/{analysis_id}", headers=headers_b).status_code, 404
        )
        self.assertEqual(self.client.get("/api/stats", headers=headers_b).json()["total"], 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
