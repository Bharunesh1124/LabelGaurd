import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
STORAGE_DIR = BASE_DIR / "storage"
LABELS_DIR = STORAGE_DIR / "labels"
CV_DIR = STORAGE_DIR / "cv"
DOSSIERS_DIR = STORAGE_DIR / "dossiers"

for d in (STORAGE_DIR, LABELS_DIR, CV_DIR, DOSSIERS_DIR):
    d.mkdir(parents=True, exist_ok=True)

DATABASE_URL = f"sqlite:///{(BASE_DIR / 'medlabel.db').as_posix()}"

SECRET_KEY = os.getenv("MEDLABEL_SECRET_KEY", "medlabel-guardian-21cfr-part11-dev-secret-key-2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 480

LOCAL_LLM_MODEL_PATH = os.getenv(
    "MEDLABEL_LLM_MODEL_PATH",
    r"c:\Users\knigh\OneDrive\Desktop\pdf\models\qwen2.5-1.5b-instruct-q4_k_m.gguf",
)
