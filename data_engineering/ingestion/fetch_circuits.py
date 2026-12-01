import json
from pathlib import Path
import requests

BASE = "https://api.jolpi.ca/ergast/f1"


def fetch_circuits(season):    
    url = f"{BASE}/{season}/circuits.json"
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    return response.json()


def save_json(data, path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2))


if __name__ == "__main__":
    output_path = f"storage/bronze/jolpica/circuits/season=2024/circuits.json"

    data = fetch_circuits(2024)
    save_json(data, output_path)
    print(f"Saved circuits to {output_path}")


# import requests
# r = requests.get("https://api.jolpi.ca/ergast/f1/2024/circuits.json", timeout=30).json()
# circuits = r["MRData"]["CircuitTable"]["Circuits"]
# for c in circuits:
#     print(c["circuitId"], "|", c["circuitName"])