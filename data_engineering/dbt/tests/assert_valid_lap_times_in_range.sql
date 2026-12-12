select *
from {{ ref('fact_lap') }}
where is_valid_for_model
  and lap_time_seconds not between 50 and 200