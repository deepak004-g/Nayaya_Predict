"""Turns raw case records into model inputs. Used by both training and prediction."""
import numpy as np
import pandas as pd

from .config import CATEGORICAL, NUMERIC


def add_engineered(df: pd.DataFrame) -> pd.DataFrame:
    out = df[CATEGORICAL + NUMERIC].copy()
    hearings = out["hearings_to_date"].clip(lower=1)
    out["adjournment_ratio"] = out["adjournments_to_date"] / hearings
    out["days_per_hearing"] = out["case_age_days"] / hearings
    out["load_per_disposal"] = (
        out["court_pending_load"] / out["monthly_court_disposal_rate"].clip(lower=0.01)
    )
    return out


def fit_categories(df: pd.DataFrame) -> dict:
    return {c: sorted(df[c].fillna("None").astype(str).unique()) for c in CATEGORICAL}


def transform(df: pd.DataFrame, categories: dict) -> pd.DataFrame:
    out = add_engineered(df)
    for c in CATEGORICAL:
        # Unknown values become missing, which the model handles.
        out[c] = pd.Categorical(out[c].fillna("None").astype(str), categories=categories[c])
    for c in out.columns.difference(CATEGORICAL):
        out[c] = pd.to_numeric(out[c], errors="coerce").astype(np.float32)
    return out
