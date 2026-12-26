"""Web UI.  Run from the project folder:  python -m app.server"""
from datetime import date

from flask import Flask, jsonify, render_template, request

from src import config
from src.predict import load_bundle, predict

app = Flask(__name__)
app.json.sort_keys = False   # keep "6 months, 1 year, ..." in order


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/options")
def options():
    return jsonify(load_bundle()["ui"])


@app.post("/api/predict")
def api_predict():
    body = request.get_json(silent=True) or {}
    ui = load_bundle()["ui"]
    info = ui["case_types"].get(body.get("case_type"))
    if not info or body.get("current_stage") not in info["stages"]:
        return jsonify(error="Choose a valid case type and stage."), 400
    case = {k: body.get(k) for k in config.CATEGORICAL}
    try:
        for k in config.NUMERIC:
            if k == "stage_number":
                continue
            value = body.get(k)
            case[k] = None if value in (None, "") else float(value)
            if case[k] is None and k != "days_since_last_hearing":
                raise ValueError(f"{k.replace('_', ' ')} is required")
            if case[k] is not None and case[k] < 0:
                raise ValueError(f"{k.replace('_', ' ')} cannot be negative")
        if case["adjournments_to_date"] > case["hearings_to_date"]:
            raise ValueError("Adjournments cannot exceed hearings")
        if case["days_in_current_stage"] > case["case_age_days"]:
            raise ValueError("Days in current stage cannot exceed case age")
        as_of = date.fromisoformat(body["as_of"]) if body.get("as_of") else None
    except (TypeError, ValueError) as err:
        return jsonify(error=str(err)), 400
    case["case_category"] = info["case_category"]
    case["court_level"] = info["court_level"]
    case["stage_number"] = info["stages"][case["current_stage"]]
    return jsonify(predict(case, as_of))


if __name__ == "__main__":
    load_bundle()   # fail early if the model has not been trained
    app.run(host="127.0.0.1", port=5000, debug=False)
