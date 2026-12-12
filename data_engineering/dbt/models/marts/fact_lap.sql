select
    l.season,
    l.round,
    d.driver_id,
    l.lap_number,
    l.stint,
    l.compound,
    l.tyre_age,
    l.lap_time_seconds,
    l.sector1_seconds,
    l.sector2_seconds,
    l.sector3_seconds,
    l.track_temp_c,
    l.air_temp_c,
    l.is_raining,
    l.is_valid_for_model
from {{ ref('stg_laps') }} l
join {{ ref('dim_driver') }} d using (driver_code)