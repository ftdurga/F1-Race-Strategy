import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]  # repo root

GOLD_DB = Path(os.getenv("GOLD_DB", ROOT / "storage/gold/f1.duckdb"))
SILVER_TELEMETRY = os.getenv(
    "SILVER_TELEMETRY", str(ROOT / "storage/silver/telemetry/**/*.parquet"))
ARTIFACTS = Path(os.getenv("ARTIFACTS", ROOT / "machine_learning/artifacts"))
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")