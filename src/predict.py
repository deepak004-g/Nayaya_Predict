"""Predict for one case.

Command line:  python -m src.predict            (uses a sample case)
               python -m src.predict case.json
"""
import json
import sys
from datetime import date, timedelta
from functools import lru_cache

import joblib
import numpy as np
import pandas as pd

from . import config, features
from .model import EDGES, prob_within, quantile_days

SAMPLE = {
    "case_type": "Civil Suit", "case_category": "Civil",
    "court_level": "District/Subordinate", "state": "Tamil Nadu",
    "district": "Tiruchirappalli", "case_complexity": "Medium",
    "current_stage": "Evidence", "stage_number": 4,
    "last_adjournment_reason": "Witness not present", "case_age_days": 558,
    "number_of_parties": 3, "number_of_lawyers": 3, "number_of_witnesses": 7,
    "hearings_to_date": 10, "adjournments_to_date": 4,
    "days_in_current_stage": 127, "days_since_last_hearing": 13,
    "pending_applications": 1, "court_pending_load": 27006,
    "monthly_court_disposal_rate": 2.78,
}


@lru_cache(maxsize=1)
def load_bundle():
    if not config.MODEL_PATH.exists():
        raise SystemExit("No trained model. Run:  python -m src.train")
    return joblib.load(config.MODEL_PATH)


def predict(case: dict, as_of: date | None = None) -> dict:
    bundle = load_bundle()
    as_of = as_of or date.today()
    X = features.transform(pd.DataFrame([case]), bundle["categories"])
    surv = bundle["model"].survival(X)

    def point(q):
        d = quantile_days(surv, q)[0]
        if not np.isfinite(d):
            return {"days": None, "date": None}
        d = int(round(d))
        return {"days": d, "date": (as_of + timedelta(days=d)).isoformat()}

    return {
        "as_of": as_of.isoformat(),
        "likely": point(0.5),
        "early": point(0.1),
        "late": point(0.9),
        "max_horizon_days": int(EDGES[-1]),
        "probability": {k: round(float(prob_within(surv, d)[0]), 3)
                        for k, d in (("6 months", 180), ("1 year", 365),
                                     ("2 years", 730), ("3 years", 1095))},
        "curve": [{"days": int(d), "disposed": round(float(1 - s), 3)}
                  for d, s in zip(EDGES, surv[0])],
    }


if __name__ == "__main__":
    case = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else SAMPLE
    result = predict(case)
    result.pop("curve")
    print(json.dumps(result, indent=2))
