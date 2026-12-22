# UPI PayGuard - AI-Based UPI Fraud Detection & Prevention System

An enterprise-grade real-time UPI Fraud Detection & Prevention System powered by Extra Trees Machine Learning, biometric face attestation, SMS OTP multi-factor step-up verification, graph analytics, and behavioral risk scoring.

---

## Project layout

- `frontend/` contains React source, public assets, HTML and Vite configuration.
- `backend/server.ts` starts Express and serves the frontend. Backend services, database adapters and Python ML code live under `backend/`.
- `models/` holds saved models and evaluation results. The live predictor and graph service use `models/behavior/`, and face recognition uses `models/face/`.
- `database/` contains the primary SQLite ledger (`fraud_detection.db`), its authentication mirror (`mirror.db`), the inspection copy (`browser.db`), the legacy UPI database and SQL schema. Keep local databases private.
- `dataset/` holds raw and processed training data.

Run npm commands from the repository root. Both the frontend and API use port 3000.

## 🚀 How to Run in Local VS Code (Quick Start)

### 1. Prerequisites
- **Node.js** (v18 or higher) - [Download Node.js](https://nodejs.org/)
- **Python** (v3.9 or higher) - [Download Python](https://python.org/)

---

### 2. Extract & Open in VS Code
1. Extract the downloaded `upi_payguard_project.zip` file.
2. Open VS Code and open the extracted project root folder (where `package.json` is visible in the root).

---

### 3. Install Dependencies

Open the integrated terminal in VS Code (`Ctrl + ~` or `Terminal -> New Terminal`):

#### A. Install Node.js Packages:
```bash
npm install
```

#### B. (Optional) Install Python ML Requirements:
```bash
pip install -r requirements.txt
```

---

### 4. Start the Application

In the VS Code terminal, run:

```bash
npm run dev
```

Open your browser and navigate to:
👉 **`http://localhost:3000`**

The complete app with user authentication, live payments, biometric face verification, and fraud scoring will load immediately.

---

## 🛠️ Available Scripts

- `npm run dev`: Starts the local Express + Vite dev server at `http://localhost:3000`.
- `npm run build`: Compiles production assets into `dist/`.
- `npm start`: Runs the production server from `dist/`.
