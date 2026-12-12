select season, round, driver_id, lap_number, count(*) as n
from {{ ref('fact_lap') }}
group by season, round, driver_id, lap_number
having count(*) > 1