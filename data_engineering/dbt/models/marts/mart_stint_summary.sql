select
    season,
    round,
    driver_id,
    stint,
    min(compound)                                    as compound,
    count(*)                                         as laps,
    min(tyre_age)                                    as start_tyre_age,
    max(tyre_age)                                    as end_tyre_age,
    round(avg(lap_time_seconds), 3)                  as avg_lap_seconds,
    round(stddev(lap_time_seconds), 3)               as lap_time_stddev,
    round(regr_slope(lap_time_seconds, tyre_age), 4) as degradation_s_per_lap
from {{ ref('fact_lap') }}
where is_valid_for_model
group by season, round, driver_id, stint
having count(*) >= 5