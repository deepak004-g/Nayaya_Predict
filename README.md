# NyayaPredict: time-to-judgment estimator

Given a pending case, estimates the likely disposal date, an 80% range, and the
chance of disposal within 6 months, 1, 2 and 3 years.

**Trained on synthetic data. Use as a demo or academic project, not for real cases.**

## File structure

    nyayapredict/
    ├── data/                  put nyayapredict_synthetic_v2.csv here
    ├── models/                model.joblib (created by training)
    ├── reports/               metrics.json (created by training)
    ├── src/
    │   ├── config.py          paths, input columns, time windows
    │   ├── features.py        data preparation
    │   ├── model.py           survival model
    │   ├── train.py           train + evaluate + save
    │   └── predict.py         predict one case
    ├── app/
    │   ├── server.py          Flask web server
    │   ├── templates/index.html
    │   └── static/            style.css, app.js
    └── requirements.txt

## Run it (Python 3.10 or newer)

Open a terminal inside the `nyayapredict` folder.

1. Create a virtual environment

       python -m venv .venv
       .venv\Scripts\activate          # Windows
       source .venv/bin/activate       # macOS / Linux

2. Install libraries

       pip install -r requirements.txt

3. Copy your CSV into `data/` and name it `nyayapredict_synthetic_v2.csv`

4. Train (about a minute)

       python -m src.train

5. Optional: test from the command line

       python -m src.predict

6. Start the web app, then open http://127.0.0.1:5000

       python -m app.server

Stop it with Ctrl+C.

## How it works

About 42% of cases are still pending, so their end date is unknown. Dropping them
would make the model too optimistic. Instead it uses discrete-time survival
analysis: for each future time window a gradient-boosted classifier predicts the
chance that a still-open case is disposed, and pending cases count for the time
they were observed. Columns that reveal the answer (`case_status`,
`disposal_date`, `event`, `duration_days`, `remaining_observed_days`) are not inputs.

## Reading the metrics (reports/metrics.json)

- **auc**: how well it ranks cases (0.5 = guessing, 1.0 = perfect)
- **brier**: error of the probabilities (lower is better); compare with the
  `brier_baseline_case_type` figure, which uses only the case type
- **mean_predicted vs actual_rate**: close values mean honest probabilities
- **median_abs_error_days_disposed_only**: typical date error, measured only on
  disposed cases, so treat it as a rough figure

## Common problems

- `No module named src`: run the commands from the `nyayapredict` folder.
- `Dataset not found`: check the CSV name and location.
- Port 5000 busy (common on macOS): change the port at the bottom of `app/server.py`.
- Error loading the model after upgrading scikit-learn: train again.
