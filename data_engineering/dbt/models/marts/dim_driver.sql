select distinct
    driver_id,
    driver_code
from {{ ref('stg_results') }}