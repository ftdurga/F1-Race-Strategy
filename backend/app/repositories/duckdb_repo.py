import duckdb
import pandas as pd

from backend.app.core.config import GOLD_DB


def query(sql: str, params: list | None = None) -> list[dict]:
    con = duckdb.connect(str(GOLD_DB), read_only=True)
    try:
        df = con.execute(sql, params or []).fetchdf()
    finally:
        con.close()
    df = df.astype(object).where(df.notna(), None)  # NaN is not valid JSON
    return df.to_dict("records")


def query_parquet(sql: str, params: list | None = None) -> list[dict]:
    con = duckdb.connect()
    try:
        df = con.execute(sql, params or []).fetchdf()
    finally:
        con.close()
    df = df.astype(object).where(df.notna(), None)
    return df.to_dict("records")