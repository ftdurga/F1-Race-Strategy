# Data Dictionary: F1 Race Strategy & Performance Intelligence Platform

Status key: **Verified** = observed in my own exploration. **Expected** = from documentation or prior knowledge, to be confirmed.
Last updated: end of Day 6 (Bronze, Silver, Gold and pipeline runner complete).

---

## 1. Scope

| Round | Race | Circuit ID | Role in the project |
|---|---|---|---|
| 1 | Bahrain | `bahrain` | Dry baseline, high tyre wear |
| 8 | Monaco | `monaco` | Street circuit, safety car and red flag |
| 12 | Britain | `silverstone` | Rain, changing conditions |
| 16 | Italy | `monza` | Fast, clean, dry race |

Season 2024, Race session (`R`). Race list is hard-coded in each script's `__main__` (config file is a future improvement).

---

## 2. Sources

| Source | Access | Auth | Notes |
|---|---|---|---|
| Jolpica F1 API | REST, `https://api.jolpi.ca/ergast/f1/...` | None | Rate limited, paginated (default limit 30; scripts request `limit=100`) |
| FastF1 | Python library, cache `.fastf1-cache` | Some sessions need a logged-in F1 account (Monaco did; login done via terminal) | Credentials never in code, notebooks or Git |

---

## 3. Architecture and layout (Verified)

```
Bronze (raw, unchanged) -> Silver (PySpark: clean, typed, joined) -> Gold (dbt + DuckDB)
storage/bronze/  storage/silver/                                      storage/gold/f1.duckdb
```

**Bronze** (Hive-style, built only via `bronze_path()` in `common.py`, zero-padded `round=01`):

```
jolpica/results|pitstops/season=2024/round=01/<dataset>.json
jolpica/circuits/season=2024/circuits.json
fastf1/laps|weather/season=2024/round=01/session=R/<dataset>.parquet
fastf1/car_data|pos_data/season=2024/round=01/session=R/driver=VER/<dataset>.parquet
```

Rules: unconverted data, atomic writes (`.tmp` then `os.replace`), skip-if-exists, logging not print.

**Silver** (Spark writes integer partitions, so folders are `round=1`, **not** zero-padded):

| Table | Grain | Rows |
|---|---|---|
| silver/results | driver per race | 80 |
| silver/weather | track-wide reading | ~600 |
| silver/laps | driver per lap | 4,334 |
| silver/telemetry | driver, car sample | 2,818,259 |

**Gold** (dbt models materialised as tables inside one DuckDB file):

| Model | Layer | Grain |
|---|---|---|
| stg_laps, stg_results, stg_weather | staging | same as Silver |
| dim_driver | mart | one row per driver (21) |
| dim_circuit | mart | one row per race (4) |
| fact_lap | mart | one row per driver per lap (4,334) |
| mart_tyre_degradation | mart | season, round, compound |
| mart_stint_summary | mart | driver per stint |

dbt tests: 12 data tests, all passing (unique, not_null, relationships, accepted_values, two custom tests).

---

## 4. Table grains (Bronze)

| Dataset | One row = | Natural key |
|---|---|---|
| Jolpica results | one driver in one race | (season, round, driver_id) |
| Jolpica pit stops | one pit stop | (season, round, driver_id, stop) (Expected) |
| Jolpica circuits | one circuit | circuit_id |
| FastF1 laps | one driver on one lap | (season, round, driver, lap_number) |
| FastF1 weather | one track-wide reading, ~1 per minute | (season, round, time) |
| FastF1 car_data | one driver, one sample (car clock) | (season, round, driver, time) |
| FastF1 pos_data | one driver, one sample (position clock) | (season, round, driver, time) |

---

## 5. Jolpica: race results

| Field | Raw type | Target type | Notes |
|---|---|---|---|
| Driver.driverId | string | string | **Driver key** (e.g. `max_verstappen`) |
| Driver.code | string | string | 3-letter code, bridge to FastF1 `Driver` |
| Driver.permanentNumber | string | int | **Verified unreliable** (3 for Verstappen, expected 33). Never a key |
| number | string | int | Race car number; differs from permanentNumber |
| Constructor.constructorId | string | string | e.g. `red_bull` |
| grid | string | int | `0` = pit lane (Expected; not observed in these four races) |
| position | string | int | Non-null even for a driver who did not start (Gasly: 20) |
| points | string | **double** | Fractional points possible |
| status | string | string | `Finished`, `+1 Lap`, `Did not start`, ... |
| FastestLap / Time | struct | flattened | Null for some drivers |

Nesting depth: `MRData > RaceTable > Races[] > Results[] > Driver > driverId`. Flattened in Spark with two `explode` calls. Circuits use `CircuitTable > Circuits`.

Pagination: `limit/offset/total`; pages = ceil(total / limit). Per-race files are under 100 records, so one page suffices; a general paging loop is not implemented.

---

## 6. FastF1: laps (Bronze Bahrain shape 1,129 x 31)

| Field | Bronze type | Silver column | Notes |
|---|---|---|---|
| Driver | string | driver_code | Join key to Jolpica `Driver.code` |
| LapNumber | float | lap_number (int) | |
| LapTime | timedelta, **long microseconds in Spark** | lap_time_seconds | Null on some laps (Monaco lap 2) |
| Sector1/2/3Time | same | sector1/2/3_seconds | Sum approximates LapTime: leakage risk |
| LapStartTime | same | lap_start_seconds | Key for as-of join to weather |
| Compound, TyreLife, Stint | string, float, float | compound, tyre_age, stint | |
| PitInTime / PitOutTime | timedelta | is_in_lap / is_out_lap (bool) | Null = not applicable |
| IsAccurate | bool | is_accurate | Nulls coalesced to False |
| Deleted | **integer in Spark** (bool in Pandas) | not carried | Bahrain: 0 deleted |
| TrackStatus | string | track_status, is_disrupted_lap | **Multi-code string**; use contains/regex, never `==` |

Silver flag `is_valid_for_model` = lap time present AND accurate AND not in/out lap AND not disrupted (`[4567]`) AND lap_number > 1. Result: **3,988 valid, 346 invalid** of 4,334.

---

## 7. FastF1: weather (Bronze Bahrain 157 x 8)

`Time` is **nanoseconds** (laps are microseconds): a 1,000x mismatch that would silently break a join. Silver columns: `weather_time_seconds`, `air_temp_c`, `track_temp_c`, `humidity_pct`, `wind_speed`, `is_raining`. Readings step about 60 s (Verified: 54.094, 114.088, 174.095 ...).

**Join rule:** backward as-of join, latest weather at or before `lap_start_seconds`, implemented with a window (`row_number` over weather time descending). Match rate **100%** (0 null track_temp_c).

---

## 8. FastF1: telemetry (Verified, VER Bahrain)

| Stream | Shape | Columns | Clock |
|---|---|---|---|
| car_data | 34,819 x 10 | Speed, RPM, nGear, Throttle, Brake, DRS, SessionTime, ... | car feed |
| pos_data | 35,994 x 8 | X, Y, Z, Status, SessionTime, ... | position feed |

- Separate clocks, so Silver merges them: car, position and lap-start rows are stacked, sorted by time, and position and lap number are forward-filled (`last(..., ignorenulls=True)`), keeping car rows only.
- **`SessionTime` unit differs by round: nanoseconds in round 1, microseconds in rounds 8, 12, 16** (inferred from magnitudes). Silver detects the unit per round (max > 1e11 means ns).
- `Brake` is boolean. Throttle can exceed 100 (observed 104). Sampling is uneven (about 78 to 154 ms gaps in the merged lap).
- Bronze whole-race raw car rows: 696,380 (Bahrain). Size about 2 MB per driver.
- Silver telemetry has null `lap_number` for rows before each driver's first lap (28 to 41% per round). Row count equals Bronze car rows (2,818,259).

---

## 9. TrackStatus (Verified)

Codes (confirm in FastF1 docs): `1` clear, `2` yellow, `4` safety car, `5` red flag, `6`/`7` VSC.

| Round | Laps | Non-green | Values seen |
|---|---|---|---|
| 1 Bahrain | 1,129 | 42 | `1`, `12`, `21` |
| 8 Monaco | 1,237 | 54 | `1`, `1254`, `12`, `41`, `14`, `21` |
| 12 Britain | 960 | 0 | `1` |
| 16 Italy | 1,008 | 0 | `1` |

Monaco safety-car laps: `contains("4")` = **36**, `== "4"` = **0**. Britain was 100% "green" yet rained (51 of 147 weather readings, 234 INTERMEDIATE laps).

---

## 10. Identifier mapping

| Concept | FastF1 | Jolpica | Canonical key |
|---|---|---|---|
| Driver | `Driver` (`VER`) | `driverId`, `code` | `driver_id`, bridged by `driver_code` (unique, verified) |
| Race | round number | season + round | (season, round) |
| Circuit | event name | `circuitId` | `circuit_id`; hand-written mapping in `build_circuit_mapping` and `dim_circuit` |

---

## 11. Data quality findings

| # | Finding | Decision |
|---|---|---|
| 1 | Jolpica `permanentNumber` wrong for Verstappen | Key on `driverId` |
| 2 | API numbers are strings | Cast in Silver; points as double |
| 3 | Pagination silently truncates | Page by offset when needed |
| 4 | `TrackStatus` holds several codes | Regex/contains, never `==` |
| 5 | `.count()` vs `.sum()` on booleans | Use `.sum()` |
| 6 | Weather and laps differ in grain and unit (ns vs us) | Convert to seconds, as-of join, 100% match |
| 7 | Pit columns null by design | Flags `is_in_lap`, `is_out_lap` |
| 8 | Some FastF1 sessions need F1 login | Credentials from environment only |
| 9 | Driver in results but no laps (Gasly, Britain, `Did not start`) | Rule: no laps requires explanatory status |
| 10 | Dry and wet tyres mix in Britain | Keep compound as a feature; consider modelling wet laps separately |
| 11 | Parquet timedeltas arrive in Spark as `long` | Convert with explicit divisor, put unit in column name |
| 12 | Spark writes `round=1`, Bronze uses `round=01` | Read by column, not by path |
| 13 | Monaco lap 1 about 2,456 s (red-flag delay) | Excluded by validity flag |
| 14 | Substitute COL appears in only one race (53 laps) | Expected; not an error |
| 15 | Telemetry clock unit differs per round | Detect per round; validate per group, not globally (a global max hid the bug) |
| 16 | Hand-built paths caused silent bugs | One `bronze_path()` function |
| 17 | dbt views with relative paths break outside their folder | Materialise staging as tables |
| 18 | Prefect server failed locally (FastAPI version conflict) | Sequential runner with retries; Prefect flow kept as intended design |

---

## 12. Pipeline

`python data_engineering/orchestration/run_pipeline.py` runs, in order: ingest (Jolpica, laps/weather, telemetry; 3 retries), Silver (results, weather, laps, telemetry; fail fast), `dbt run`, `dbt test`. Verified end to end in about 5.5 minutes. Steps are launched as modules (`python -m ...`) because ingestion uses relative imports.

---

## 13. Open questions

- [ ] Exact weather sampling interval
- [ ] Confirm `grid == 0` means pit lane
- [ ] DRS code meanings and throttle above 100
- [ ] Confirm TrackStatus code meanings in FastF1 docs
- [ ] Britain missing laps (960 vs 988) versus retirements
- [ ] Tyre degradation slopes: any negative (fuel burn effect)?
- [ ] Move race list into config; `laps_into_stint` and Silver pit stops not built

---

## 14. Planned extensions

- Day 7: regression (lap time) and K-Means (stints)
- Stretch: strategy what-if tool; grounded chatbot (drop first if time slips)