# app.py
# -------------------------------------------------
# EduMatch AI – Scholarship Recommendation API
# -------------------------------------------------

import os
import glob
import math
from typing import Optional, List

import joblib
import pandas as pd
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

DATA_GLOB = "*_scholarships_fixed_from_title_with_rank_and_requirements_20each.csv"
MODEL_PATH = "scholarship_model.pkl"


# ---------- DATA HELPERS ----------

def load_all_scholarships(data_dir: str = ".") -> pd.DataFrame:
    """Load and concatenate all scholarship CSVs."""
    pattern = os.path.join(data_dir, DATA_GLOB)
    paths = glob.glob(pattern)

    if not paths:
        raise RuntimeError(f"No CSV files found with pattern: {DATA_GLOB}")

    dfs = []
    for p in paths:
        df = pd.read_csv(p)
        df["source_file"] = os.path.basename(p)
        dfs.append(df)

    all_df = pd.concat(dfs, ignore_index=True)

    # Ensure numeric fields exist and have defaults
    for col, default in [
        ("min_gpa", 2.5),
        ("min_ielts", 5.5),
        ("qs_rank", 1201),
        ("min_sat", 1080),
    ]:
        if col not in all_df.columns:
            all_df[col] = default
        else:
            all_df[col] = all_df[col].fillna(default)

    # Guarantee text columns exist
    for col in [
        "subjects",
        "degrees_raw",
        "degree_tags",
        "university_clean",
        "university",
        "country",
        "funding",
        "title",
        "url",
    ]:
        if col not in all_df.columns:
            all_df[col] = ""

    return all_df


def build_subjects_list(df: pd.DataFrame) -> List[str]:
    """
    Build list of subjects by splitting the 'subjects' column on commas.
    """
    subs = df["subjects"].dropna().astype(str).tolist()
    unique = set()

    for s in subs:
        parts = [p.strip() for p in s.split(",")]
        for p in parts:
            if p:
                unique.add(p)

    if "All Subjects" in unique:
        unique.remove("All Subjects")

    subjects_sorted = sorted(unique)
    return ["All Subjects"] + subjects_sorted


def filter_scholarships(
    df: pd.DataFrame,
    degree: Optional[str],
    subject: Optional[str],
    country: Optional[str],
    funding: Optional[str],
) -> pd.DataFrame:
    """Filter by degree, subject, country, funding based on UI values."""
    mask = pd.Series(True, index=df.index)

    deg_raw = df["degrees_raw"].fillna("").str.lower()
    deg_tags = df["degree_tags"].fillna("").str.lower()

    # Degree filter
    if degree and degree not in ("All", "All Degrees"):
        d_lower = degree.lower()
        if degree == "Bachelor":
            mask_deg = (
                deg_raw.str.contains("bachelor")
                | deg_raw.str.contains("undergraduate")
                | deg_tags.str.contains("bachelor")
            )
        elif degree == "Masters":
            mask_deg = deg_raw.str.contains("master") | deg_tags.str.contains("master")
        elif degree in ("PhD", "Research Degree"):
            mask_deg = (
                deg_raw.str.contains("phd")
                | deg_raw.str.contains("doctor")
                | deg_tags.str.contains("phd")
            )
        else:
            mask_deg = deg_raw.str.contains(d_lower) | deg_tags.str.contains(d_lower)

        mask &= mask_deg

    # Subject filter
    if subject and subject != "All Subjects":
        s_lower = subject.lower()
        subs = df["subjects"].fillna("").str.lower()
        mask_sub = subs.str.contains(s_lower) | (subs == "all subjects")
        mask &= mask_sub

    # Country filter
    if country and country not in ("", "All", "All Countries"):
        countries = df["country"].fillna("").str.lower()

        if country == "UK":
            mask_country = countries.str.contains("united kingdom") | countries.str.contains("uk")
        elif country == "USA":
            mask_country = (
                countries.str.contains("united states")
                | countries.str.contains("usa")
                | countries.str.contains("america")
            )
        else:
            mask_country = countries.str.contains(country.lower())

        mask &= mask_country

    # Funding filter
    if funding and funding not in ("", "All", "All Funding"):
        fund = df["funding"].fillna("").str.lower()
        mask_fund = fund.str.contains(funding.lower())
        mask &= mask_fund

    return df[mask].copy()


def make_feature_matrix(df: pd.DataFrame, gpa: float, ielts: float) -> pd.DataFrame:
    """Feature matrix compatible with the trained RandomForest."""
    feats = pd.DataFrame(
        {
            "student_gpa": float(gpa),
            "student_ielts": float(ielts),
            "sch_min_gpa": df["min_gpa"].astype(float),
            "sch_min_ielts": df["min_ielts"].astype(float),
            "sch_qs_rank": df["qs_rank"].astype(float),
            "sch_min_sat": df["min_sat"].astype(float),
        }
    )
    return feats


def derive_university(row: pd.Series) -> str:
    uc = row.get("university_clean")
    if isinstance(uc, str) and uc.strip():
        return uc
    u = row.get("university")
    return u if isinstance(u, str) and u.strip() else "Unknown"


def derive_degree_level(row: pd.Series) -> str:
    dr = row.get("degrees_raw")
    if isinstance(dr, str) and dr.strip():
        return dr
    dt = row.get("degree_tags")
    if isinstance(dt, str) and dt.strip():
        return dt
    return "N/A"


# ---------- GLOBALS (start empty, fill on startup) ----------

scholarships_df: Optional[pd.DataFrame] = None
subjects_list: List[str] = ["All Subjects"]
model = None


def init_backend():
    """
    Load CSVs and model, but NEVER raise.
    If something fails, we log it and keep backend alive.
    """
    global scholarships_df, subjects_list, model

    # Load data
    try:
        scholarships_df = load_all_scholarships(".")
        subjects_list = build_subjects_list(scholarships_df)
        print(f"[INIT] Loaded {len(scholarships_df)} scholarships.")
        print(f"[INIT] Found {len(subjects_list) - 1} subjects.")
    except Exception as e:
        print("[INIT] Error loading scholarships:", e)
        scholarships_df = None
        subjects_list = ["All Subjects"]

    # Load model
    try:
        if os.path.exists(MODEL_PATH):
            model = joblib.load(MODEL_PATH)
            print(f"[INIT] Model loaded from {MODEL_PATH}")
        else:
            print(f"[INIT] Model file '{MODEL_PATH}' not found. Run train_model.py.")
            model = None
    except Exception as e:
        print("[INIT] Error loading model:", e)
        model = None


# ---------- FASTAPI APP ----------

app = FastAPI(title="EduMatch AI – Scholarship Recommendation API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # fine for local dev
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_backend()


@app.get("/")
def root():
    ready = scholarships_df is not None and model is not None
    return {"status": "ok", "backend_ready": ready}


@app.get("/options")
def get_options():
    """
    Return subject list for the İxtisas dropdown.
    Even if CSV loading failed, this will still return at least ["All Subjects"].
    """
    return {"subjects": subjects_list}


@app.get("/predict")
def predict(
    gpa: float = Query(..., ge=0.0),
    ielts: float = Query(..., ge=0.0),
    degree: str = Query(...),
    subject: str = Query(...),
    country: Optional[str] = Query(None),
    funding: Optional[str] = Query(None),
    top_k: int = Query(10, ge=1, le=50),
):
    """
    Main endpoint used by the frontend.
    Returns top_k scholarships sorted by acceptance probability.
    """

    if scholarships_df is None or model is None:
        # backend not correctly initialised
        return {"total_matches": 0, "recommendations": [], "error": "backend_not_ready"}

    df = filter_scholarships(scholarships_df, degree, subject, country, funding)

    if df.empty:
        return {"total_matches": 0, "recommendations": []}

    feats = make_feature_matrix(df, gpa, ielts)
    probs = model.predict_proba(feats)[:, 1]

    df = df.copy()
    df["probability"] = probs

    df_sorted = df.sort_values("probability", ascending=False).head(top_k)

    recs = []
    for _, row in df_sorted.iterrows():
        min_gpa = float(row["min_gpa"]) if not math.isnan(row["min_gpa"]) else None
        min_ielts = float(row["min_ielts"]) if not math.isnan(row["min_ielts"]) else None

        recs.append(
            {
                "title": row["title"],
                "university": derive_university(row),
                "funding": row["funding"],
                "degree_level": derive_degree_level(row),
                "country": row["country"],
                "url": row["url"],
                "gpa_required": min_gpa,
                "ielts_required": min_ielts,
                # both keys so script.js can use either
                "acceptance_probability": float(row["probability"]),
                "match_probability": float(row["probability"]),
            }
        )

    return {
        "total_matches": len(recs),
        "recommendations": recs,
    }


@app.get("/search")
def search(
    query: str = Query(..., min_length=1),
    limit: int = Query(30, ge=1, le=100),
):
    """Simple search endpoint for the bottom text search box."""
    if scholarships_df is None:
        return []

    q = query.lower()

    titles = scholarships_df["title"].fillna("").str.lower()
    unis = scholarships_df["university"].fillna("").str.lower()
    unis_clean = scholarships_df["university_clean"].fillna("").str.lower()
    countries = scholarships_df["country"].fillna("").str.lower()

    mask = (
        titles.str.contains(q)
        | unis.str.contains(q)
        | unis_clean.str.contains(q)
        | countries.str.contains(q)
    )

    df = scholarships_df[mask].head(limit)

    results = []
    for _, row in df.iterrows():
        min_gpa = float(row["min_gpa"]) if not math.isnan(row["min_gpa"]) else None
        min_ielts = float(row["min_ielts"]) if not math.isnan(row["min_ielts"]) else None

        results.append(
            {
                "title": row["title"],
                "university": derive_university(row),
                "funding": row["funding"],
                "degree_level": derive_degree_level(row),
                "country": row["country"],
                "url": row["url"],
                "GPA": min_gpa,
                "IELTS": min_ielts,
            }
        )

    return results
