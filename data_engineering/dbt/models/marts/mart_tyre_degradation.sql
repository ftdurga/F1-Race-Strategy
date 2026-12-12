select
    season,
    round,
    compound,
    count(*)                                         as laps,
    round(avg(lap_time_seconds), 3)                  as avg_lap_seconds,
    round(regr_slope(lap_time_seconds, tyre_age), 4) as degradation_s_per_lap
from {{ ref('fact_lap') }}
where is_valid_for_model
group by season, round, compound
having count(*) >= 10