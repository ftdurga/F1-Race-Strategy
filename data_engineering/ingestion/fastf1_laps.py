from pathlib import Path
import fastf1
import logging
from .common import (bronze_path, save_parquet, setup_logging)


log = logging.getLogger(__name__)

fastf1.Cache.enable_cache(".fastf1-cache")

DATASETS = ["laps", "weather"]

def output_path_for(dataset, season, round_):
    return bronze_path("fastf1", dataset, season, round_=round_, session="R", driver=None, filename=dataset)


def ingest_session(season, round_):
    paths = {d: output_path_for(d, season, round_) for d in DATASETS}

    if all(Path(p).exists() for p in paths.values()):
        log.info("Skipping because all files exist")
        return 

    session = fastf1.get_session(season, round_, "R")
    session.load(telemetry=False, weather=True, messages=False)

    data = {"laps": session.laps, "weather": session.weather_data}

    for dataset in DATASETS:
        save_parquet(data[dataset], paths[dataset])
        log.info("Loaded in for %s", dataset)


if __name__ == "__main__":
    setup_logging()
    
    for round_ in [1, 8, 12, 16]:
        ingest_session(2024, round_)