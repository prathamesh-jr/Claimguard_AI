# AGENTS.md — ClaimGuard AI Monorepo Guide

This repository (`claimguard-ai`) is a full-stack insurance fraud detection platform combining a deep learning anomaly detection microservice, a Node.js/Express + MongoDB API, and a React + Vite frontend.

## Monorepo Layout

```
/ml-service   Python 3.12 · TensorFlow/Keras · scikit-learn · SHAP · Flask (port 5001)
/server       Node.js · Express · MongoDB (Mongoose) · JWT · bcrypt (port 5000)
/client       React · Vite · Tailwind CSS · Recharts · Lucide Icons (port 5173)
```

---

## 1. `/ml-service` (Python ML Pipeline & Microservice)

### Stack
- Python 3.12 (virtual environment in `ml-service/.venv`)
- TensorFlow / Keras (Hybrid Autoencoder-LSTM anomaly detector)
- scikit-learn (`MinMaxScaler`, `TfidfVectorizer`)
- pandas, numpy, joblib
- SHAP (with deterministic per-feature reconstruction-error fallback if kernel/deep explainer times out)
- Flask + Flask-CORS

### Key Files
- `generate_dataset.py` — Generates a realistic synthetic `insurance_claims.csv` (1,500 claims with realistic fraud patterns and narrative descriptions) if no real CSV is provided.
- `insurance_claims.csv` — Dataset consumed by `train.py`. Users may replace this with a Kaggle insurance claims CSV as long as compatible columns exist (the cleaner maps missing optional columns gracefully).
- `train.py` — Cleans data, fits and saves `scaler.pkl` and `tfidf.pkl`, saves feature metadata `model_meta.json`, trains the Hybrid Autoencoder-LSTM model, computes the dynamic reconstruction-error threshold (95th percentile on normal training claims, `mean + k * std` calibrated), and exports `claimguard_model.keras`.
- `app.py` — Lightweight Flask server listening on `http://127.0.0.1:5001` with **only two endpoints**:
  - `POST /predict` — Accepts a single claim JSON, returns `{ anomalyScore, status, shapReasons, reconstructionError, threshold }`.
  - `POST /predict-batch` — Accepts a CSV file upload (`multipart/form-data`, field `file`) or JSON array `{ claims: [...] }`, returns per-claim predictions and batch summary.
- `requirements.txt` — Pinned Python dependencies.

### Rules
- Always preprocess inference inputs using the **saved** `scaler.pkl`, `tfidf.pkl`, and `model_meta.json` — never re-fit at inference time.
- Status mapping from `anomalyScore` (0–100):
  - `>= 70`: `Suspicious`
  - `>= 40`: `Review`
  - `< 40`: `Approved`
- Dynamic threshold from `model_meta.json` anchors score calibration so claims near the threshold score around `55–70`.
- Keep `app.py` strictly focused on `POST /predict` and `POST /predict-batch`. Do not add database logic or auth here.

### Commands (Windows PowerShell)
```powershell
cd ml-service
.\.venv\Scripts\python.exe generate_dataset.py
.\.venv\Scripts\python.exe train.py
.\.venv\Scripts\python.exe app.py
```

---

## 2. `/server` (Node.js + Express + MongoDB Backend)

### Stack
- Node.js (ESM modules, `"type": "module"`)
- Express 4/5, CORS, dotenv, morgan
- Mongoose (MongoDB)
- Authentication: `bcryptjs` + `jsonwebtoken` (JWT Bearer token)
- File upload parsing: `multer` + `form-data` / native `FormData` & `fetch`
- CSV export formatting for claims table

### Key Structure
- `src/config/db.js` — MongoDB connection helper using `MONGODB_URI`.
- `src/models/User.js` — User schema (name, email, passwordHash, role, organization).
- `src/models/Claim.js` — Claim schema storing input features, claim description, `anomalyScore`, `status`, `reconstructionError`, `threshold`, `shapReasons[]`, `createdBy`, `source` (`single` | `batch`).
- `src/middleware/auth.js` — JWT verification middleware protecting claims & dashboard routes.
- `src/services/mlClient.js` — Calls local Python microservice (`ML_SERVICE_URL`, default `http://127.0.0.1:5001`) at `/predict` and `/predict-batch`.
- `src/routes/authRoutes.js` — `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`.
- `src/routes/claimRoutes.js` — Claims CRUD (`GET /api/claims`, `GET /api/claims/export`, `GET /api/claims/:id`, `POST /api/claims`, `POST /api/claims/batch`, `PATCH /api/claims/:id`, `DELETE /api/claims/:id`).
- `src/routes/dashboardRoutes.js` — `GET /api/dashboard/stats` using MongoDB aggregation pipelines (KPIs, risk distribution for donut chart, monthly/category claim trends for bar chart, top fraud drivers, recent flagged claims).
- `src/seed.js` — Optional seed script to populate sample claims and a demo analyst account.
- `src/server.js` — Express app entry point (default port `5000`).

### Rules
- Never return `passwordHash` in API responses.
- When creating a claim (`POST /api/claims`), always call `POST http://127.0.0.1:5001/predict` first and persist the returned `anomalyScore`, `status`, and `shapReasons` into MongoDB.
- Use MongoDB aggregation pipelines (`$group`, `$facet`, `$sort`) in dashboard analytics endpoints.
- Validate required fields and return consistent JSON errors (`{ error: "message" }`).
- Read secrets and URLs from `.env` (provide `.env.example`, never commit `.env`).

### Commands (Windows PowerShell)
```powershell
cd server
npm.cmd install
npm.cmd run dev
```

---

## 3. `/client` (React + Vite Frontend)

### Stack
- React 18 + Vite
- Tailwind CSS (configured via `@tailwindcss/vite` or PostCSS)
- React Router v6
- Recharts (BarChart, PieChart/Donut)
- Lucide React icons
- Axios (with JWT interceptor)

### The 5 Screens
1. **Landing Page** (`/`) — Marketing hero, live risk architecture overview, metrics strip, feature highlights, CTA to login / create account.
2. **Login & Create Account** (`/auth`) — Tabbed sign-in and registration views with validation, inline errors, and demo credentials hint.
3. **Dashboard Overview** (`/dashboard`) — KPI cards (total claims, flagged high risk, avg anomaly score, exposure saved), Recharts Bar Chart (monthly/category risk volume), Recharts Donut Chart (status distribution), top risk drivers, and recent flagged claims list.
4. **Claims Management Table** (`/claims`) — Searchable, filterable, sortable table with color-coded anomaly score bars, status badges, pagination, CSV export, delete/status update actions, and click-to-inspect SHAP modal.
5. **New Claim / Batch Upload & SHAP Insights Modal** — Unified modal accessible from Dashboard and Claims pages featuring:
   - Single Claim Submission tab (structured claim fields + narrative description → calls backend → ML service → saves to MongoDB → opens SHAP results)
   - Batch CSV Upload tab (drag-and-drop CSV upload → scores every row via `/predict-batch` → saves to MongoDB)
   - SHAP Insights view (anomaly score gauge/bar, threshold comparison, status badge, and per-feature SHAP contribution bars with plain-English explanations)

### Rules
- Keep styling crisp, high-contrast Neumorphism (Soft UI) with fluid modular type scale and accessible contrast ratios.
- Use **"Suspicious"** (never "High Risk") and **"Case Status"** (never "Disposition") across UI, API, and CSV exports.
- Color coding for risk across badges, score bars, and charts:
  - Approved (`< 40`): Emerald (`#059669`)
  - Review (`40–69`): Amber (`#D97706`)
  - Suspicious (`>= 70`): Rose (`#E11D48`)
- Store API base URL in `VITE_API_URL` (default `/api` proxied via Vite dev server to `http://127.0.0.1:5000`).
- Never store sensitive secrets in client code; persist only the JWT token in `localStorage`.

### Commands (Windows PowerShell)
```powershell
cd client
npm.cmd install
npm.cmd run dev
```

---

## General Monorepo Rules
- Keep folder boundaries clean: Python ML code in `/ml-service`, Node/MongoDB API in `/server`, React UI in `/client`.
- On Windows PowerShell where script execution policy restricts `npm.ps1`, use `npm.cmd` and `npx.cmd`.
- Always update `.env.example` when adding environment variables.
