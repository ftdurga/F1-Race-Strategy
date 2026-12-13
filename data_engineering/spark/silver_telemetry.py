from pyspark.sql import Window
from pyspark.sql import functions as F
from data_engineering.spark.spark_session import get_spark

KEYS = ["season", "round", "driver"]


def to_seconds(df, col="SessionTime"):
    """SessionTime unit differs by round (ns in some, us in others).
    A session lasts well under 1e11 us, so a max above 1e11 means nanoseconds."""
    ranges = df.groupBy("round").agg(F.max(col).alias("mx"))
    df = df.join(ranges, "round")
    return df.withColumn(
        "t",
        F.when(F.col("mx") > 1e11, F.col(col) / 1e9).otherwise(F.col(col) / 1e6),
    ).drop("mx")


def build_silver_telemetry(spark):
    car_raw = spark.read.parquet("storage/bronze/fastf1/car_data")
    pos_raw = spark.read.parquet("storage/bronze/fastf1/pos_data")

    car = to_seconds(car_raw).select(
        *KEYS,
        "t",
        F.col("Speed").alias("speed_kph"),
        F.col("RPM").alias("rpm"),
        F.col("nGear").alias("gear"),
        F.col("Throttle").alias("throttle_pct"),
        F.col("Brake").alias("brake_on"),
        F.col("DRS").alias("drs"),
        F.lit(None).cast("double").alias("x"),
        F.lit(None).cast("double").alias("y"),
        F.lit(None).cast("double").alias("z"),
        F.lit(None).cast("int").alias("lap_number"),
        F.lit(1).alias("is_car_row"),
    )

    pos = to_seconds(pos_raw).select(
        *KEYS,
        "t",
        F.lit(None).cast("double").alias("speed_kph"),
        F.lit(None).cast("double").alias("rpm"),
        F.lit(None).cast("int").alias("gear"),
        F.lit(None).cast("double").alias("throttle_pct"),
        F.lit(None).cast("boolean").alias("brake_on"),
        F.lit(None).cast("int").alias("drs"),
        F.col("X").cast("double").alias("x"),
        F.col("Y").cast("double").alias("y"),
        F.col("Z").cast("double").alias("z"),
        F.lit(None).cast("int").alias("lap_number"),
        F.lit(0).alias("is_car_row"),
    )

    laps = (
        spark.read.parquet("storage/silver/laps")
        .filter(F.col("lap_start_seconds").isNotNull())
        .select(
            "season", "round", F.col("driver_code").alias("driver"),
            F.col("lap_start_seconds").alias("t"),
            F.lit(None).cast("double").alias("speed_kph"),
            F.lit(None).cast("double").alias("rpm"),
            F.lit(None).cast("int").alias("gear"),
            F.lit(None).cast("double").alias("throttle_pct"),
            F.lit(None).cast("boolean").alias("brake_on"),
            F.lit(None).cast("int").alias("drs"),
            F.lit(None).cast("double").alias("x"),
            F.lit(None).cast("double").alias("y"),
            F.lit(None).cast("double").alias("z"),
            F.col("lap_number").cast("int"),
            F.lit(0).alias("is_car_row"),
        )
    )

    stacked = car.unionByName(pos).unionByName(laps)

    # Latest non-null value at or before each row, per driver per race
    w = (
        Window.partitionBy(*KEYS)
        .orderBy("t")
        .rowsBetween(Window.unboundedPreceding, Window.currentRow)
    )
    filled = (
        stacked
        .withColumn("x", F.last("x", ignorenulls=True).over(w))
        .withColumn("y", F.last("y", ignorenulls=True).over(w))
        .withColumn("z", F.last("z", ignorenulls=True).over(w))
        .withColumn("lap_number", F.last("lap_number", ignorenulls=True).over(w))
    )

    return (
        filled.filter(F.col("is_car_row") == 1)
        .drop("is_car_row")
        .withColumnRenamed("driver", "driver_code")
        .withColumnRenamed("t", "session_seconds")
    )


if __name__ == "__main__":
    spark = get_spark()
    out = build_silver_telemetry(spark)
    out.orderBy("season", "round", "driver_code", "session_seconds").show(5)

    car_rows = spark.read.parquet("storage/bronze/fastf1/car_data").count()
    total = out.count()
    assert total == car_rows, f"row count changed: {total} vs {car_rows}"

    # Validate per round, not globally (a global max hid the unit bug)
    bad = (
        out.groupBy("round").agg(F.max("session_seconds").alias("mx"))
        .filter(~F.col("mx").between(3000, 20000)).count()
    )
    assert bad == 0, "some round has implausible session seconds (unit error?)"

    null_share = out.filter(F.col("lap_number").isNull()).count() / total
    assert null_share < 0.5, f"{null_share:.0%} of rows have no lap_number"

    out.groupBy("round").agg(
        F.count("*").alias("rows"),
        F.sum(F.col("lap_number").isNull().cast("int")).alias("null_laps"),
    ).orderBy("round").show()

    out.write.mode("overwrite").partitionBy("season", "round").parquet(
        "storage/silver/telemetry"
    )
    print("Silver telemetry written:", total, "rows")
    spark.stop()