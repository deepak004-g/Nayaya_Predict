# ⚖️ NyayaPredict
### AI-Powered Legal Case Duration Prediction Platform

NyayaPredict is an AI/ML-powered legal analytics platform designed to estimate the likely duration of court cases using case-related information, procedural factors, and court workload indicators.

The platform aims to make legal case timeline estimation more accessible through machine learning, providing estimated disposal timelines and probability-based insights to help users better understand potential case durations.

> **Disclaimer:** NyayaPredict is an educational and analytical tool. It does not provide legal advice, guarantee case disposal dates, predict case outcomes, or replace professional legal consultation.

---

## ✨ Features

- **AI-Based Prediction:** Estimates potential case disposal timelines using a trained machine learning model.
- **Disposal Probability:** Provides probability estimates for case disposal within 180, 365, and 730 days.
- **Case Assessment:** Considers case type, current stage, complexity, and procedural information.
- **Court Workload Analysis:** Incorporates court-related workload and disposal-rate indicators.
- **Interactive Dashboard:** Guided case assessment with dynamic inputs and visual reports.
- **Prediction Insights:** Presents estimated timelines and factors relevant to the assessment.
- **Responsive Interface:** Clean, professional legal-tech design.

## 🛠️ Tech Stack

| Component | Technologies |
|---|---|
| Programming Language | Python |
| Machine Learning | Scikit-learn |
| Data Processing | Pandas, NumPy |
| Backend | Flask |
| Frontend | HTML, CSS, JavaScript |
| Model Storage | Joblib |

## 📂 Project Structure

```text
NyayaPredict/
│
├── data/
│   └── dataset.csv
│
├── models/
│   └── model.joblib
│
├── reports/
│   └── metrics.json
│
├── src/
│   ├── config.py
│   ├── features.py
│   ├── model.py
│   ├── train.py
│   └── predict.py
│
├── app/
│   ├── server.py
│   ├── templates/
│   │   └── index.html
│   └── static/
│       ├── style.css
│       └── app.js
│
├── requirements.txt
└── README.md
```

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR-USERNAME/NyayaPredict.git
cd NyayaPredict
```

### 2. Create a Virtual Environment

**Windows:**

```powershell
py -m venv .venv
.\.venv\Scripts\Activate
```

**Linux / macOS:**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Install Dependencies

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Train the Machine Learning Model

```bash
python -m src.train
```

The training process generates the trained model and evaluation metrics.

### 5. Run the Application

```bash
python -m app.server
```

Open the local URL displayed in your terminal in a web browser.

## 📊 Model Evaluation

The trained model was evaluated on a separate test dataset.

| Evaluation Metric | Test Result |
|---|---:|
| Test Cases | 16,796 |
| AUC – 180 Days | 0.876 |
| AUC – 365 Days | 0.863 |
| AUC – 730 Days | 0.849 |
| Brier Score – 180 Days | 0.095 |
| Brier Score – 365 Days | 0.137 |
| Brier Score – 730 Days | 0.157 |
| Median Absolute Error | 182.2 Days |

**Understanding the Metrics:**
- **AUC:** Measures how well the model distinguishes cases with different disposal outcomes.
- **Brier Score:** Measures the accuracy of probability estimates. Lower values indicate better probabilistic predictions.
- **Median Absolute Error:** Represents the median difference between predicted and actual disposal duration for disposed cases evaluated.

These results represent model evaluation on the available dataset and do not guarantee performance on future real-world cases.

## 🔍 How It Works

1. User enters relevant case information.
2. The application processes the submitted information.
3. The trained ML model analyzes the input features.
4. The system estimates case duration and disposal probabilities.
5. Results are presented through an interactive dashboard.

## 🚀 Future Enhancements

- Integration with verified real-world court datasets.
- More detailed court-wise analytics.
- Improved model calibration and explainability.
- Advanced case-stage analysis.
- Interactive what-if scenario comparison.
- Deployment with a secure and scalable backend.

## 🤝 Contributing

Contributions, suggestions, and improvements are welcome.

1. Fork the repository.
2. Create a new feature branch.
3. Commit your changes.
4. Submit a pull request.

## 📜 License

This project is developed for educational and research purposes. Add a suitable open-source license before permitting reuse or redistribution.

---

**Built with ⚖️ and AI/ML**

*NyayaPredict – Making legal timelines easier to understand.*
