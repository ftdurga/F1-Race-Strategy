import json

import joblib
import pandas as pd

from backend.app.core.config import ARTIFACTS, SILVER_TELEMETRY
from backend.app.repositories.duckdb_repo import query, query_parquet

_model = None


def get_model():
    global _model
    if _model is None:
        _model = joblib.load(ARTIFACTS / "lap_time_rf.joblib")
    return _model


def races():
    return query("select season, round, circuit_id, race_name from dim_circuit order by round")


def results(round_: int):
    return query(
        """select driver_id, driver_code, constructor_id, grid,
                  finish_position, points, status
           from stg_results where round = ? order by finish_position""", [round_])


def race_stats(round_: int):
    return query(
        """select count(*) as laps_recorded,
                  round(min(lap_time_seconds) filter (where is_valid_for_model), 3) as fastest_lap,
                  round(avg(track_temp_c), 1) as avg_track_temp,
                  max(is_raining::int) as any_rain
           from fact_lap where round = ?""", [round_])[0]


def lap_times(round_: int, drivers: list[str]):
    return query(
        f"""select driver_id, lap_number, lap_time_seconds, compound
            from fact_lap
            where round = ? and is_valid_for_model
              and driver_id in ({','.join('?' * len(drivers))})
            order by driver_id, lap_number""", [round_, *drivers])


def sector_summary(round_: int, drivers: list[str]):
    return query(
        f"""select driver_id,
                   round(avg(sector1_seconds), 3) as s1,
                   round(avg(sector2_seconds), 3) as s2,
                   round(avg(sector3_seconds), 3) as s3
            from fact_lap
            where round = ? and is_valid_for_model
              and driver_id in ({','.join('?' * len(drivers))})
            group by driver_id""", [round_, *drivers])


def telemetry(round_: int, driver_code: str, lap: int):
    return query_parquet(
        f"""select session_seconds, speed_kph, throttle_pct, brake_on, gear
            from read_parquet('{SILVER_TELEMETRY}', hive_partitioning=true)
            where round = ? and driver_code = ? and lap_number = ?
            order by session_seconds""", [round_, driver_code, lap])


def tyre_degradation():
    return query("select * from mart_tyre_degradation order by round, compound")


def stints(round_: int | None):
    if round_ is None:
        return query("select * from mart_stint_summary order by round, driver_id, stint")
    return query("select * from mart_stint_summary where round = ? order by driver_id, stint",
                 [round_])


def clusters():
    return pd.read_csv(ARTIFACTS / "stint_clusters.csv").astype(object).where(
        lambda d: d.notna(), None).to_dict("records")


def regression_metrics():
    return pd.read_csv(ARTIFACTS / "regression_results.csv").to_dict("records")


def feature_importance():
    import math
    df = pd.read_csv(ARTIFACTS / "feature_importance.csv", header=None,
                     names=["feature", "importance"])
    # Drop rows with missing feature names or non-finite importance values.
    df = df.dropna(subset=["feature"])
    df = df[df["feature"].str.strip() != ""]
    df["importance"] = pd.to_numeric(df["importance"], errors="coerce")
    df = df[df["importance"].notna() & df["importance"].apply(lambda x: math.isfinite(x))]
    # Clean up sklearn ColumnTransformer prefixes (e.g. "remainder__tyre_age" -> "tyre_age").
    df["feature"] = df["feature"].str.replace(r"^(remainder|cat)__", "", regex=True)
    df = df.sort_values("importance", ascending=False).reset_index(drop=True)
    return df.to_dict("records")


def predict(req):
    row = pd.DataFrame([{**req.model_dump(), "is_raining": int(req.is_raining)}])
    value = float(get_model().predict(row)[0])
    return value