"""PDF report generation for saved leaf analyses.

ReportLab is imported lazily so the API can still boot (and serve /api/health)
in a minimal environment; generating a PDF requires ``reportlab`` installed.
"""

from __future__ import annotations

import io
import logging
from datetime import date, datetime
from functools import lru_cache
from pathlib import Path
from typing import TYPE_CHECKING, Any
from xml.sax.saxutils import escape

if TYPE_CHECKING:  # avoid a circular import at runtime
    from ..models import Analysis

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def _styles() -> dict[str, Any]:
    """Build cached paragraph styles once ReportLab is actually needed."""
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER
    from reportlab.lib.styles import ParagraphStyle

    dark_green = colors.HexColor("#1B5E20")
    return {
        "title": ParagraphStyle(
            "Title", fontName="Helvetica-Bold", fontSize=18, leading=22,
            textColor=dark_green, alignment=TA_CENTER, spaceAfter=4,
        ),
        "subtitle": ParagraphStyle(
            "Subtitle", fontName="Helvetica", fontSize=9, leading=12,
            textColor=colors.HexColor("#555555"), alignment=TA_CENTER, spaceAfter=14,
        ),
        "heading": ParagraphStyle(
            "Section", fontName="Helvetica-Bold", fontSize=11.5, leading=15,
            textColor=dark_green, spaceBefore=10, spaceAfter=5,
        ),
        "body": ParagraphStyle(
            "Body", fontName="Helvetica", fontSize=9.5, leading=13.5,
            textColor=colors.HexColor("#222222"), spaceAfter=4,
        ),
        "note": ParagraphStyle(
            "Note", fontName="Helvetica-Oblique", fontSize=8, leading=11,
            textColor=colors.HexColor("#666666"), spaceBefore=14,
        ),
    }


def _text(value: Any) -> str:
    """Escape dynamic text before it is parsed as reportlab markup."""
    return escape(str(value if value is not None and value != "" else "Not provided"))


def _list_items(info: dict[str, Any] | None, key: str) -> list[str]:
    value = info.get(key) if info else None
    if not isinstance(value, (list, tuple)):
        return []
    return [str(item) for item in value if str(item).strip()]


def _created_at(value: Any) -> str:
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d %H:%M")
    if isinstance(value, date):
        return value.isoformat()
    return str(value or "")


def _treatment_summary(info: dict[str, Any] | None) -> str:
    """Short, human-readable care guidance for a compact report column."""
    if not info:
        return "Consult an agronomist"
    advice = _list_items(info, "treatment")[:2] + _list_items(info, "prevention")[:1]
    if not advice:
        advice = _list_items(info, "description")[:1]
    summary = " ".join(advice) or "Consult an agronomist"
    return summary if len(summary) <= 120 else summary[:117].rstrip() + "..."


def _disease_counts(items: list[dict[str, Any]]) -> list[tuple[str, int]]:
    counts: dict[str, int] = {}
    for item in items:
        info = item.get("disease_info") or {}
        name = str(info.get("display_name") or item.get("prediction") or "Uncertain")
        counts[name] = counts.get(name, 0) + 1
    return sorted(counts.items(), key=lambda pair: (-pair[1], pair[0].casefold()))


def _metadata_table(analysis: "Analysis", farmer_name: str) -> Any:
    from reportlab.lib import colors
    from reportlab.lib.units import mm
    from reportlab.platypus import Table, TableStyle

    dark_green = colors.HexColor("#1B5E20")
    light_green = colors.HexColor("#E8F5E9")

    confidence = f"{float(analysis.confidence or 0.0) * 100:.1f}%"
    data = [
        ["Farmer", farmer_name or "Not provided"],
        ["Date", _created_at(analysis.created_at)],
        ["Status", (analysis.status or "").capitalize()],
        ["Prediction", analysis.prediction or "Not classified (uncertain)"],
        ["Confidence", confidence],
        ["Severity", analysis.severity or "Not reported by the model"],
        ["Reference", f"Analysis #{analysis.id}"],
    ]
    rows = [[_text(label), _text(value)] for label, value in data]
    table = Table(rows, colWidths=[38 * mm, 125 * mm])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), light_green),
                ("TEXTCOLOR", (0, 0), (0, -1), dark_green),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (1, 0), (1, -1), "Helvetica"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#C8E6C9")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    return table


def _image_flowable(
    image_path: str | None, max_width: float = 460.0, max_height: float = 260.0
) -> Any | None:
    """Return a scaled image flowable, or None when the file is unavailable."""
    if not image_path:
        return None
    path = Path(image_path)
    if not path.is_file():
        return None
    try:
        from reportlab.platypus import Image as RLImage

        from PIL import Image as PILImage  # Pillow is a core requirement

        with PILImage.open(path) as pil_image:
            width, height = pil_image.size
        if width <= 0 or height <= 0:
            return None
        scale = min(max_width / width, max_height / height, 1.0)
        return RLImage(str(path), width=width * scale, height=height * scale)
    except Exception:
        logger.warning("Could not embed analysis image in PDF: %s", image_path, exc_info=True)
        return None


def _section(title: str, items: list[str]) -> list[Any]:
    from reportlab.platypus import Paragraph

    if not items:
        return []
    styles = _styles()
    flowables: list[Any] = [Paragraph(_text(title), styles["heading"])]
    for item in items:
        flowables.append(Paragraph("&bull; " + _text(item), styles["body"]))
    return flowables


def build_analysis_pdf(
    analysis: "Analysis",
    disease_info: dict[str, Any] | None = None,
    farmer_name: str = "",
) -> bytes:
    """Build a multi-section PDF report and return its raw bytes."""
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

    styles = _styles()
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        title="TomatoCare AI",
        author="TomatoCare AI",
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )

    story: list[Any] = [
        Paragraph("Tomato Leaf Analysis Report", styles["title"]),
        Paragraph("AI-assisted diagnosis and care guidance", styles["subtitle"]),
        _metadata_table(analysis, farmer_name),
        Spacer(1, 10),
    ]

    if analysis.message:
        story.extend(_section("Result Note", [str(analysis.message)]))

    image = _image_flowable(analysis.image_path)
    if image is not None:
        story.append(Paragraph("Submitted Leaf Image", styles["heading"]))
        story.append(image)
        story.append(Spacer(1, 6))

    if disease_info:
        description = disease_info.get("description")
        if description:
            story.append(Paragraph("Overview", styles["heading"]))
            story.append(Paragraph(_text(description), styles["body"]))

        story.extend(_section("Symptoms", _list_items(disease_info, "symptoms")))
        story.extend(_section("Causes", _list_items(disease_info, "causes")))
        story.extend(_section("General Treatment", _list_items(disease_info, "treatment")))
        story.extend(_section("Prevention", _list_items(disease_info, "prevention")))
        story.extend(_section("Organic Treatment", _list_items(disease_info, "organic_treatment")))
        story.extend(_section("Chemical Treatment", _list_items(disease_info, "chemical_treatment")))
        story.extend(_section("Chemical Safety", _list_items(disease_info, "chemical_safety")))
    elif analysis.status == "uncertain":
        story.append(Paragraph("Result Note", styles["heading"]))
        story.append(
            Paragraph(
                "No disease name could be assigned with sufficient confidence. "
                "Submit another clear leaf photo for a more reliable result.",
                styles["body"],
            )
        )

    story.append(
        Paragraph(
            "This report is informational. Consult a local agronomist or extension service "
            "before applying any chemical treatment.",
            styles["note"],
        )
    )

    doc.build(story)
    return buffer.getvalue()


def build_summary_pdf(items: list[dict[str, Any]], farmer_name: str = "") -> bytes:
    """Build a farm-level summary PDF from the farmer's stored analyses only."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    styles = _styles()
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        title="TomatoCare AI",
        author="TomatoCare AI",
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )

    total = len(items)
    healthy = sum(1 for item in items if item.get("status") == "healthy")
    diseased = sum(1 for item in items if item.get("status") == "diseased")
    uncertain = sum(1 for item in items if item.get("status") == "uncertain")

    story: list[Any] = [
        Paragraph("TomatoCare AI", styles["title"]),
        Paragraph(
            "AI-assisted detection report &nbsp;&nbsp;|&nbsp;&nbsp; "
            f"Farmer: {_text(farmer_name or 'Not provided')} &nbsp;&nbsp;|&nbsp;&nbsp; "
            f"Generated: {_text(datetime.now().strftime('%Y-%m-%d %H:%M'))}",
            styles["subtitle"],
        ),
    ]

    counts = [
        ["Total analyses", str(total)],
        ["Healthy", str(healthy)],
        ["Diseased", str(diseased)],
        ["Uncertain", str(uncertain)],
    ]
    count_table = Table([[_text(a), _text(b)] for a, b in counts], colWidths=[45 * mm, 25 * mm])
    count_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#E8F5E9")),
                ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#1B5E20")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#C8E6C9")),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.extend([count_table, Spacer(1, 12)])

    story.append(Paragraph("Disease-wise Summary", styles["heading"]))
    disease_rows = [["Disease / Condition", "Count", "Share"]]
    for name, count in _disease_counts(items):
        share = f"{count / total * 100:.1f}%" if total else "0.0%"
        disease_rows.append([_text(name), _text(count), _text(share)])
    disease_table = Table(
        disease_rows, colWidths=[108 * mm, 30 * mm, 30 * mm], repeatRows=1
    )
    disease_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1B5E20")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#C8E6C9")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    story.extend([disease_table, Spacer(1, 12)])

    if items:
        story.append(Paragraph("Stored Analyses", styles["heading"]))
        header = ["ID", "Date / Time", "Image", "Disease", "Confidence", "Treatment"]
        data: list[list[Any]] = [header]
        for item in items:
            thumbnail = _image_flowable(item.get("image_path"), 66.0, 42.0)
            info = item.get("disease_info") or {}
            disease_name = info.get("display_name") or item.get("prediction") or "Not classified"
            data.append(
                [
                    str(item.get("id", "")),
                    _created_at(item.get("created_at")),
                    thumbnail if thumbnail is not None else _text("Not available"),
                    str(disease_name),
                    f"{float(item.get('confidence') or 0) * 100:.1f}%",
                    _treatment_summary(item.get("disease_info")),
                ]
            )
        table = Table(
            data,
            colWidths=[12 * mm, 30 * mm, 24 * mm, 42 * mm, 20 * mm, 50 * mm],
            repeatRows=1,
        )
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1B5E20")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                    ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#C8E6C9")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 3),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ]
            )
        )
        story.append(table)
    else:
        story.append(
            Paragraph("No analyses have been stored for this account yet.", styles["body"])
        )

    story.append(
        Paragraph(
            "Affected area, severity and plant health score are Not Available until a "
            "validated segmentation or measurement method is implemented. This report "
            "contains only analyses stored for this farmer account.",
            styles["note"],
        )
    )
    doc.build(story)
    return buffer.getvalue()
