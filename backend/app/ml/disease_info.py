"""Curated, static tomato pathology knowledge base.

This module is explanatory only: it is never used to choose a prediction. It
simply attaches practical guidance to a class name already produced by the
trained model (or returned by an earlier stored analysis).
"""

from __future__ import annotations

from copy import deepcopy

HEALTHY_ADVICE: list[str] = [
    "Water deeply at the base early in the morning and let the foliage dry during the day.",
    "Apply a balanced tomato fertilizer following the product label; avoid excess nitrogen.",
    "Provide at least 6-8 hours of direct sunlight and good air circulation.",
    "Mulch around the base to conserve moisture and stop soil from splashing onto leaves.",
    "Inspect leaves weekly and remove any spotted leaf as soon as it appears.",
    "Stake or cage plants and rotate tomato crops to a new bed each season.",
]

DISEASE_INFO: dict[str, dict[str, object]] = {
    "Bacterial Spot": {
        "name": "Bacterial Spot",
        "description": (
            "Bacterial spot is caused by Xanthomonas bacteria. It produces small, dark, "
            "water-soaked leaf spots that can merge, yellow the foliage and cause early "
            "leaf drop. Severe infections reduce fruit quality and marketable yield."
        ),
        "symptoms": [
            "Small, round, water-soaked spots that turn dark brown or black",
            "Spots often have a narrow yellow halo and may join into irregular lesions",
            "Heavily spotted leaves yellow, curl and drop prematurely",
            "Dark, slightly raised scabby spots on stems, flowers and fruit",
        ],
        "causes": [
            "Xanthomonas bacteria, often X. euvesicatoria or related species",
            "Warm, rainy weather and frequent overhead irrigation",
            "Infected seed, transplants, tools or rain splash moving bacteria",
            "Dense plantings with poor airflow and prolonged leaf wetness",
        ],
        "treatment": [
            "Remove and destroy badly infected leaves; do not compost them",
            "Apply a copper-based bactericide early and repeat after heavy rain, as labelled",
            "Stake and prune plants to improve airflow and avoid handling wet foliage",
            "Use disease-free seed and resistant cultivars for future plantings",
        ],
        "prevention": [
            "Start with certified disease-free seed or healthy transplants",
            "Rotate away from tomatoes and peppers for at least 2-3 years",
            "Water at soil level in the morning so leaves dry quickly",
            "Disinfect pruning tools and keep workers out of wet plantings",
        ],
        "organic_treatment": [
            "Spray an organic-approved copper hydroxide or copper octanoate product at label rates",
            "Use a Bacillus amyloliquefaciens bio-bactericide as a preventive programme",
            "Remove infected debris and widen plant spacing to reduce leaf wetness",
        ],
        "chemical_treatment": [
            "Copper oxychloride or copper hydroxide bactericide sprays",
            "Mancozeb or chlorothalonil protectant programmes where registered for bacterial spot",
        ],
        "chemical_safety": [
            "Read the label for dose, spray interval and required personal protective equipment",
            "Respect the pre-harvest interval before picking fruit",
            "Do not spray in windy weather and keep people and pets away until foliage is dry",
        ],
    },
    "Early Blight": {
        "name": "Early Blight",
        "description": (
            "Early blight is a fungal disease caused mainly by Alternaria solani. It usually "
            "starts on lower, older leaves with distinctive dark rings and can steadily "
            "defoliate plants, exposing fruit to sunscald and reducing yield."
        ),
        "symptoms": [
            "Dark brown spots with concentric rings, giving a bull's-eye appearance",
            "Yellowing of the tissue around spots, starting with lower leaves",
            "Spots enlarge and merge until affected leaves dry up and fall",
            "Dark, sunken lesions on stems and near the blossom end of fruit",
        ],
        "causes": [
            "The fungus Alternaria solani surviving in soil and crop debris",
            "Warm temperatures combined with long periods of wet foliage",
            "Rain or overhead irrigation splashing spores from soil onto leaves",
            "Weak or nutrient-stressed plants and crowded, unstaked growth",
        ],
        "treatment": [
            "Remove and destroy spotted lower leaves, working from the bottom up",
            "Apply a protective fungicide at the first sign and repeat in wet weather",
            "Mulch the soil and water at the base to limit spore splash",
            "Keep plants vigorous with balanced feeding and consistent moisture",
        ],
        "prevention": [
            "Rotate tomatoes and related crops out of the bed for 3-4 years",
            "Stake or cage plants and space them for good air movement",
            "Water early in the day with drip or soaker hoses",
            "Remove crop debris at the end of the season and choose resistant varieties",
        ],
        "organic_treatment": [
            "Apply copper hydroxide or copper octanoate sprays as a preventive",
            "Use Bacillus subtilis-based biofungicides early in disease development",
            "Prune lower leaves and mulch to reduce soil-to-leaf splash",
        ],
        "chemical_treatment": [
            "Chlorothalonil or mancozeb protectant sprays",
            "Azoxystrobin or difenoconazole products where registered for early blight",
        ],
        "chemical_safety": [
            "Follow the label for dosage, personal protection and spray intervals",
            "Rotate fungicides from different mode-of-action groups to slow resistance",
            "Observe the pre-harvest interval and avoid spray drift",
        ],
    },
    "Healthy": {
        "name": "Healthy",
        "description": (
            "No disease signs were detected in the submitted leaf image. Keep up the routine "
            "care below so the plant stays productive and resistant to common tomato diseases."
        ),
        "symptoms": [
            "No dark lesions, spots or chlorotic patches visible in the image",
            "No obvious distortion, curling or unusual wilting of the leaf",
        ],
        "causes": [
            "No disease was detected in the submitted photograph",
            "Consistent care and favourable growing conditions support healthy foliage",
        ],
        "treatment": [],
        "prevention": HEALTHY_ADVICE,
        "organic_treatment": [],
        "chemical_treatment": [],
        "chemical_safety": [
            "No treatment is needed for a healthy plant; avoid unnecessary pesticide applications.",
        ],
    },
    "Late Blight": {
        "name": "Late Blight",
        "description": (
            "Late blight is a fast-moving disease caused by the oomycete Phytophthora "
            "infestans. In cool, wet weather it can destroy foliage and fruit within days, "
            "so rapid detection and clean-up are essential."
        ),
        "symptoms": [
            "Large, irregular, water-soaked grey-green lesions that quickly turn brown",
            "White, fuzzy mould on the underside of leaves in humid conditions",
            "Stems develop dark, greasy lesions and may collapse",
            "Fruit shows firm, dark, leathery patches and can rot rapidly",
        ],
        "causes": [
            "Phytophthora infestans, spread by wind-blown spores",
            "Cool, humid, rainy weather with prolonged leaf wetness",
            "Infected potato tubers, volunteer plants or contaminated transplants",
            "Poor drainage and dense, poorly ventilated foliage",
        ],
        "treatment": [
            "Remove and destroy infected leaves and plants immediately; bag before moving",
            "Apply a fungicide at the first warning and repeat according to the label in wet weather",
            "Improve drainage and avoid overhead irrigation",
            "Destroy leftover tubers and plant debris from the previous season",
        ],
        "prevention": [
            "Plant resistant cultivars where available",
            "Use certified seed potato and disease-free tomato transplants",
            "Space and stake plants for airflow; remove volunteers promptly",
            "Monitor local weather advisories and protect plants before wet, cool spells",
        ],
        "organic_treatment": [
            "Apply preventive copper-based sprays where permitted by local regulations",
            "Remove and destroy infected plant material immediately, not into the compost heap",
            "Grow resistant varieties and improve air circulation",
        ],
        "chemical_treatment": [
            "Protectant sprays such as chlorothalonil or mancozeb",
            "Systemic options such as metalaxyl/mefenoxam or mandipropamid where registered",
        ],
        "chemical_safety": [
            "Read and follow the product label for rate, protective gear and interval",
            "Respect the pre-harvest interval and avoid spraying near water sources",
            "Rotate active ingredients to reduce the risk of resistance",
        ],
    },
    "Leaf Mold": {
        "name": "Leaf Mold",
        "description": (
            "Leaf mold is a fungal disease caused by Fulvia fulva (Passalora fulva). It thrives "
            "in humid, sheltered conditions such as greenhouses, producing a distinctive "
            "olive-coloured growth on the underside of leaves."
        ),
        "symptoms": [
            "Pale yellow or light green patches on the upper leaf surface",
            "Olive-green to brown velvety mould on the underside opposite the yellow patches",
            "Leaves curl, wilt and drop as infections multiply",
            "Fruit may develop dark, leathery rot near the stem end",
        ],
        "causes": [
            "The fungus Fulvia fulva surviving on leaves and plant debris",
            "Relative humidity above about 85 percent and poor ventilation",
            "Overcrowded plants, greenhouse growing and wet foliage",
            "Overhead watering late in the day",
        ],
        "treatment": [
            "Remove and destroy infected leaves and improve ventilation immediately",
            "Apply a labelled fungicide when symptoms first appear in humid weather",
            "Water at the base and avoid wetting foliage, especially in the evening",
            "Reduce plant density and remove lower leaves that touch the soil",
        ],
        "prevention": [
            "Choose leaf-mold-resistant cultivars for greenhouse or humid regions",
            "Maintain wide spacing and prune for open airflow",
            "Ventilate greenhouses and avoid excessive shading",
            "Use drip irrigation and clean up plant debris after harvest",
        ],
        "organic_treatment": [
            "Spray copper hydroxide or a Bacillus-based biofungicide as a preventive",
            "Prune for airflow and keep humidity low through ventilation",
            "Remove infected leaves promptly and avoid overhead watering",
        ],
        "chemical_treatment": [
            "Chlorothalonil or mancozeb protectant sprays where registered",
            "Difenoconazole or other systemic fungicides labelled for leaf mold",
        ],
        "chemical_safety": [
            "Follow label rates, protective equipment requirements and spray intervals",
            "Ventilate greenhouses before re-entry as directed on the label",
            "Observe the pre-harvest interval and rotate fungicide groups",
        ],
    },
    "Septoria Leaf Spot": {
        "name": "Septoria Leaf Spot",
        "description": (
            "Septoria leaf spot is caused by the fungus Septoria lycopersici. It produces many "
            "small, grey-centred circular spots, mainly on lower leaves, and can cause severe "
            "defoliation if left unchecked."
        ),
        "symptoms": [
            "Numerous small, circular spots with grey centres and dark brown margins",
            "Tiny black dots (fruiting bodies) visible in the centre of each spot",
            "A narrow yellow halo may surround older spots",
            "Lower leaves yellow and drop first; stems and fruit are rarely infected",
        ],
        "causes": [
            "The fungus Septoria lycopersici surviving on crop debris and stakes",
            "Wet foliage from rain, splash irrigation or high humidity",
            "Warm, showery weather and crowded, low-growing plants",
            "Soil splashing onto lower leaves from uncovered beds",
        ],
        "treatment": [
            "Pick off and destroy heavily spotted lower leaves",
            "Apply a protective fungicide at the first signs in wet weather",
            "Mulch the soil and switch to base watering to stop splash dispersal",
            "Improve light and airflow by staking and spacing plants",
        ],
        "prevention": [
            "Rotate away from tomatoes and related crops for 3-4 years",
            "Remove and destroy plant debris after harvest; disinfect reusable stakes",
            "Water with drip lines or soaker hoses early in the day",
            "Plant resistant or tolerant varieties where available",
        ],
        "organic_treatment": [
            "Use copper hydroxide or copper octanoate sprays as a preventive measure",
            "Apply Bacillus subtilis biofungicide early in the season",
            "Mulch thoroughly and remove lower spotted leaves to reduce splash",
        ],
        "chemical_treatment": [
            "Chlorothalonil or mancozeb protectant spray programmes",
            "Difenoconazole products labelled for Septoria leaf spot",
        ],
        "chemical_safety": [
            "Always follow the label for dose, protective equipment and intervals",
            "Rotate fungicide mode-of-action groups to manage resistance",
            "Respect the pre-harvest interval before harvesting fruit",
        ],
    },
    "Spider Mites": {
        "name": "Spider Mites",
        "description": (
            "Spider mites are tiny sap-feeding pests rather than a pathogen. They thrive in "
            "hot, dry conditions and cause stippled, yellowing leaves with fine webbing, "
            "reducing plant vigour and yield."
        ),
        "symptoms": [
            "Fine yellow or white stippling between leaf veins",
            "Tiny moving dots and fine silk webbing, usually on leaf undersides",
            "Leaves turn bronze, curl and drop in heavy infestations",
            "Affected growth is stunted and fruit set may suffer",
        ],
        "causes": [
            "Two-spotted spider mite (Tetranychus urticae) and related mites",
            "Hot, dry, dusty conditions and water-stressed plants",
            "Infested transplants, weeds or nearby infested crops",
            "Broad-spectrum insecticides that kill beneficial predatory mites",
        ],
        "treatment": [
            "Inspect leaf undersides and spray with a strong jet of water to dislodge mites",
            "Apply an insecticidal soap or horticultural oil spray labelled for tomatoes, covering both leaf surfaces",
            "Repeat treatments at label intervals because eggs are not killed by many sprays",
            "Remove badly infested leaves and dispose of them away from the garden",
        ],
        "prevention": [
            "Keep plants evenly watered and raise humidity around greenhouse plants in dry spells",
            "Control weeds and avoid bringing infested transplants into the crop",
            "Encourage beneficial insects by avoiding unnecessary broad-spectrum insecticides",
            "Inspect new plants weekly, especially in hot weather",
        ],
        "organic_treatment": [
            "Insecticidal soap or potassium salts of fatty acids sprays",
            "Neem oil or horticultural oil sprays where labelled for mites",
            "Release predatory mites in greenhouses where appropriate",
        ],
        "chemical_treatment": [
            "Miticide products labelled for spider mites on tomatoes",
            "Contact or systemic options only as directed by local registration",
        ],
        "chemical_safety": [
            "Read the label for dose, protective gear, interval and compatibility with beneficial insects",
            "Avoid spraying in direct sun or when plants are water-stressed",
            "Observe the pre-harvest interval before harvesting fruit",
        ],
    },
    "Target Spot": {
        "name": "Target Spot",
        "description": (
            "Target spot is a fungal disease caused mainly by Corynespora cassiicola. It forms "
            "dark, ringed leaf spots that can merge and defoliate plants, exposing fruit to sun "
            "and reducing marketable yield."
        ),
        "symptoms": [
            "Small, dark brown spots with darker concentric rings and a yellow halo",
            "Spots enlarge and merge into irregular lesions on older leaves",
            "Heavily spotted leaves yellow, wither and drop early",
            "Fruit can develop dark, sunken lesions near the stem end",
        ],
        "causes": [
            "The fungus Corynespora cassiicola surviving in crop debris and soil",
            "Warm, humid, rainy weather and long periods of wet foliage",
            "Overhead irrigation and rain splash moving spores onto leaves",
            "Crowded, unstaked plants with poor airflow and weak growth",
        ],
        "treatment": [
            "Remove and destroy heavily spotted leaves, starting with the lower foliage",
            "Apply a labelled fungicide at the first signs and repeat in wet weather",
            "Mulch the soil and water at the base to limit spore splash",
            "Stake and space plants to improve light and airflow",
        ],
        "prevention": [
            "Rotate away from tomatoes and related host crops for at least 2-3 years",
            "Use resistant or tolerant varieties where available",
            "Water early in the day with drip lines or soaker hoses",
            "Remove crop debris after harvest and disinfect reusable stakes",
        ],
        "organic_treatment": [
            "Apply copper hydroxide or copper octanoate sprays as a preventive",
            "Use Bacillus subtilis-based biofungicides early in disease development",
            "Prune lower leaves and mulch to reduce leaf wetness and splash",
        ],
        "chemical_treatment": [
            "Chlorothalonil or mancozeb protectant sprays where registered",
            "Difenoconazole or azoxystrobin products labelled for target spot",
        ],
        "chemical_safety": [
            "Follow the label for dosage, protective equipment and spray intervals",
            "Rotate fungicide mode-of-action groups to slow resistance",
            "Observe the pre-harvest interval and avoid spray drift",
        ],
    },
    "Yellow Leaf Curl Virus": {
        "name": "Yellow Leaf Curl Virus",
        "description": (
            "Tomato yellow leaf curl virus is spread by whiteflies. Infected plants show yellow, "
            "curled, stunted growth and poor fruit set. There is no cure once a plant is "
            "infected, so management focuses on virus-free planting material and whitefly control."
        ),
        "symptoms": [
            "Leaves curl upward and become yellow, sometimes with a mild mosaic pattern",
            "Leaves are smaller, thicker, brittle and may roll inward",
            "Plants are stunted with shortened internodes and reduced flowering",
            "Fruits are few, small, deformed or fail to ripen normally",
        ],
        "causes": [
            "Tomato yellow leaf curl virus (TYLCV) and related begomoviruses",
            "Silverleaf whitefly (Bemisia tabaci) feeding transmits the virus",
            "Infected transplants and nearby infected tomato or pepper plants",
            "Warm conditions, weeds and dense plantings that favour whiteflies",
        ],
        "treatment": [
            "Remove and destroy infected plants promptly; do not compost them",
            "Control whiteflies with yellow sticky traps and labelled products",
            "Use insect-proof netting in nurseries and greenhouses",
            "There is no curative treatment; focus on protecting healthy plants",
        ],
        "prevention": [
            "Plant certified virus-free seedlings and resistant or tolerant varieties where available",
            "Control whiteflies early and monitor with yellow sticky traps",
            "Remove weeds and volunteer tomatoes that can harbour virus or whiteflies",
            "Separate new plantings from older infected crops and use clean tools",
        ],
        "organic_treatment": [
            "Yellow sticky traps and insect-proof mesh to reduce whitefly pressure",
            "Insecticidal soap or neem oil sprays labelled for whiteflies, repeated as directed",
            "Release beneficial insects such as Encarsia formosa in protected crops",
        ],
        "chemical_treatment": [
            "Whitefly insecticides labelled for tomatoes, rotated by mode of action",
            "Systemic options only where registered and permitted for the crop",
        ],
        "chemical_safety": [
            "Follow label rates, protective equipment, re-entry and pre-harvest intervals",
            "Avoid spraying during flowering when pollinators are active",
            "Rotate active ingredients to slow whitefly resistance",
        ],
    },
    "Mosaic Virus": {
        "name": "Mosaic Virus",
        "description": (
            "Mosaic viruses such as tobacco mosaic virus and tomato mosaic virus cause mottled "
            "light and dark green foliage, distorted growth and reduced yields. They spread "
            "mainly through contaminated hands, tools and plant material; infected plants cannot "
            "be cured."
        ),
        "symptoms": [
            "Mottled light and dark green patches giving a mosaic pattern",
            "Puckered, distorted or narrowed leaves with a rough texture",
            "Stunted plants with shortened stems and reduced fruit set",
            "Fruit may show mottling, distorted growth or internal browning",
        ],
        "causes": [
            "Tobacco mosaic virus (TMV), Tomato mosaic virus (ToMV) and related viruses",
            "Mechanical spread through hands, tools, stakes, trays and clothing",
            "Contaminated seed, soil or infected crop debris",
            "Handling plants with wet foliage or using tobacco around plants",
        ],
        "treatment": [
            "Remove and destroy infected plants; there is no cure",
            "Disinfect tools, stakes, trays and hands after handling suspect plants",
            "Remove weeds that can host the virus",
            "Use virus-free seed or certified transplants for future plantings",
        ],
        "prevention": [
            "Choose virus-resistant varieties where available",
            "Wash hands and sterilise pruning tools frequently",
            "Avoid tobacco use around plants and handle foliage when dry",
            "Rotate crops and remove plant debris after harvest",
        ],
        "organic_treatment": [
            "No organic cure exists; sanitation and resistant varieties are the practical measures",
            "Use clean tools, virus-free seed and certified transplant material",
            "Remove and destroy infected plants immediately",
        ],
        "chemical_treatment": [
            "No curative chemical treatment is available for mosaic viruses",
            "Insecticides do not control mechanically transmitted mosaic viruses",
        ],
        "chemical_safety": [
            "Do not apply pesticides in an attempt to cure a viral disease",
            "Follow label instructions for any product used against other pests",
            "Disinfect tools and hands after handling infected plants",
        ],
    },
}


def get_disease_info(name: str | None) -> dict[str, object] | None:
    """Return a copy of the knowledge-base entry for ``name``, if known.

    Matching is exact first, then case-insensitive, so stored predictions from
    older data still resolve. The farmer-facing display name and reference
    photo are attached from ``DISEASE_META`` for API and PDF consumers. The
    canonical ``name`` is never changed.
    """
    if not name:
        return None
    matched_name: str | None = name if name in DISEASE_INFO else None
    entry = DISEASE_INFO.get(name)
    if entry is None:
        folded = str(name).strip().casefold()
        for key, value in DISEASE_INFO.items():
            if key.casefold() == folded:
                matched_name, entry = key, value
                break
    if entry is None:
        return None

    result = deepcopy(entry)
    meta = DISEASE_META.get(matched_name or "")
    if meta is not None:
        result.setdefault("display_name", meta["display_name"])
        result.setdefault("photo", meta["photo"])
    return result


# Display metadata for the Disease Information Centre. ``name`` remains the
# canonical model label; ``display_name`` is the farmer-facing library title.
# Photos are correctly labelled PlantVillage reference images (see CREDITS in
# frontend/src/data/gallery.js); the SVG illustrations remain as offline fallbacks.
DISEASE_META: dict[str, dict[str, str]] = {
    "Bacterial Spot": {
        "slug": "bacterial-spot",
        "display_name": "Bacterial Spot",
        "short_description": "Small dark, water-soaked spots with yellow halos.",
        "reference_image": "/reference/bacterial-spot.svg",
        "photo": "/gallery/bacterial-spot.jpg",
    },
    "Early Blight": {
        "slug": "early-blight",
        "display_name": "Early Blight",
        "short_description": "Brown spots with concentric bull's-eye rings.",
        "reference_image": "/reference/early-blight.svg",
        "photo": "/gallery/early-blight.jpg",
    },
    "Healthy": {
        "slug": "healthy",
        "display_name": "Healthy Tomato Leaf",
        "short_description": "No disease signs visible in the submitted leaf.",
        "reference_image": "/reference/healthy.svg",
        "photo": "/gallery/healthy.jpg",
    },
    "Late Blight": {
        "slug": "late-blight",
        "display_name": "Late Blight",
        "short_description": "Fast-spreading water-soaked lesions and white mould.",
        "reference_image": "/reference/late-blight.svg",
        "photo": "/gallery/late-blight.jpg",
    },
    "Leaf Mold": {
        "slug": "leaf-mold",
        "display_name": "Tomato Leaf Mold",
        "short_description": "Yellow patches above, olive velvety mould below.",
        "reference_image": "/reference/leaf-mold.svg",
        "photo": "/gallery/leaf-mold.jpg",
    },
    "Septoria Leaf Spot": {
        "slug": "septoria-leaf-spot",
        "display_name": "Septoria Leaf Spot",
        "short_description": "Many small grey-centred spots with dark margins.",
        "reference_image": "/reference/septoria-leaf-spot.svg",
        "photo": "/gallery/septoria-leaf-spot.jpg",
    },
    "Mosaic Virus": {
        "slug": "mosaic-virus",
        "display_name": "Tomato Mosaic Virus",
        "short_description": "Light and dark green mosaic with distorted leaves.",
        "reference_image": "/reference/mosaic-virus.svg",
        "photo": "/gallery/mosaic-virus.jpg",
    },
    "Spider Mites": {
        "slug": "spider-mites",
        "display_name": "Spider Mite Damage",
        "short_description": "Fine stippling and webbing, usually on leaf undersides.",
        "reference_image": "/reference/spider-mites.svg",
        "photo": "/gallery/spider-mites.jpg",
    },
    "Target Spot": {
        "slug": "target-spot",
        "display_name": "Target Spot",
        "short_description": "Dark brown ringed spots with yellow halos.",
        "reference_image": "/reference/target-spot.svg",
        "photo": "/gallery/target-spot.jpg",
    },
    "Yellow Leaf Curl Virus": {
        "slug": "yellow-leaf-curl-virus",
        "display_name": "Tomato Yellow Leaf Curl Virus",
        "short_description": "Yellow, curled and stunted leaves spread by whiteflies.",
        "reference_image": "/reference/yellow-leaf-curl-virus.svg",
        "photo": "/gallery/yellow-leaf-curl-virus.jpg",
    },
}


def list_disease_info() -> list[dict[str, object]]:
    """Return every supported tomato-leaf class in canonical prediction order."""
    from .model import MODEL_CLASSES  # local import avoids a circular import

    result: list[dict[str, object]] = []
    for name in MODEL_CLASSES:
        entry = get_disease_info(name)
        meta = DISEASE_META[name]
        if entry is None:
            continue
        result.append(
            {
                "slug": meta["slug"],
                "name": name,
                "display_name": meta["display_name"],
                "short_description": meta["short_description"],
                "reference_image": meta["reference_image"],
                "photo": meta["photo"],
                **entry,
            }
        )
    return result


def get_disease_by_slug(slug: str) -> dict[str, object] | None:
    """Find a disease by its stable URL slug."""
    normalized = str(slug).strip().casefold()
    for name, meta in DISEASE_META.items():
        if meta["slug"] == normalized:
            entry = get_disease_info(name)
            if entry is None:
                return None
            return {
                "slug": meta["slug"],
                "name": name,
                "display_name": meta["display_name"],
                "short_description": meta["short_description"],
                "reference_image": meta["reference_image"],
                "photo": meta["photo"],
                **entry,
            }
    return None
