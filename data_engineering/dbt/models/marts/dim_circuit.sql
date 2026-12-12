select distinct
    season,
    round,
    circuit_id,
    case round
        when 1  then 'Bahrain Grand Prix'
        when 8  then 'Monaco Grand Prix'
        when 12 then 'British Grand Prix'
        when 16 then 'Italian Grand Prix'
    end as race_name
from {{ ref('stg_laps') }}