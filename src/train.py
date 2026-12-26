"""Train, evaluate on the held-out test split, and save the model.

Run from the project folder:  python -m src.train
"""
import json
import time

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import brier_score_loss, roc_auc_score

from . import config, features
from .model import SurvivalModel, prob_within, quantile_days


def evaluate(model, X, df, baseline_train):
    surv = model.survival(X)
    t = df[config.TIME_COL].to_numpy()
    e = df[config.EVENT_COL].to_numpy()
    report = {"cases": int(len(df))}
    for days in (180, 365, 730):
        known = (e == 1) | (t >= days)          # outcome at this horizon is known
        if known.mean() < 0.99:                 # too little follow-up: would be biased
            continue
        truth = ((e == 1) & (t <= days))[known].astype(int)
        pred = prob_within(surv, days)[known]
        # Baseline: the training-set rate for the same case type.
        b = baseline_train[baseline_train[config.TIME_COL].ge(days)
                           | baseline_train[config.EVENT_COL].eq(1)]
        hit = b[config.EVENT_COL].eq(1) & b[config.TIME_COL].le(days)
        rate = hit.groupby(b["case_type"]).mean()
        base = df["case_type"].map(rate).to_numpy()[known]
        report[f"within_{days}_days"] = {
            "cases_evaluated": int(known.sum()),
            "auc": round(float(roc_auc_score(truth, pred)), 3),
            "brier": round(float(brier_score_loss(truth, pred)), 3),
            "brier_baseline_case_type": round(float(brier_score_loss(truth, base)), 3),
            "mean_predicted": round(float(pred.mean()), 3),
            "actual_rate": round(float(truth.mean()), 3),
        }
    med = quantile_days(surv, 0.5)
    ok = (e == 1) & np.isfinite(med)
    report["median_abs_error_days_disposed_only"] = round(float(np.median(np.abs(med[ok] - t[ok]))), 1)
    return report


def main():
    if not config.DATA_PATH.exists():
        raise SystemExit(f"Dataset not found. Copy your CSV to: {config.DATA_PATH}")
    start = time.time()
    df = pd.read_csv(config.DATA_PATH)
    train = df[df["split"] == "train"].reset_index(drop=True)
    valid = df[df["split"] == "validation"].reset_index(drop=True)
    test = df[df["split"] == "test"].reset_index(drop=True)
    print(f"train={len(train)} validation={len(valid)} test={len(test)}")

    categories = features.fit_categories(train.reindex(columns=df.columns))
    # Keep categories seen anywhere for the UI drop-downs (e.g. rare districts).
    categories = {c: sorted(set(v) | set(df[c].fillna("None").astype(str)))
                  for c, v in categories.items()}
    model = SurvivalModel().fit(features.transform(train, categories),
                                train[config.TIME_COL], train[config.EVENT_COL])

    metrics = {name: evaluate(model, features.transform(part, categories), part, train)
               for name, part in (("validation", valid), ("test", test))}

    # Defaults used to pre-fill the web form.
    ui = {
        "districts": {s: sorted(g["district"].unique()) for s, g in df.groupby("state")},
        "court_stats": df.groupby("district")[["court_pending_load", "monthly_court_disposal_rate"]]
                         .median().round(2).to_dict("index"),
        "case_types": {
            name: {
                "case_category": g["case_category"].mode()[0],
                "court_level": g["court_level"].mode()[0],
                "stages": (g.groupby("current_stage")["stage_number"].first()
                           .sort_values().astype(int).to_dict()),
                "typical": g[config.NUMERIC].median().round(0).astype(int).to_dict(),
            }
            for name, g in train.groupby("case_type")
        },
        "reasons": categories["last_adjournment_reason"],
        "complexity": ["Low", "Medium", "High"],
    }

    config.MODEL_PATH.parent.mkdir(exist_ok=True)
    config.METRICS_PATH.parent.mkdir(exist_ok=True)
    joblib.dump({"model": model, "categories": categories, "ui": ui}, config.MODEL_PATH)
    config.METRICS_PATH.write_text(json.dumps(metrics, indent=2))
    print(json.dumps(metrics, indent=2))
    print(f"Saved model to {config.MODEL_PATH} ({time.time() - start:.0f}s)")


if __name__ == "__main__":
    main()
