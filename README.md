# KaagazMitra
## Live App

Try KaagazMitra directly in your browser (no setup required):
**https://optimistic-mindfulness-production-c15e8f1e.up.railway.app**

### How to Try It
1. **Quick Walkthrough (No Files Needed):** Turn on the **Demo** toggle in the top bar to test the full 5-step flow with sample data.
2. **Live AI Mode (Real Vision & Translation):**
   - Keep **Demo** turned **OFF**.
   - Download the synthetic test documents from [`samples/synthetic/`](./samples/synthetic/) (e.g., `rahim_id.png`, `rahim_bank.png`, `rahim_marksheet.png`).
   - Pick a service, tick the consent checkbox on Step 3, and upload the images.
   - On Step 5, test live **Hindi translation**, the **Rejection Decoder** (using `rahim_rejection_sms.txt`), and **Download my action plan**.

AI-powered document consistency and application-readiness assistant for Indian citizens.

KaagazMitra helps users compare extracted fields across identity documents, understand discrepancies in plain language, check readiness against verified source-linked rulebooks, plan ordered correction steps, and export a shareable action plan — without inventing government rules or guaranteeing application approval.

---

## Architecture Overview

- **Frontend (`frontend/`)**: React, Vite, TypeScript, Tailwind CSS, shadcn/ui.
  - Five-step mobile-first wizard: **Service → Situation → Documents → Review → Guidance**.
  - All API requests go through `frontend/src/lib/api.ts`; Vite proxies `/api` to `http://localhost:8000`.
  - Privacy-preserving translation (`frontend/src/lib/protectText.ts`) replaces sensitive values with `⟦KM0⟧` placeholders before sending guidance text to `/api/translate`.
- **Backend (`backend/`)**: Python, FastAPI, Pydantic (`backend/app/schemas.py` is the single source of truth; see `docs/API_CONTRACT.md`).
  - `backend/app/main.py`: FastAPI routes (`/api/health`, `/api/services`, `/api/correction-rules`, `/api/documents`, `/api/mismatches`, `/api/extract`, `/api/check`, `/api/decode-rejection`, `/api/translate`, `/api/report`).
  - `backend/app/extraction.py`: In-memory Gemini Vision extraction (never writes uploaded images to disk; requires `consent=true`).
  - `backend/app/matching.py`: Deterministic + RapidFuzz-assisted field comparison (`MATCH`, `DIFFERENCE`, `POSSIBLE_VARIANT`, `UNKNOWN`) preserving original names and scripts.
  - `backend/app/readiness.py`: Verified-rules-only readiness engine (`backend/rulebooks/services/*.json`). Unverified/pending rules are never applied and surface as unresolved questions.
  - `backend/app/planner.py`: Topological correction-path planner (`backend/rulebooks/correction_rules.json`) with circular deadlock detection and Graphviz DOT output.
  - `backend/app/language.py`: Live Gemini rejection decoding and placeholder-preserving translation.
  - `backend/app/report.py`: Plain-language readiness report generator.

---

## Setup

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
copy .env.example .env
```

- **Offline / Mock Mode (`USE_MOCK=1`, default in `.env.example`)**:
  No `GEMINI_API_KEY` is required. All endpoints serve deterministic fixtures from `backend/mock/`.
- **Live Mode (`USE_MOCK=0`)**:
  Edit `backend/.env`:
  ```env
  USE_MOCK=0
  GEMINI_API_KEY=your_api_key_here
  GEMINI_MODEL=gemini-3.5-flash-lite
  ```

Start the backend server:
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

To run the frontend in pure client-side mock mode without a backend, set `VITE_USE_MOCK=1`.

---

## Tests & Verification

### Backend (`pytest`)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -o addopts="" -v
```

### Frontend Build
```powershell
cd frontend
npm run build
```

### Frontend End-to-End Smoke Test (`f4-smoke.mjs`)
Start Vite (e.g. port `5174`), the mock backend (`8000`), and Chromium/Edge with `--headless=new --remote-debugging-port=9222 --user-data-dir=<temp-dir>`, then run:
```powershell
cd frontend
node scripts/f4-smoke.mjs
```
