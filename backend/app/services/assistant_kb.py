"""Curated assistant knowledge base with optional LLM enhancement.

Keyword scoring always produces a grounded answer first. If all three LLM
settings are present, an OpenAI-compatible chat completion is attempted with
that answer and the user's real stored analysis as context; any failure falls
back to the curated answer. The LLM can therefore rephrase guidance but is
never the source of a diagnosis or severity value.
"""

from __future__ import annotations

import json
import logging
import urllib.request
from datetime import date, datetime
from typing import Any

from ..config import settings
from ..ml.disease_info import DISEASE_INFO, HEALTHY_ADVICE, get_disease_info

logger = logging.getLogger(__name__)

DEFAULT_SUGGESTIONS: list[str] = [
    "What are the symptoms of early blight?",
    "How can I treat late blight organically?",
    "How often should I water tomato plants?",
    "Which fertilizer is best for tomatoes?",
    "Explain my last result",
]

_DISEASE_ALIASES: dict[str, list[str]] = {
    "Bacterial Spot": [
        "bacterial spot", "bacterial leaf spot", "xanthomonas", "bacteria spot",
    ],
    "Early Blight": [
        "early blight", "alternaria", "bull's-eye", "bullseye",
    ],
    "Healthy": [
        "healthy", "no disease", "not diseased", "looks fine", "looks normal",
    ],
    "Late Blight": ["late blight", "phytophthora", "blight"],
    "Leaf Mold": ["leaf mold", "leaf mould", "fulvia", "passalora"],
    "Septoria Leaf Spot": [
        "septoria", "septoria leaf spot", "septoria spot", "grey leaf spot",
    ],
    "Mosaic Virus": [
        "mosaic virus", "mosaic", "tmv", "tomv", "tobacco mosaic", "tomato mosaic",
        "mottled leaves",
    ],
    "Spider Mites": [
        "spider mite", "spider mites", "two spotted spider mite", "mites", "webbing",
        "stippling",
    ],
    "Target Spot": [
        "target spot", "target spots", "corynespora", "corynespora leaf spot",
    ],
    "Yellow Leaf Curl Virus": [
        "yellow leaf curl", "yellow leaf curl virus", "tylcv", "leaf curl virus",
        "whitefly", "whiteflies", "curled yellow leaves",
    ],
}

_ASPECT_KEYWORDS: dict[str, list[str]] = {
    "symptoms": [
        "symptom", "symptoms", "sign", "signs", "look like", "looks like",
        "identify", "recognize", "how to tell", "appearance", "spots look",
    ],
    "treatment": [
        "treat", "treatment", "treatments", "cure", "control", "manage",
        "management", "remedy", "spray", "organic", "organically", "fix", "kill",
    ],
    "prevention": [
        "prevent", "prevention", "preventing", "avoid", "protect", "protection",
        "stop it", "keep it from", "proactive", "ward off",
    ],
}

_EXPLAIN_KEYWORDS = [
    "explain my last result", "explain last result", "explain this result",
    "explain this", "my last result", "last result", "my result", "my last analysis",
    "last analysis", "recent analysis", "last detection", "my last detection",
    "what does this mean", "what does that mean", "interpret my result",
    "what was my result", "how did my test go", "how did my result",
]

_TOPIC_INTENTS: list[dict[str, Any]] = [
    {
        "id": "watering",
        "keywords": [
            "water", "watering", "watered", "irrigation", "how often", "how much water",
            "drip", "soak", "overwater", "underwater",
        ],
        "reply": (
            "Tomato plants grow best with deep, consistent watering rather than frequent "
            "shallow sprinkles. Aim for roughly 1-1.5 inches (25-40 mm) of water per week, "
            "more during hot or windy weather, and check the soil before adding more. "
            "Water at the base early in the morning, keep the leaves dry, and apply a "
            "2-3 inch (5-8 cm) mulch layer to hold moisture and reduce disease splash. "
            "Irregular watering can cause fruit cracking and blossom-end rot."
        ),
    },
    {
        "id": "fertilizer",
        "keywords": [
            "fertilizer", "fertiliser", "fertilize", "fertilise", "feed", "feeding",
            "nutrient", "nutrients", "nitrogen", "npk", "manure", "compost tea",
        ],
        "reply": (
            "Start with a balanced tomato fertilizer, such as NPK 10-10-10, worked into the "
            "soil before planting according to the label. Once the first fruit sets, switch "
            "to a lower-nitrogen, higher-potassium feed to encourage fruiting rather than "
            "leafy growth. Side-dress every 3-4 weeks during active growth, water well after "
            "feeding, and avoid excess nitrogen, which encourages disease-prone foliage. "
            "A soil test is the best guide for exact rates."
        ),
    },
    {
        "id": "protection",
        "keywords": [
            "general protection", "protect plants", "protect my tomatoes", "plant protection",
            "prevent disease", "disease prevention", "keep plants healthy", "overall care",
            "crop rotation", "sanitation", "good practice", "best practice",
        ],
        "reply": (
            "Use an integrated approach: choose resistant varieties, rotate tomato crops "
            "away from the same bed for 3-4 years, and remove plant debris at season end. "
            "Stake or cage plants, space them for airflow, mulch the soil and use drip "
            "irrigation so leaves stay dry. Inspect leaves weekly, remove spotted leaves "
            "immediately, and disinfect tools. Preventive copper or biological sprays can "
            "help in high-pressure weather - always follow the product label."
        ),
    },
]

_SYSTEM_PROMPT = (
    "You are a concise, practical tomato-growing assistant. Reply in plain English in "
    "under 150 words. Use the curated reference answer and the stored analysis facts when "
    "they are provided. Never state a disease diagnosis unless it appears in the stored "
    "analysis facts. Never invent a severity value. Do not recommend chemical active "
    "ingredients that are not in the reference answer."
)


def _score(text: str, keywords: list[str]) -> float:
    score = 0.0
    for keyword in keywords:
        needle = keyword.casefold()
        if needle in text:
            score += 2.0 if " " in needle else 1.0
    return score


def _field(obj: Any, name: str) -> Any:
    if isinstance(obj, dict):
        return obj.get(name)
    return getattr(obj, name, None)


def _analysis_facts(analysis: Any) -> dict[str, Any]:
    created = _field(analysis, "created_at")
    if isinstance(created, (datetime, date)):
        created_text = created.isoformat()
    else:
        created_text = str(created or "")
    return {
        "status": _field(analysis, "status"),
        "prediction": _field(analysis, "prediction"),
        "confidence": _field(analysis, "confidence"),
        "severity": _field(analysis, "severity"),
        "created_at": created_text,
        "message": _field(analysis, "message"),
    }


def _bullets(items: Any, limit: int | None = None) -> list[str]:
    if not isinstance(items, (list, tuple)):
        return []
    values = [str(item) for item in items if str(item).strip()]
    return values[:limit] if limit is not None else values


def _format_bullets(items: list[str]) -> str:
    return "\n".join(f"- {item}" for item in items)


def _disease_answer_raw(name: str, aspect: str) -> tuple[str, list[str]]:
    info = get_disease_info(name) or {}
    title = str(info.get("name") or name)
    summary = str(info.get("description") or "")

    if aspect == "symptoms":
        details = _bullets(info.get("symptoms"))
        reply = f"Common signs of {title}:\n{_format_bullets(details)}" if details else summary
        return reply, [
            f"How do I treat {title}?",
            f"What causes {title}?",
            f"How can I prevent {title}?",
        ]

    if aspect == "treatment":
        steps = _bullets(info.get("treatment"))
        organic = _bullets(info.get("organic_treatment"))
        chemical = _bullets(info.get("chemical_treatment"))
        safety = _bullets(info.get("chemical_safety"))
        if not steps and not organic and not chemical:
            reply = f"No treatment is needed for {title}. {safety[0] if safety else summary}"
        else:
            parts = [f"Managing {title}:"]
            if steps:
                parts.append("General steps:\n" + _format_bullets(steps))
            if organic:
                parts.append("Organic options:\n" + _format_bullets(organic))
            if chemical:
                parts.append("Chemical options (follow the label):\n" + _format_bullets(chemical))
            if safety:
                parts.append("Safety:\n" + _format_bullets(safety))
            reply = "\n\n".join(parts)
        return reply, [
            f"How can I prevent {title}?",
            f"What are the symptoms of {title}?",
            "Which treatments are organic?",
        ]

    if aspect == "prevention":
        steps = _bullets(info.get("prevention")) or list(HEALTHY_ADVICE)
        return f"To reduce the risk of {title}:\n{_format_bullets(steps)}", [
            f"What are the symptoms of {title}?",
            f"How do I treat {title}?",
            "What is an integrated protection plan?",
        ]

    details = _bullets(info.get("symptoms"), limit=3)
    response = summary
    if details:
        response += "\n\nLook for:\n" + _format_bullets(details)
    first_step = _bullets(info.get("treatment"), limit=1)
    if first_step:
        response += "\n\nFirst step: " + first_step[0]
    return response, [
        f"How do I treat {title}?",
        f"What are the symptoms of {title}?",
        f"How can I prevent {title}?",
    ]


_HEALTHY_SUGGESTIONS = [
    "How can I keep my tomato plants healthy?",
    "How often should I water tomato plants?",
    "Which fertilizer is best for tomatoes?",
]


def _disease_answer(name: str, aspect: str) -> tuple[str, list[str]]:
    reply, suggestions = _disease_answer_raw(name, aspect)
    if str(name).casefold() == "healthy":
        return reply, list(_HEALTHY_SUGGESTIONS)
    return reply, suggestions


def _explain_answer(analysis: Any) -> tuple[str, list[str]]:
    facts = _analysis_facts(analysis)
    if not facts["status"]:
        return (
            "I do not have a previous result for your account yet. Upload a leaf photo on the "
            "Detect page, then ask me to explain it.",
            DEFAULT_SUGGESTIONS,
        )

    confidence = 0.0
    try:
        confidence = float(facts["confidence"] or 0.0)
    except (TypeError, ValueError):
        pass
    pct = f"{confidence * 100:.0f}%"
    created = str(facts["created_at"] or "")[:10]
    when = f"dated {created}" if created else "from your account"
    status = str(facts["status"]).casefold()
    prediction = facts["prediction"]

    if status == "uncertain":
        return (
            f"Your most recent analysis ({when}) was uncertain, with {pct} confidence. "
            "No disease name was assigned because the photo did not provide enough clear "
            "evidence. Please upload another clear, well-lit photo of a single leaf.",
            [
                "What makes a photo good for detection?",
                "What are the symptoms of early blight?",
                "How can I protect my tomato plants?",
            ],
        )

    if prediction:
        suggestions = [
            f"What are the symptoms of {prediction}?",
            f"How can I treat {prediction} organically?",
            f"How can I prevent {prediction}?",
        ]
    else:
        suggestions = DEFAULT_SUGGESTIONS

    if status == "healthy":
        care = _bullets(HEALTHY_ADVICE, limit=2)
        return (
            f"Your most recent analysis ({when}) showed a healthy leaf with {pct} confidence. "
            "No disease was detected in that photo. Keep it that way by following a few basics: "
            + _format_bullets(care),
            list(_HEALTHY_SUGGESTIONS),
        )

    label = str(prediction)
    severity_note = (
        f" The model reported a severity of {facts['severity']}."
        if facts["severity"]
        else ""
    )
    info = get_disease_info(prediction)
    steps = _bullets(info.get("treatment"), limit=2) if info else []
    guidance = (
        " Suggested first steps:\n" + _format_bullets(steps)
        if steps
        else " Ask me for treatment and prevention advice for this disease."
    )
    return (
        f"Your most recent analysis ({when}) indicated {label} with {pct} confidence."
        + severity_note
        + guidance
        + " This explanation is based only on your stored result.",
        suggestions,
    )


def _knowledge_answer(message: str, last_analysis: Any) -> tuple[str, list[str]]:
    text = " ".join(str(message or "").split()).casefold()

    if _score(text, _EXPLAIN_KEYWORDS) > 0:
        return _explain_answer(last_analysis)

    best_disease: str | None = None
    best_aspect = "overview"
    best_score = 0.0
    for name, aliases in _DISEASE_ALIASES.items():
        alias_score = _score(text, aliases)
        if alias_score <= 0:
            continue
        aspect_scores = {key: _score(text, words) for key, words in _ASPECT_KEYWORDS.items()}
        aspect = max(aspect_scores, key=lambda key: aspect_scores[key])
        total = alias_score + (0.5 * aspect_scores[aspect] if aspect_scores[aspect] else 0.0)
        if total > best_score:
            best_disease = name
            best_aspect = aspect if aspect_scores[aspect] else "overview"
            best_score = total

    best_topic: dict[str, Any] | None = None
    topic_score = 0.0
    for intent in _TOPIC_INTENTS:
        score = _score(text, intent["keywords"])
        if score > topic_score:
            best_topic = intent
            topic_score = score

    if best_topic is not None and topic_score >= best_score:
        return str(best_topic["reply"]), DEFAULT_SUGGESTIONS
    if best_disease is not None:
        return _disease_answer(best_disease, best_aspect)

    return (
        "I can help with tomato leaf diseases, watering, fertilizer and general plant "
        "protection. Ask about the symptoms or treatment of a specific disease, or ask me "
        "to explain your last result.",
        DEFAULT_SUGGESTIONS,
    )


def _llm_configured() -> bool:
    return all(
        str(getattr(settings, key, "") or "").strip()
        for key in ("LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL")
    )


def _call_llm(message: str, reference_reply: str, last_analysis: Any) -> str | None:
    """Attempt an OpenAI-compatible completion; return None on any failure."""
    if not _llm_configured():
        return None

    facts = _analysis_facts(last_analysis) if last_analysis is not None else None
    context = (
        f"Curated reference answer:\n{reference_reply}\n\n"
        + (
            "Stored analysis facts for this user:\n" + json.dumps(facts, ensure_ascii=False)
            if facts
            else "No stored analysis is available for this user."
        )
    )
    payload = {
        "model": settings.LLM_MODEL,
        "messages": [
            {"role": "system", "content": _SYSTEM_PROMPT},
            {"role": "user", "content": f"Context:\n{context}\n\nQuestion: {message}"},
        ],
        "temperature": 0.3,
        "max_tokens": 400,
    }
    url = str(settings.LLM_BASE_URL).strip().rstrip("/") + "/chat/completions"
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.LLM_API_KEY}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            body = json.loads(response.read().decode("utf-8"))
        content = body["choices"][0]["message"]["content"]
        if isinstance(content, str) and content.strip():
            return content.strip()
    except Exception:
        logger.warning("LLM call failed; using the curated knowledge-base answer.", exc_info=True)
    return None


def answer(message: str, last_analysis: Any = None) -> tuple[str, list[str]]:
    """Return a grounded reply and follow-up suggestions for ``message``."""
    reply, suggestions = _knowledge_answer(message, last_analysis)
    enhanced = _call_llm(message, reply, last_analysis)
    return (enhanced or reply), suggestions


__all__ = ["DEFAULT_SUGGESTIONS", "DISEASE_INFO", "answer"]
