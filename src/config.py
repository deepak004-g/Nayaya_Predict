"""Paths and column settings. Change things here, not in the other files."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "nyayapredict_synthetic_v2.csv"
MODEL_PATH = ROOT / "models" / "model.joblib"
METRICS_PATH = ROOT / "reports" / "metrics.json"

CATEGORICAL = [
    "case_type", "case_category", "court_level", "state", "district",
    "case_complexity", "current_stage", "last_adjournment_reason",
]
NUMERIC = [
    "case_age_days", "number_of_parties", "number_of_lawyers",
    "number_of_witnesses", "hearings_to_date", "adjournments_to_date",
    "stage_number", "days_in_current_stage", "days_since_last_hearing",
    "pending_applications", "court_pending_load", "monthly_court_disposal_rate",
]
# Columns that reveal the answer (never used as inputs):
# case_status, disposal_date, event, duration_days, remaining_observed_days

TIME_COL = "remaining_observed_days"   # days from snapshot to disposal / last follow-up
EVENT_COL = "event"                    # 1 = disposed, 0 = still pending

# Edges (in days) of the future time windows the model predicts.
BIN_EDGES = [0, 30, 60, 90, 120, 180, 240, 300, 365, 450, 540, 630, 730,
             910, 1095, 1460, 1825, 2190]
