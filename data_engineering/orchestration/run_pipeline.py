import logging
import subprocess
import sys
import time

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("pipeline")

STEPS = [
    # (name, module, retries)
    ("ingest_jolpica",   "data_engineering.ingestion.jolpica", 3),
    ("ingest_laps",      "data_engineering.ingestion.fastf1_laps", 3),
    ("ingest_telemetry", "data_engineering.ingestion.fastf1_telemetry", 3),
    ("silver_results",   "data_engineering.spark.explore_results", 0),
    ("silver_weather",   "data_engineering.spark.silver_weather", 0),
    ("silver_laps",      "data_engineering.spark.silver_laps", 0),
    ("silver_telemetry", "data_engineering.spark.silver_telemetry", 0),
]


def run_step(name, module, retries):
    for attempt in range(retries + 1):
        log.info("START %s (attempt %d)", name, attempt + 1)
        r = subprocess.run([sys.executable, "-m", module],
                           capture_output=True, text=True)
        if r.returncode == 0:
            log.info("OK %s", name)
            return
        log.warning("FAILED %s: %s", name, r.stderr[-500:])
        if attempt < retries:
            time.sleep(2 ** attempt * 5)
    raise RuntimeError(f"{name} failed after {retries + 1} attempts")


def run_dbt():
    for cmd in (["dbt", "run"], ["dbt", "test"]):
        r = subprocess.run(cmd, cwd="data_engineering/dbt",
                           capture_output=True, text=True)
        if r.returncode != 0:
            log.error(r.stdout[-1500:])
            raise RuntimeError(f"{' '.join(cmd)} failed")
        log.info("OK %s", " ".join(cmd))


if __name__ == "__main__":
    for name, module, retries in STEPS:
        run_step(name, module, retries)
    run_dbt()
    log.info("Pipeline complete")