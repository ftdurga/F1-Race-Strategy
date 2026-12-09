from pyspark.sql import Window
from pyspark.sql import functions as F
from data_engineering.spark.spark_session import get_spark
from data_engineering.spark.silver_mappings import (
    build_driver_mapping,
    build_circuit_mapping,
)

US = 1_000_000  # laps durations are microseconds


def build_silver_laps(spark):
    laps = spark.read.parquet("storage/bronze/fastf1/laps")
    ts = F.col("TrackStatus")

    base = laps.select(
        "season", "round",
        F.col("Driver").alias("driver_code"),
        F.col("LapNumber").cast("int").alias("lap_number"),
        F.col("Stint").cast("int").alias("stint"),
        (F.col("LapTime") / US).alias("lap_time_seconds"),
        (F.col("Sector1Time") / US).alias("sector1_seconds"),
        (F.col("Sector2Time") / US).alias("sector2_seconds"),
        (F.col("Sector3Time") / US).alias("sector3_seconds"),
        (F.col("LapStartTime") / US).alias("lap_start_seconds"),
        F.col("Compound").alias("compound"),
        F.col("TyreLife").alias("tyre_age"),
        F.col("TrackStatus").alias("track_status"),
        F.col("IsAccurate").alias("is_accurate"),
        F.col("PitInTime").isNotNull().alias("is_in_lap"),
        F.col("PitOutTime").isNotNull().alias("is_out_lap"),
        ts.rlike("[4567]").alias("is_disrupted_lap"),
    )
    
    return base.withColumn(
        "is_valid_for_model",
        (F.col("lap_time_seconds").isNotNull())
        & (F.col("is_accurate"))
        & (~F.col("is_in_lap"))
        & (~F.col("is_out_lap"))
        & (~F.col("is_disrupted_lap"))
        & (F.col("lap_number") > 1),
    )


def add_weather(laps, weather):
    joined = laps.join(
        weather,
        (laps["season"] == weather["season"])
        & (laps["round"] == weather["round"])
        & (weather["weather_time_seconds"] <= laps["lap_start_seconds"]),
        "left",
    )
    w = Window.partitionBy(
        laps["season"], laps["round"], "driver_code", "lap_number"
    ).orderBy(F.col("weather_time_seconds").desc())

    return (
        joined
        .withColumn("rn", F.row_number().over(w))
        .filter(F.col("rn") == 1)
        .drop("rn")
        .drop(weather["season"], weather["round"])
    )
    

def add_context(laps_w, spark):
    drivers = build_driver_mapping(spark)
    circuits = build_circuit_mapping(spark)

    return (
        laps_w
        .join(drivers, "driver_code", "left")
        .join(circuits, ["season", "round"], "left")
    )
    
    

if __name__ == "__main__":
    spark = get_spark()

    laps = build_silver_laps(spark)
    weather = spark.read.parquet("storage/silver/weather")

    laps_w = add_weather(laps, weather)
    print("after weather:", laps_w.count())

    final = add_context(laps_w, spark)
    print("after context:", final.count())   # must still be 4334

    print("null driver_id:", final.filter(F.col("driver_id").isNull()).count())
    print("null circuit_id:", final.filter(F.col("circuit_id").isNull()).count())
    print("null track_temp_c:", final.filter(F.col("track_temp_c").isNull()).count())
    final.groupBy("is_valid_for_model").count().show()
    
    # Validation: fail loudly if something is wrong
    total = final.count()
    assert total == 4334, f"unexpected row count: {total}"

    dupes = (
        final.groupBy("season", "round", "driver_code", "lap_number")
        .count().filter(F.col("count") > 1).count()
    )
    assert dupes == 0, f"{dupes} duplicate lap keys"

    assert final.filter(F.col("driver_id").isNull()).count() == 0
    assert final.filter(F.col("circuit_id").isNull()).count() == 0

    bad_units = final.filter(
        F.col("is_valid_for_model")
        & ~F.col("lap_time_seconds").between(50, 200)
    ).count()
    assert bad_units == 0, f"{bad_units} valid laps outside 50-200 s"

    (
        final.write.mode("overwrite")
        .partitionBy("season", "round")
        .parquet("storage/silver/laps")
    )
    print("Silver laps written, all checks passed")
    
    spark.stop()