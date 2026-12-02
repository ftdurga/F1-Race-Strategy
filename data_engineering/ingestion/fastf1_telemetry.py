from pathlib import Path
import time
import fastf1
import logging
from .common import (bronze_path, save_parquet, setup_logging)


log = logging.getLogger(__name__)

fastf1.Cache.enable_cache(".fastf1-cache")

def output_path_for(dataset, season, round_, driver):    
    output_path = bronze_path("fastf1", dataset, season, round_=round_, session="R", driver=driver, filename=dataset)
    return output_path


def ingest_telemetry(season, round_):
    DATASETS = ["car_data", "pos_data"]
         
    t0 = time.time()
    session = fastf1.get_session(season, round_, "R")
    session.load(laps=True, telemetry=True, weather=False, messages=False)
    log.info("Loaded in %.1fs", time.time() - t0)
    
    driver_codes = session.laps["Driver"].unique()
    paths = {driver_code: {d: output_path_for(d, season, round_, driver_code) for d in DATASETS} for driver_code in driver_codes}

    for driver_code in driver_codes:
        
        if all(Path(p).exists() for p in paths[driver_code].values()):
            log.info("Skipping %s, already exists", driver_code)
            continue
        
        # Find this driver's number from their code
        number = session.laps.loc[session.laps["Driver"] == driver_code, "DriverNumber"].iloc[0]

        car = session.car_data[number]
        pos = session.pos_data[number]

        save_parquet(car, paths[driver_code]["car_data"])
        save_parquet(pos, paths[driver_code]["pos_data"])
    

if __name__ == "__main__":
    setup_logging()
    
    rounds = [1, 8, 12, 16]
    
    for round_ in rounds:
        ingest_telemetry(2024, round_)