# train_model.py
# -------------------------------------------------
# Train a RandomForest "acceptance probability" model
# using your 8 *_scholarships_fixed_from_title_with_rank_and_requirements_20each.csv
# -------------------------------------------------

import os
import glob
import math

import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, roc_auc_score

DATA_GLOB = "*_scholarships_fixed_from_title_with_rank_and_requirements_20each.csv"
MODEL_PATH = "scholarship_model.pkl"


def load_all_scholarships(data_dir: str = ".") -> pd.DataFrame:
    """Load and merge all your scholarship CSVs."""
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

    # Numeric columns – guarantee no NaNs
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

    return all_df


def build_training_data(
    sch_df: pd.DataFrame,
    n_students_per_sch: int = 40,
    random_state: int = 42,
) -> pd.DataFrame:
    """
    We don't have real "accepted/rejected" labels, so we build
    synthetic training data.

    For each scholarship, generate random students with:
      GPA in [2.0, 4.0]
      IELTS in [5.0, 9.0]

    Label rule:
      label = 1 if student_gpa >= min_gpa AND student_ielts >= min_ielts
              else 0
    """
    rng = np.random.default_rng(random_state)
    rows = []

    for _, row in sch_df.iterrows():
        eff_min_gpa = float(row["min_gpa"]) if not math.isnan(row["min_gpa"]) else 2.5
        eff_min_ielts = (
            float(row["min_ielts"]) if not math.isnan(row["min_ielts"]) else 5.5
        )
        qs_rank = float(row["qs_rank"]) if not math.isnan(row["qs_rank"]) else 1201.0
        min_sat = float(row["min_sat"]) if not math.isnan(row["min_sat"]) else 1080.0

        for _ in range(n_students_per_sch):
            gpa = float(rng.uniform(2.0, 4.0))
            ielts = float(rng.uniform(5.0, 9.0))

            label = int(gpa >= eff_min_gpa and ielts >= eff_min_ielts)

            rows.append(
                {
                    "student_gpa": gpa,
                    "student_ielts": ielts,
                    "sch_min_gpa": eff_min_gpa,
                    "sch_min_ielts": eff_min_ielts,
                    "sch_qs_rank": qs_rank,
                    "sch_min_sat": min_sat,
                    "label": label,
                }
            )

    return pd.DataFrame(rows)


def main():
    print("Loading scholarship CSVs...")
    sch_df = load_all_scholarships(".")
    print(f"Total scholarships: {len(sch_df)}")

    print("Building synthetic training data...")
    train_df = build_training_data(sch_df, n_students_per_sch=40)

    X = train_df[
        [
            "student_gpa",
            "student_ielts",
            "sch_min_gpa",
            "sch_min_ielts",
            "sch_qs_rank",
            "sch_min_sat",
        ]
    ]
    y = train_df["label"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    print("Training RandomForestClassifier...")
    model = RandomForestClassifier(
        n_estimators=300,
        min_samples_split=4,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    y_proba = model.predict_proba(X_test)[:, 1]

    print("\n=== Evaluation on test set ===")
    print(classification_report(y_test, y_pred))
    try:
        auc = roc_auc_score(y_test, y_proba)
        print(f"ROC-AUC: {auc:.4f}")
    except ValueError:
        pass

    print(f"\nSaving model to: {MODEL_PATH}")
    joblib.dump(model, MODEL_PATH)
    print("Done.")


if __name__ == "__main__":
    main()
