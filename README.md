# F1 Race Strategy & Performance Intelligence Platform

An end-to-end data engineering project: it ingests Formula 1 data from two sources, processes it through a Bronze / Silver / Gold (medallion) architecture with PySpark and dbt, trains two ML models, and serves the results through a FastAPI backend and a React dashboard. The whole stack is containerised with Docker.

Scope: 4 races from the 2024 season (Bahrain, Monaco, Britain, Italy), about 4,300 laps and 2.8 million telemetry samples.

![Dashboard](docs/screenshots/dashboard.jpg)

## Architecture

```
FastF1 + Jolpica APIs
        |
   Ingestion (Python, idempotent, atomic writes)
        |
 BRONZE  raw JSON / Parquet, Hive-partitioned (season=/round=/session=/driver=)
        |
   PySpark (clean, type, join, features, validate)
        |
 SILVER  results, weather, laps, telemetry (Parquet)
        |
   dbt + DuckDB (staging -> dimensions, fact, marts, tests)
        |
 GOLD    storage/gold/f1.duckdb
        |
   +----+-----------------+
   |                      |
 scikit-learn         FastAPI (routes -> services -> repositories)
 (regression,                |
  K-Means)             React + TypeScript dashboard
```

## Tech stack and why

| Tool | Why it is used |
|---|---|
| Python (OOP-style modules) | Ingestion, orchestration, ML |
| FastF1, Jolpica REST API | Lap/telemetry/weather data and official results |
| Parquet | Columnar storage, preserves types, partition-friendly |
| PySpark | Cleaning, as-of join, telemetry merge. Chosen to demonstrate distributed patterns; at this data size Pandas would also work |
| dbt Core + DuckDB | Tested, layered SQL models over Parquet with no server |
| scikit-learn | Lap time regression, K-Means stint clustering |
| FastAPI + Pydantic | Layered REST API serving Gold data and saved models |
| React + TypeScript + Vite + Recharts | Five-page dashboard |
| Docker + Docker Compose | Reproducible local deployment |

## Data layers

| Layer | Contents | Notes |
|---|---|---|
| Bronze | Jolpica JSON (results, pit stops, circuits); FastF1 Parquet (laps, weather, car and position telemetry) | Stored unconverted. Idempotent (skip if exists), atomic writes (`.tmp` then `os.replace`) |
| Silver | `results` (80 rows), `weather`, `laps` (4,334), `telemetry` (2,818,259) | Units in seconds, snake_case, flags instead of deleted rows, validation assertions before write |
| Gold | `dim_driver`, `dim_circuit`, `fact_lap`, `mart_tyre_degradation`, `mart_stint_summary` | 12 dbt tests passing (unique, not_null, relationships, accepted_values, 2 custom) |

## Run it

Prerequisites: Python 3.10+, Java 17 or 21 (for Spark), Node 20, Docker Desktop. On Windows, use WSL2.

```bash
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# Full pipeline: ingest -> Silver -> dbt run + test (about 5-6 minutes)
python data_engineering/orchestration/run_pipeline.py

# ML
python -m machine_learning.regression
python -m machine_learning.clustering

# API + frontend without Docker
uvicorn backend.app.main:app --reload          # http://127.0.0.1:8000/docs
cd frontend && npm install && npm run dev      # http://localhost:5173

# Or everything with Docker
docker compose up --build                      # http://localhost:8080
```

Some FastF1 sessions (e.g. Monaco) required a logged-in F1 account. Credentials are never committed; see `.env.example`.

## Results and findings

**Data engineering findings (real bugs found and fixed)**

- **Unit mismatches fail silently.** Lap durations are microseconds, weather time is nanoseconds, and telemetry `SessionTime` is nanoseconds in one race and microseconds in the other three. Every duration is converted to seconds with the unit in the column name, and validation runs per group because a global check hid the bug.
- **`TrackStatus` is a multi-code string.** In Monaco, `contains("4")` finds 36 safety-car laps while `== "4"` finds 0.
- **Weather as-of join** (latest reading at or before lap start) reaches a 100% match rate with row-count checks proving no fan-out.
- **Cross-source checks.** A driver can appear in Jolpica results without FastF1 laps (Gasly, `Did not start`, Britain).
- Jolpica `permanentNumber` was wrong for Verstappen, so everything keys on `driverId`.

**Machine learning (leave-one-race-out, 4 folds)**

| Experiment | Model | Mean MAE (s) | Mean R² |
|---|---|---|---|
| A (tyre and conditions) | Linear Regression | 7.4 | -22.5 |
| A | Random Forest | 5.9 | -9.7 |
| B (adds sector times) | Linear Regression | 0.0 | 1.0 |
| B | Random Forest | 6.8 | -14.8 |

- Experiment B's perfect score is **leakage by design**: sector times sum to the lap time.
- Experiment A fails to generalise because lap times differ by about 15 s between circuits and the held-out circuit is never seen in training. Temperature features act as a fingerprint of the race, not a cause of lap time.
- **Clustering (K-Means, k=6, silhouette 0.52)** on 191 stints. The clusters largely separate races (for example one cluster is entirely Monaco), so they reflect circuit and weather as much as driver behaviour.

## Limitations (honest summary)

- Only four races, so the regression cannot generalise lap time across circuits. A relative-pace target (lap time minus race mean) is the obvious next step.
- Tyre degradation slopes are understated because fuel burn makes cars faster each lap; fuel is not modelled.
- Britain mixes dry and intermediate tyres; wet laps are not modelled separately.
- Race list is hard-coded in scripts rather than config.
- **Orchestration:** the Prefect flow (`orchestration/pipeline.py`) could not run locally because of a FastAPI version conflict with the Prefect server, so a sequential runner (`run_pipeline.py`) with retries on network steps is used.
- **Cloud:** the backend was deployed on AWS ECS Fargate (ECR image, IAM execution role, CloudWatch logs). Without a load balancer, Fargate public IPs change on every restart, which broke the frontend's baked-in API URL, so the full-stack cloud deployment is not kept running. Resources were removed to avoid cost. The local Docker Compose setup is the supported way to run the project.

## What I would do next

1. Application Load Balancer (stable DNS) and S3-backed data reads at runtime
2. GitHub Actions running pytest and dbt test
3. Incremental loads and more seasons, driven by a config file
4. Relative-pace regression, fuel-corrected degradation
5. Fix the Prefect version pin and schedule the flow

## Project structure

```
data_engineering/   ingestion/, spark/, dbt/, orchestration/
machine_learning/   regression.py, clustering.py, artifacts/
backend/app/        api/routes, schemas, services, repositories, core
frontend/           React + TypeScript dashboard
infrastructure/     docker/ (Dockerfiles, nginx.conf)
docs/               data_dictionary.md, screenshots/
```
