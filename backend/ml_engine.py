import numpy as np
from sklearn.cluster import DBSCAN
from sklearn.metrics.pairwise import cosine_similarity
from sentence_transformers import SentenceTransformer

# Location importance weights
LOCATION_WEIGHTS = {
    "hospital": 1.5,
    "school": 1.3,
    "market": 1.4,
    "station": 1.3,
    "park": 1.0,
    "residential": 1.0,
    "remote": 0.7,
    "default": 1.0
}

# Urgency keywords
CRITICAL_KEYWORDS = ["fire", "flood", "accident", "collapse", "death", "injury", "gas leak", "electrocution"]
HIGH_KEYWORDS = ["broken", "dangerous", "urgent", "immediate", "sewage overflow", "no water"]
MEDIUM_KEYWORDS = ["pothole", "garbage", "streetlight", "noise", "repair"]

CATEGORY_DEPARTMENT = {
    "Road": "Public Works Department",
    "Water": "Water Supply Board",
    "Electricity": "Power Department",
    "Sanitation": "Municipal Sanitation",
    "Public Safety": "Police / Safety Department",
    "Health": "Health Department",
    "Other": "General Administration"
}

from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

# Load once at startup (not on every request)
embedder = SentenceTransformer('paraphrase-multilingual-MiniLM-L12-v2')

# Reference sentences for urgency levels
URGENCY_REFERENCES = {
    "critical": [
        "fire broke out building burning",
        "serious accident injury people hurt",
        "gas leak dangerous emergency",
        "building collapsed people trapped",
        "aag lag gayi emergency hai",        # Hindi
        "bahut bada accident hua hai"         # Hindi
    ],
    "high": [
        "no water supply for days dangerous",
        "electric wire broken on road",
        "sewage overflow health hazard",
        "paani nahi aa raha kai dino se",     # Hindi
        "bijli ka taar tuta hua hai sadak pe" # Hindi
    ],
    "medium": [
        "pothole on road needs repair",
        "garbage not collected for days",
        "streetlight not working",
        "sadak pe gadha hai",                 # Hindi
        "kachra nahi utha"                    # Hindi
    ],
    "low": [
        "minor issue small problem",
        "general complaint suggestion",
        "chota sa masla hai"                  # Hindi
    ]
}

# Pre-compute reference embeddings once
REFERENCE_EMBEDDINGS = {
    level: embedder.encode(sentences)
    for level, sentences in URGENCY_REFERENCES.items()
}

SEVERITY_SCORES = {
    "critical": 1.0,
    "high": 0.7,
    "medium": 0.4,
    "low": 0.2
}

def get_text_severity(text: str) -> float:
    text_embedding = embedder.encode([text])
    
    best_level = "low"
    best_score = -1

    for level, ref_embeddings in REFERENCE_EMBEDDINGS.items():
        sims = cosine_similarity(text_embedding, ref_embeddings)
        max_sim = float(np.max(sims))
        if max_sim > best_score:
            best_score = max_sim
            best_level = level

    return SEVERITY_SCORES[best_level]

def get_location_weight(location_name: str) -> float:
    if not location_name:
        return LOCATION_WEIGHTS["default"]
    loc_lower = location_name.lower()
    for key, weight in LOCATION_WEIGHTS.items():
        if key in loc_lower:
            return weight
    return LOCATION_WEIGHTS["default"]

def get_time_sensitivity(category: str) -> float:
    high_time = ["Public Safety", "Health", "Electricity"]
    medium_time = ["Water", "Road"]
    if category in high_time:
        return 1.0
    elif category in medium_time:
        return 0.6
    return 0.3

def compute_urgency_score(text: str, location_name: str, category: str) -> tuple:
    text_severity = get_text_severity(text)        # 30%
    location_weight = get_location_weight(location_name)  # 25%
    time_sensitivity = get_time_sensitivity(category)     # 15%

    base_score = (
        text_severity * 0.30 +
        (location_weight / 1.5) * 0.25 +
        time_sensitivity * 0.15 +
        0.30  # volume/history default
    )

    final_score = min(base_score * location_weight, 1.0)

    if final_score >= 0.75:
        level = "critical"
    elif final_score >= 0.55:
        level = "high"
    elif final_score >= 0.35:
        level = "medium"
    else:
        level = "low"

    return round(final_score, 3), level

def get_department(category: str) -> str:
    return CATEGORY_DEPARTMENT.get(category, "General Administration")

def run_clustering(complaints: list) -> dict:
    if len(complaints) < 2:
        return {c["id"]: -1 for c in complaints}

    coords = np.array([[c["latitude"], c["longitude"]] for c in complaints])
    coords_rad = np.radians(coords)

    # 500m radius in radians
    epsilon = 0.5 / 6371.0

    db = DBSCAN(eps=epsilon, min_samples=2, algorithm='ball_tree', metric='haversine')
    labels = db.fit_predict(coords_rad)

    return {complaints[i]["id"]: int(labels[i]) for i in range(len(complaints))}