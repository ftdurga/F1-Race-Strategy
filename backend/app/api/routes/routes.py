from fastapi import APIRouter, HTTPException, Query

from backend.app.schemas.schemas import PredictRequest, PredictResponse
from backend.app.services import services as svc

races = APIRouter(prefix="/api/races", tags=["races"])
analytics = APIRouter(prefix="/api", tags=["analytics"])
ml = APIRouter(prefix="/api/ml", tags=["ml"])


@races.get("")
def list_races():
    return svc.races()


@races.get("/{round_}/results")
def race_results(round_: int):
    data = svc.results(round_)
    if not data:
        raise HTTPException(404, f"No results for round {round_}")
    return data


@races.get("/{round_}/stats")
def race_stats(round_: int):
    return svc.race_stats(round_)


@races.get("/{round_}/laps")
def race_laps(round_: int, drivers: list[str] = Query(...)):
    return svc.lap_times(round_, drivers)


@races.get("/{round_}/sectors")
def race_sectors(round_: int, drivers: list[str] = Query(...)):
    return svc.sector_summary(round_, drivers)


@races.get("/{round_}/telemetry")
def race_telemetry(round_: int, driver_code: str, lap: int = 10):
    data = svc.telemetry(round_, driver_code, lap)
    if not data:
        raise HTTPException(404, "No telemetry for that driver and lap")
    return data


@analytics.get("/tyres/degradation")
def tyre_degradation():
    return svc.tyre_degradation()


@analytics.get("/stints")
def stints(round: int | None = None):
    return svc.stints(round)


@analytics.get("/clusters")
def clusters():
    return svc.clusters()


@ml.get("/metrics")
def metrics():
    return svc.regression_metrics()


@ml.get("/feature-importance")
def importance():
    return svc.feature_importance()


@ml.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    return PredictResponse(
        predicted_lap_seconds=round(svc.predict(req), 3),
        note="Trained on 4 races only; absolute lap time does not generalise "
             "across circuits (see ML Insights). Treat as illustrative.")