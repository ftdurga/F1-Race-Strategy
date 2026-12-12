import duckdb

con = duckdb.connect("storage/gold/f1.duckdb")

queries = {
    "RANK: drivers by average pace per race": """
        select round, driver_id,
               round(avg(lap_time_seconds), 3) as avg_pace,
               rank() over (partition by round order by avg(lap_time_seconds)) as pace_rank
        from fact_lap
        where is_valid_for_model
        group by round, driver_id
        qualify pace_rank <= 3
        order by round, pace_rank
    """,
    "LAG: lap-to-lap change for VER-like driver in round 1": """
        select lap_number, lap_time_seconds,
               round(lap_time_seconds - lag(lap_time_seconds) over (order by lap_number), 3) as delta
        from fact_lap
        where round = 1 and driver_id = 'max_verstappen' and is_valid_for_model
        order by lap_number
        limit 8
    """,
    "Rolling average (3 laps)": """
        select lap_number, lap_time_seconds,
               round(avg(lap_time_seconds) over (
                   order by lap_number rows between 2 preceding and current row), 3) as rolling_3
        from fact_lap
        where round = 1 and driver_id = 'max_verstappen' and is_valid_for_model
        order by lap_number
        limit 8
    """,
    "Conditional aggregation: laps per compound per race": """
        select round,
               sum(case when compound = 'SOFT' then 1 else 0 end)   as soft_laps,
               sum(case when compound = 'MEDIUM' then 1 else 0 end) as medium_laps,
               sum(case when compound = 'HARD' then 1 else 0 end)   as hard_laps
        from fact_lap group by round order by round
    """,
}

for title, sql in queries.items():
    print(f"\n=== {title} ===")
    print(con.sql(sql))