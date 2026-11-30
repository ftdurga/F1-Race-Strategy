# Data Dictionary: F1 Race Strategy & Performance Intelligence Platform

Status key: **Verified** = observed in my own exploration. **Expected** = from documentation or prior knowledge, to be confirmed.

---

## 1. Sources

| Source | Access | Auth | Notes |
|---|---|---|---|
| Jolpica F1 API | REST, `https://api.jolpi.ca/ergast/f1/...` | None observed | Rate limited, paginated (default limit 30) |
| FastF1 | Python library, local cache | None needed for Bahrain 2024 | Monaco 2024 raised an F1 account authentication error (unresolved) |

---

## 2. Table grains

| Dataset | One row = | Natural key |
|---|---|---|
| Jolpica race results | one driver in one race | (season, round, driver_id) |
| Jolpica pit stops | one pit stop | (season, round, driver_id, stop) (Expected) |
| Jolpica circuits | one circuit | circuit_id |
| FastF1 `session.laps` | one driver on one lap | (season, round, driver, lap_number) |
| FastF1 `weather_data` | one track-wide reading, about 1 per minute | (season, round, time) |
| FastF1 telemetry | one driver, one lap, one sample instant | (season, round, driver, lap_number, time) |
| Stint summary (derived) | one driver on one tyre stint | (season, round, driver, stint) |

---

## 3. Jolpica: race results

| Field | Raw type | Target type | Meaning | Nulls? | Notes |
|---|---|---|---|---|---|
| season | string | int | Championship year | No | Verified: cast needed |
| round | string | int | Race number in season | No | Verified: cast needed |
| Driver.driverId | string | string | Unique driver slug, e.g. `max_verstappen` | No | **Use as driver key** |
| Driver.code | string | string | 3-letter abbreviation, e.g. `VER` | No | Matches FastF1 `Driver` (to verify across drivers) |
| Driver.permanentNumber | string | int | Driver's permanent number | Possible | **Verified unreliable: returned 3 for Verstappen, expected 33. Do not use as a key.** |
| number | string | int | Car number used in that race | No | Differs from permanentNumber (e.g. champion runs 1) |
| Constructor.constructorId | string | string | Team slug, e.g. `red_bull` | No | Verified |
| grid | string | int | Starting grid position | No | `0` = pit lane start (Expected, confirm) |
| position | string | int | Finishing position | No | Verified: cast needed |
| points | string | **float** | Points scored | No | **Fractional points possible, never cast to int** |
| status | string | string | `Finished`, `+1 Lap`, or retirement reason | No | Verified |
| FastestLap | object | flattened | Fastest lap info (rank, lap, time) | **Yes** | Not every driver has one: handle missing |
| FastestLap.AverageSpeed.speed | string | float | Average speed on fastest lap | Yes | Nested two levels deep |
| Time.millis | string | int | Race time in ms | Yes | Only for drivers on the lead lap or finishers |

### Pagination (verified)
- Response metadata: `limit`, `offset`, `total`.
- Default `limit` is 30. A season of results (total 479) is truncated without paging.
- Pages needed = ceil(total / limit). Example: total 1,129, limit 100 gives 12 requests, last offset 1100.
- Loop rule: request until `offset >= total`. Sleep ~0.5s between calls.

---

## 4. FastF1: `session.laps`

Verified present: LapTime, Sector1Time, Sector2Time, Sector3Time, Compound, TyreLife, Stint, PitInTime, PitOutTime, IsAccurate, Deleted, TrackStatus, LapStartTime, Driver, LapNumber.

| Field | Type | Meaning | Nulls? | Notes |
|---|---|---|---|---|
| Driver | string | 3-letter code (`VER`) | No | Join key to Jolpica `Driver.code` |
| LapNumber | float | Lap within the race | No | Cast to int |
| LapTime | timedelta | Total lap time | Yes | Convert with `.dt.total_seconds()` to float seconds. Bahrain 2024: only 1 null (lap 31). Null patterns vary per race |
| Sector1Time / 2 / 3 | timedelta | Sector times | Yes | Convert to float seconds. Sum approximates LapTime, a leakage risk in Experiment B |
| Compound | string | SOFT / MEDIUM / HARD / INTERMEDIATE / WET | Possible | Standardise case; check unknown values |
| TyreLife | float | Laps completed on this tyre set | Possible | Includes laps on tyres used before the race |
| Stint | float | Stint counter per driver | Possible | Cast to int |
| PitInTime | timedelta | Time of pit entry | **Yes, by design** | Null = "not applicable" (no pit this lap), not missing data |
| PitOutTime | timedelta | Time of pit exit | **Yes, by design** | Same as above |
| LapStartTime | timedelta | Session time when lap began | Possible | **Chosen key for as-of join to weather** |
| IsAccurate | bool | Timing flagged as reliable | No | Bahrain 2024: 105 of 1,129 laps are False |
| Deleted | bool | Lap time deleted by stewards | Possible | Bahrain 2024: 0 deleted (a valid result). Use `fillna(False)` before summing |
| TrackStatus | string | Concatenated flag codes during the lap | No | **Multi-code string, e.g. `"12"`. Equality checks miss laps.** `1` clear, `2` yellow, `4` safety car, `6`/`7` VSC (confirm in FastF1 docs). Use `contains`, not `==`, for SC detection |

---

## 5. FastF1: `session.weather_data`

| Field | Type | Meaning | Notes |
|---|---|---|---|
| Time | timedelta | Session time of the reading | Roughly 1 reading per minute (**record exact interval from `Time.diff().describe()`**) |
| AirTemp | float | Air temperature, °C | Regression feature |
| TrackTemp | float | Track surface temperature, °C | Regression feature |
| Humidity, Pressure, WindSpeed, WindDirection | float | Other conditions | Expected |
| Rainfall | bool | Rain flag | Expected, relevant for wet races |

**Join rule:** backward as-of join, each lap gets the latest weather reading at or before `LapStartTime`.

---

## 6. FastF1: telemetry (merged via `get_telemetry()`)

Verified columns: Date, SessionTime, DriverAhead, DistanceToDriverAhead, Time, RPM, Speed, nGear, Throttle, Brake, DRS, Source, Distance, RelativeDistance, Status, X, Y, Z.

| Field | Type | Meaning | Notes |
|---|---|---|---|
| Time | timedelta | Time since start of the lap | Resets each lap |
| SessionTime | timedelta | Time since session start | Use for alignment |
| Speed | float | km/h | |
| RPM | float | Engine revs | |
| nGear | int | Gear | |
| Throttle | float | 0 to 100 % | |
| Brake | **bool** | On/off only | **Not a pressure value: limits braking analysis** |
| DRS | int | DRS state code | Decode before use |
| Source | string | `car`, `pos` or `interpolation` | Shows the merge of two raw streams |
| X, Y, Z | float | Track position | |

**Sampling:** uneven (observed gaps of about 154 ms then 78 ms). Do not assume a fixed rate.

---

## 7. Identifier mapping

| Concept | FastF1 | Jolpica | Canonical key |
|---|---|---|---|
| Driver | `Driver` (`VER`) | `Driver.driverId` (`max_verstappen`), `Driver.code` (`VER`) | `driver_id` (Jolpica slug), with `driver_code` as the bridge |
| Race | season + event name | season + round | (season, round) |
| Circuit | event/location name (to inspect) | `circuitId` | `circuit_id`. Mapping table likely needed |

---

## 8. Data quality findings

| # | Finding | Evidence | Decision |
|---|---|---|---|
| 1 | Jolpica `permanentNumber` wrong for Verstappen | Returned 3, expected 33 | Never key on car numbers; use `driverId` |
| 2 | API returns numbers as strings | `position`, `points`, `grid` | Cast in Silver |
| 3 | Points can be fractional | Domain knowledge | Use float |
| 4 | Pagination silently truncates | limit 30 vs total 479 | Ingestion loops over offset |
| 5 | `TrackStatus` holds several codes | e.g. `"12"` | Use `contains`, not `==` |
| 6 | `.count()` vs `.sum()` on booleans | Got 1129 instead of true count | Use `.sum()` for boolean counts |
| 7 | Null `LapTime` rare in Bahrain | 1 null (lap 31) | Don't hard-code null assumptions across races |
| 8 | Weather and laps differ in grain | ~1/min vs per driver per lap | As-of join on `LapStartTime` |
| 9 | Pit columns null by design | Null when no pit event | Treat as "not applicable", not missing |
| 10 | Monaco 2024 session fails with F1 account authentication error | Bahrain loaded without credentials | Unresolved. Investigate traceback and FastF1 version |

---

## 9. Misleading-lap rules (candidate Silver filters)

Exclude or flag laps that are: in-laps, out-laps, `IsAccurate == False`, `Deleted`, under safety car/VSC/red flag, or lap 1. Fuel load, traffic and weather change remain uncontrolled effects (handle in modelling).

---

## 10. Load performance and scale

| Session | Laps-only load | Cached reload | Cache size | Telemetry rows |
|---|---|---|---|---|
| Bahrain 2024 R | 7.4 s | 4.3 s | ~102 MB (with telemetry) | 703 per lap, 696,380 raw car rows, est. ~790k merged |
| Monaco 2024 R | not loaded (auth error) | | | |

| Bahrain 2024 R lap audit | Count |
|---|---|
| Total laps | 1,129 |
| Deleted | 0 |
| IsAccurate == False | 105 |
| TrackStatus != "1" | **re-run to confirm** (earlier attempt gave 42) |
| Laps containing SC (`4`) | 0 |
| Null LapTime | 1 (lap 31) |

**Projections:** 4 races ≈ 3M telemetry rows and ~400 MB cache. 72 races ≈ 7 GB cache.