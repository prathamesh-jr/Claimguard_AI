# ClaimGuard AI — Indian Motor Insurance Fraud Detection

Full-stack **Indian Motor Insurance** fraud detection monorepo powered by a **Hybrid Autoencoder-LSTM** neural network with **SHAP** explainability, a **Node.js + Express + MongoDB** backend, and a **React + Vite + Tailwind + Recharts** dashboard.

Tailored for Indian motor specs: **INR (`₹`)** currency with Lakhs/Crores formatting, vehicle segments (`Private Car`, `Two-Wheeler`, `Commercial Vehicle`, `EV / Electric`), Indian RTO states & registration numbers (`MH-02-EQ-4821`), policy types (`Comprehensive`, `Zero-Dep`, `Third-Party`), IDV, and FIR / GD / surveyor workflows.

## Architecture

| Service | Path | Stack | Default URL |
| --- | --- | --- | --- |
| ML Microservice | `/ml-service` | Python 3.12, TensorFlow/Keras, scikit-learn, SHAP, Flask | `http://127.0.0.1:5001` |
| Backend API | `/server` | Node.js, Express, MongoDB (Mongoose), JWT, bcryptjs | `http://127.0.0.1:5000` |
| Frontend UI | `/client` | React 18, Vite, Tailwind CSS, Recharts, Lucide | `http://127.0.0.1:5173` |

## Quick Start (Windows PowerShell)

### 1. Train & Start the ML Microservice (`/ml-service`)
```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe generate_dataset.py   # Or place your own insurance_claims.csv here
.\.venv\Scripts\python.exe train.py
.\.venv\Scripts\python.exe app.py
```

### 2. Configure & Start the Backend (`/server`)
```powershell
cd server
copy .env.example .env
# Edit .env with your MONGODB_URI and JWT_SECRET
npm.cmd install
npm.cmd run seed    # Optional: creates demo user + sample claims
npm.cmd run dev
```

### 3. Start the Frontend (`/client`)
```powershell
cd client
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:5173` in your browser.

> **Demo Login (after running `npm.cmd run seed`):** `analyst@claimguard.ai` / `ClaimGuard@2026`
