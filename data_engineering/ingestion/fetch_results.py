import json
from pathlib import Path
import requests

BASE = "https://api.jolpi.ca/ergast/f1"


def fetch_results(season, round_):
    # Ask Jolpica for the race results and return the JSON as a dictionary.
    
    url = f"{BASE}/{season}/{round_}/results.json"
    response = requests.get(url, timeout=30)
    response.raise_for_status()   # stops with an error if the request failed
    return response.json() # turned the API's text into a Python dictionary.


def save_json(data, path):
    # Save a dictionary as a .json file, creating folders if needed.
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2)) # turned that dictionary back into text, with indentation so it's readable

    
if __name__ == "__main__":
    rounds = [1, 8, 12, 16]   # Bahrain, Monaco, Britain, Italy
    
    for round_ in rounds:
        output_path = f"storage/bronze/jolpica/results/season=2024/round={round_:02d}/results.json"
        
        # idempotency
        if Path(output_path).exists():
            continue

        data = fetch_results(2024, round_)
        save_json(data, output_path)
        print(f"Saved round {round_} to {output_path}")
        
"""
To check the list of races and their corresponding race number
import requests
r = requests.get("https://api.jolpi.ca/ergast/f1/2024.json", timeout=30).json()
for race in r["MRData"]["RaceTable"]["Races"]:
    print(race["round"], race["raceName"])
"""