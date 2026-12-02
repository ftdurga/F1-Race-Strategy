import os
import json
import logging
from pathlib import Path

log = logging.getLogger(__name__)


def atomic_write(path, write_fn):
    """Write to a temp file, then rename it into place."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    write_fn(tmp)
    os.replace(tmp, path)
    log.info("Saved %s", path)


def save_parquet(df, path):
    atomic_write(path, lambda tmp: df.to_parquet(tmp))


def save_json(data, path):
    atomic_write(path, lambda tmp: tmp.write_text(json.dumps(data, indent=2)))


def setup_logging():
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )


BRONZE_ROOT = Path("storage/bronze")

def bronze_path(source, dataset, season, round_=None, session=None,
                driver=None, filename=None):
    parts = [source, dataset, f"season={season}"]

    if round_ is not None:
        parts.append(f"round={round_:02d}")
    if session is not None:
        parts.append(f"session={session}")
    if driver is not None:
        parts.append(f"driver={driver}")
    if filename is not None:
        parts.append(filename)

    return BRONZE_ROOT.joinpath(*parts)
