from pyspark.sql import functions as F
from data_engineering.spark.spark_session import get_spark


def build_driver_mapping(spark):
    results = spark.read.parquet("storage/silver/results")
    return results.select(["driver_id", "driver_code"]).dropDuplicates(["driver_id", "driver_code"])


def build_circuit_mapping(spark):
    # A small hand-written seed table (see below)
    rows = [
        (2024, 1,  "bahrain"),
        (2024, 8,  "monaco"),
        (2024, 12, "silverstone"),
        (2024, 16, "monza"),
    ]
    return spark.createDataFrame(rows, ["season", "round", "circuit_id"])


if __name__ == "__main__":
    spark = get_spark()
    drivers = build_driver_mapping(spark)
    drivers.orderBy("driver_code").show(30)
    print("drivers:", drivers.count())
    
    laps = spark.read.parquet("storage/bronze/fastf1/laps")
    missing = laps.select("Driver").distinct().join(
        drivers, laps["Driver"] == drivers["driver_code"], "left_anti"
    )
    missing.show()

    spark.stop()