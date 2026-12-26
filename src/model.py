"""Discrete-time survival model.

For every future time window it learns: "if the case is still open at the start
of this window, how likely is it to be disposed inside it?"  Pending cases count
for the windows they were observed in, so they do not bias the estimate.
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier

from .config import BIN_EDGES

EDGES = np.array(BIN_EDGES, dtype=float)
N_BINS = len(EDGES) - 1


def expand(X: pd.DataFrame, time, event):
    """One row per (case, time window the case was observed in)."""
    time, event = np.asarray(time, float), np.asarray(event, int)
    rows, bins, y = [], [], []
    for k in range(N_BINS):
        lo, hi = EDGES[k], EDGES[k + 1]
        died_here = (event == 1) & (time <= hi) & ((time > lo) | (k == 0))
        survived = time > hi
        # A pending case counts if we followed it through at least half the window.
        half = (event == 0) & (time >= (lo + hi) / 2) & (time <= hi)
        idx = np.flatnonzero(died_here | survived | half)
        rows.append(idx)
        bins.append(np.full(idx.size, k))
        y.append(died_here[idx].astype(int))
    rows, bins = np.concatenate(rows), np.concatenate(bins)
    long = X.iloc[rows].reset_index(drop=True)
    long["time_bin"] = bins.astype(np.float32)
    return long, np.concatenate(y)


class SurvivalModel:
    def __init__(self, **params):
        defaults = dict(learning_rate=0.05, max_iter=350, max_leaf_nodes=31,
                        min_samples_leaf=200, l2_regularization=1.0,
                        categorical_features="from_dtype", early_stopping=False,
                        random_state=42)
        defaults.update(params)
        self.clf = HistGradientBoostingClassifier(**defaults)

    def fit(self, X, time, event):
        long, y = expand(X, time, event)
        self.clf.fit(long, y)
        return self

    def survival(self, X: pd.DataFrame) -> np.ndarray:
        """P(still pending) at each edge. Shape: (cases, windows + 1)."""
        long = X.iloc[np.repeat(np.arange(len(X)), N_BINS)].reset_index(drop=True)
        long["time_bin"] = np.tile(np.arange(N_BINS), len(X)).astype(np.float32)
        hazard = self.clf.predict_proba(long)[:, 1].reshape(len(X), N_BINS)
        surv = np.cumprod(1 - hazard, axis=1)
        return np.column_stack([np.ones(len(X)), surv])


def quantile_days(surv: np.ndarray, q: float) -> np.ndarray:
    """Days by which a fraction q of similar cases are disposed.
    Returns inf when that point lies beyond the last window."""
    target = 1 - q
    out = np.full(len(surv), np.inf)
    for i, s in enumerate(surv):
        if s[-1] <= target:
            out[i] = np.interp(target, s[::-1], EDGES[::-1])
    return out


def prob_within(surv: np.ndarray, days: float) -> np.ndarray:
    return np.array([1 - np.interp(days, EDGES, s) for s in surv])
