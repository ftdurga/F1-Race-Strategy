import json
from pathlib import Path
import requests

BASE = "https://api.jolpi.ca/ergast/f1"


def fetch_pitstops(season, round_):    
    url = f"{BASE}/{season}/{round_}/pitstops.json"
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    return response.json()


def save_json(data, path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2))



if __name__ == "__main__":
    rounds = [1, 8, 12, 16]   # Bahrain, Monaco, Britain, Italy
    
    for round_ in rounds:
        output_path = f"storage/bronze/jolpica/pitstops/season=2024/round={round_:02d}/pitstops.json"
        
        # idempotency
        if Path(output_path).exists():
            continue

        data = fetch_pitstops(2024, round_)
        save_json(data, output_path)
        print(f"Saved round {round_} to {output_path}")

