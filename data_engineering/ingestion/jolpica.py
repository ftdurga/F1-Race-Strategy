import json
from pathlib import Path
import requests

BASE = "https://api.jolpi.ca/ergast/f1"


def fetch_jolpica(path):
    """path example: '2024/1/results.json'"""
    response = requests.get(f"{BASE}/{path}", params={"limit": 100}, timeout=30)
    response.raise_for_status()
    return response.json()


def save_json(data, path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2))
    
    
def ingest(path, output_path):
    if Path(output_path).exists():
        print(f"Skipping {output_path}, already exists")
        return
    data = fetch_jolpica(path)
    save_json(data, output_path)  
    print(f"Saved {output_path}")  


if __name__ == "__main__":
    rounds = [1, 8, 12, 16]

    for round_ in rounds:
        for dataset in ["results", "pitstops"]:
            path = f"2024/{round_}/{dataset}.json"
            output_path = (
                f"storage/bronze/jolpica/{dataset}/season=2024/"
                f"round={round_:02d}/{dataset}.json"
            )
            ingest(path, output_path)

    ingest(
        "2024/circuits.json",
        "storage/bronze/jolpica/circuits/season=2024/circuits.json",
    )