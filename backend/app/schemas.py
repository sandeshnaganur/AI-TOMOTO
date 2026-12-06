"""Pydantic v2 request/response models matching the shared API contract."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, EmailStr, Field


def _iso_datetime(value: object) -> object:
    """Render ORM datetimes as explicit UTC ISO 8601 strings.

    Some drivers return naive datetimes even for ``DateTime(timezone=True)``.
    Marking those as UTC keeps the browser from interpreting them as local time,
    which would otherwise make chat bubbles and history dates disagree.
    """
    if isinstance(value, datetime):
        moment = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return moment.isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return value


IsoDateTime = Annotated[str, BeforeValidator(_iso_datetime)]
# Accept common model outputs (e.g. numpy floats) as plain floats.
ConfidenceFloat = Annotated[float, BeforeValidator(lambda value: float(value))]

MEASUREMENT_NOTE = (
    "Not Available - no validated lesion segmentation or measurement is implemented."
)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    phone: str | None = None
    farm_location: str | None = None
    created_at: IsoDateTime


class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    # bcrypt only considers the first 72 bytes; keep input within that limit.
    password: str = Field(min_length=8, max_length=72)
    phone: str | None = Field(default=None, max_length=30)
    farm_location: str | None = Field(default=None, max_length=255)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)
    remember: bool = False


class LoginOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


class ForgotIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: str = Field(min_length=1)
    new_password: str = Field(min_length=8, max_length=72)


class ProfileUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    phone: str | None = Field(default=None, max_length=30)
    farm_location: str | None = Field(default=None, max_length=255)


class ChangePasswordIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=72)
    new_password: str = Field(min_length=8, max_length=72)


class DiseaseInfoOut(BaseModel):
    name: str = ""
    display_name: str = ""
    photo: str | None = None
    description: str = ""
    symptoms: list[str] = Field(default_factory=list)
    causes: list[str] = Field(default_factory=list)
    treatment: list[str] = Field(default_factory=list)
    prevention: list[str] = Field(default_factory=list)
    organic_treatment: list[str] = Field(default_factory=list)
    chemical_treatment: list[str] = Field(default_factory=list)
    chemical_safety: list[str] = Field(default_factory=list)


class AnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: IsoDateTime
    status: Literal["healthy", "diseased", "uncertain"]
    prediction: str | None = None
    confidence: ConfidenceFloat
    severity: str | None = None
    image_url: str
    message: str | None = None
    disease_info: DiseaseInfoOut | None = None
    # Deliberately null until a validated segmentation/measurement method exists.
    affected_area: str | None = None
    health_score: str | None = None
    measurement_note: str = MEASUREMENT_NOTE


class DistributionItem(BaseModel):
    name: str
    count: int


class StatsOut(BaseModel):
    total: int
    healthy: int
    diseased: int
    uncertain: int
    healthy_pct: float
    diseased_pct: float
    distribution: list[DistributionItem]
    recent: list[AnalysisOut]


class PublicStatsOut(BaseModel):
    """Aggregate, non-sensitive totals shown on the public home page."""

    total_scans: int
    healthy_leaves: int
    detected_diseases: int


class ChatOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: Literal["user", "assistant"]
    content: str
    created_at: IsoDateTime
    suggestions: list[str] = Field(default_factory=list)


class ChatIn(BaseModel):
    message: str = Field(min_length=1)
    analysis_id: int | None = None


class HistoryListOut(BaseModel):
    items: list[AnalysisOut]
    total: int
    page: int
    page_size: int


class ContactIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=30)
    subject: str = Field(min_length=1, max_length=255)
    message: str = Field(min_length=1)


class TeamMemberOut(BaseModel):
    name: str
    role: str


class ContactInfoOut(BaseModel):
    college: str
    department: str
    project_title: str
    description: str
    email: str
    social: dict[str, str]
    team: list[TeamMemberOut]


class MessageOut(BaseModel):
    message: str


class DetectStatusOut(BaseModel):
    model_available: bool
    model_name: str | None = None
    classes: list[str]
    confidence_threshold: float
    input_size: int | None = None


# ---------------------------------------------------------------------------
# Disease information centre
# ---------------------------------------------------------------------------
class DiseaseSummaryOut(BaseModel):
    slug: str
    name: str
    display_name: str
    short_description: str
    reference_image: str
    photo: str | None = None


class DiseaseListOut(BaseModel):
    items: list[DiseaseSummaryOut]


class DiseaseOut(DiseaseInfoOut):
    slug: str
    name: str
    display_name: str
    short_description: str = ""
    reference_image: str = ""
    photo: str | None = None


# ---------------------------------------------------------------------------
# Farm monitoring (manual / sample data only)
# ---------------------------------------------------------------------------
class FarmReadingIn(BaseModel):
    source: Literal["manual", "sample"] = "manual"
    temperature: float = Field(ge=-20, le=70)
    humidity: float = Field(ge=0, le=100)
    soil_moisture: float = Field(ge=0, le=100)
    soil_ph: float = Field(ge=0, le=14)
    rainfall: float = Field(ge=0, le=1000)
    notes: str | None = Field(default=None, max_length=500)
    recorded_at: str | None = None  # ISO 8601; server uses now() when omitted


class FarmReadingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source: str
    recorded_at: IsoDateTime
    temperature: float
    humidity: float
    soil_moisture: float
    soil_ph: float
    rainfall: float
    notes: str | None = None


class FarmReadingListOut(BaseModel):
    items: list[FarmReadingOut]


class FarmAverageOut(BaseModel):
    temperature: float | None = None
    humidity: float | None = None
    soil_moisture: float | None = None
    soil_ph: float | None = None
    rainfall: float | None = None


class FarmAlertOut(BaseModel):
    id: str
    level: Literal["warning", "info"]
    title: str
    message: str
    created_at: IsoDateTime


class FarmSummaryOut(BaseModel):
    latest: FarmReadingOut | None = None
    averages: FarmAverageOut | None = None
    alerts: list[FarmAlertOut] = Field(default_factory=list)
    thresholds: dict[str, float]
    disclaimer: str
    reading_count: int


# ---------------------------------------------------------------------------
# Notifications, settings and reports
# ---------------------------------------------------------------------------
class NotificationOut(BaseModel):
    id: str
    type: Literal["farm", "analysis", "system"]
    title: str
    message: str
    created_at: IsoDateTime
    read: bool = False


class NotificationListOut(BaseModel):
    items: list[NotificationOut]


class SettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    alert_temperature_high: float
    alert_temperature_low: float
    alert_humidity_high: float
    alert_soil_moisture_low: float
    alert_soil_ph_low: float
    alert_soil_ph_high: float
    email_alerts: bool
    measurement_disclaimer_ack: bool


class SettingsIn(SettingsOut):
    pass
