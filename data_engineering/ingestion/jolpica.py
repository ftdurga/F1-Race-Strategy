import json
from pathlib import Path
import requests
import logging
from .common import (bronze_path, save_json, setup_logging)


log = logging.getLogger(__name__)

BASE = "https://api.jolpi.ca/ergast/f1"


def fetch_jolpica(path):
    """path example: '2024/1/results.json'"""
    response = requests.get(f"{BASE}/{path}", params={"limit": 100}, timeout=30)
    response.raise_for_status()
    return response.json()
    
    
def ingest(path, output_path):
    
    if Path(output_path).exists():
        log.info("Skipping %s, already exists", output_path) 
        return
    
    data = fetch_jolpica(path)
    save_json(data, output_path)  
    log.info("Saved %s", output_path)  


if __name__ == "__main__":
    setup_logging()
    
    rounds = [1, 8, 12, 16]

    for round_ in rounds:
        for dataset in ["results", "pitstops"]:
            path = f"2024/{round_}/{dataset}.json"
            output_path = bronze_path("jolpica", dataset, season="2024", round_=round_, session="R", driver=None, filename=dataset)
            ingest(path, output_path)

    ingest("2024/circuits.json","storage/bronze/jolpica/circuits/season=2024/circuits.json")