from data_engineering.spark.spark_session import get_spark

spark = get_spark()

laps = spark.read.parquet("storage/bronze/fastf1/laps")

laps.printSchema()
print(laps.count())
# laps["season", "round", "Driver", "LapNumber", "LapTime"].head(5)
laps.select("season", "round", "Driver", "LapNumber", "LapTime").show(5)

laps.select((laps["LapTime"] / 1_000_000).alias("lap_seconds")).show(5)

spark.stop()