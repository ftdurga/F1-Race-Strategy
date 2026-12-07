from pyspark.sql import functions as F
from data_engineering.spark.spark_session import get_spark

spark = get_spark()
laps = spark.read.parquet("storage/bronze/fastf1/laps")

# Narrow: each row is judged on its own
narrow = laps.filter(F.col("Compound") == "SOFT").select("Driver", "LapNumber")

# Wide: all laps of one driver must meet in one place
wide = laps.groupBy("Driver").agg(F.count("*").alias("laps"))

print("===== NARROW =====")
# prints the physical plan
narrow.explain()

print("===== WIDE =====")
wide.explain()

wide.show(25)

spark.stop()