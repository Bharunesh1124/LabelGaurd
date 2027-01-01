# LabelGaurd (MedLabel-Guardian)

AI-Powered End-to-End Labeling Automation for Medical Devices — combining **Neuro-Symbolic Regulatory AI**, **Parametric Label & GS1 UDI Compilation**, **4-Stage Computer Vision Self-Validation**, and **FDA 21 CFR Part 11 Traceability**.

## Architecture
- **Frontend:** React + TypeScript + Vite + Tailwind CSS (`frontend/`)
- **Backend:** FastAPI + SQLAlchemy (SQLite) + NetworkX Knowledge Graph (`backend/`)
- **AI & Guardrails:** Local `llama_cpp` (Qwen2.5-1.5B-Instruct GGUF) + Clause-Cited RAG + Deterministic Numeric & Unit Guard
- **Label & UDI Engine:** Parametric SVG / high-DPI PNG / Print-Ready PDF + `zxing-cpp` GS1 DataMatrix
- **4-Stage CV Validation:** OpenCV SSIM Redline Diff, ISO 15223-1 Symbol Verification, PLM Text Cross-Check, and ISO 15415 Barcode Grading
- **Security & Audit:** JWT + RBAC (`engineer`, `qa_lead`, `admin`), SHA-256 Hash-Chained Audit Log, and 21 CFR Part 11 E-Signature Re-Authentication

## Quick Start

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## End-to-End Pipeline Test
```bash
backend\.venv\Scripts\python.exe backend\test_pipeline.py
```
