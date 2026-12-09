from pyspark.sql import functions as F
from data_engineering.spark.spark_session import get_spark


def build_silver_weather(spark):
    w = spark.read.parquet("storage/bronze/fastf1/weather")
    return w.select(
        "season", "round",
        (F.col("Time") / 1_000_000_000).alias("weather_time_seconds"),
        F.col("AirTemp").alias("air_temp_c"),
        F.col("TrackTemp").alias("track_temp_c"),
        F.col("Humidity").alias("humidity_pct"),
        F.col("WindSpeed").alias("wind_speed"),
        F.col("Rainfall").alias("is_raining")
    )


if __name__ == "__main__":
    spark = get_spark()
    out = build_silver_weather(spark)
    out.show(5)
    out.write.mode("overwrite").parquet("storage/silver/weather")
    spark.stop()