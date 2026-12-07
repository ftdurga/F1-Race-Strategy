import time
from pyspark.sql import functions as F
from data_engineering.spark.spark_session import get_spark

spark = get_spark()
laps = spark.read.parquet("storage/bronze/fastf1/laps")

# Lazy Evaluation: Transformations are evaluated lazily, meaning they are not executed until an action is called.
# The execution plan is recorded, and Spark optimizes the plan before executing it.
t0 = time.time()
plan = (
    laps
    .filter(F.col("round") == 8)
    .withColumn("lap_seconds", F.col("LapTime") / 1_000_000)
    .select("Driver", "LapNumber", "lap_seconds")
)
print(f"Building the plan took {time.time() - t0:.3f}s")

plan.show(5)

t0 = time.time()
plan2 = laps.filter(F.col("round") == 12).select("Driver", "LapNumber")
print(f"Building plan2 took {time.time() - t0:.3f}s")

t0 = time.time()
print(plan2.count())
print(f"count() took {time.time() - t0:.3f}s")

spark.stop()