from pyspark.sql import functions as F
from data_engineering.spark.spark_session import get_spark

spark = get_spark()

raw = (
    spark.read
    .option("multiLine", True)
    .json("storage/bronze/jolpica/results")
)
raw.printSchema()

races = raw.select(
    "season", "round",   # partition columns
    F.explode("MRData.RaceTable.Races").alias("race"),
)

results = races.select(
    "season", "round",
    F.explode("race.Results").alias("r"),
)

flat = results.select(
    "season", "round",
    F.col("r.Driver.driverId").alias("driver_id"),
    F.col("r.Driver.code").alias("driver_code"),
    F.col("r.Constructor.constructorId").alias("constructor_id"),
    F.col("r.grid").cast("int").alias("grid"),
    F.col("r.position").cast("int").alias("finish_position"),
    F.col("r.points").cast("double").alias("points"),
    F.col("r.status").alias("status"),
)

flat.show(5)
flat.filter(F.col("status") == "Did not start").show()
flat.filter(F.col("grid") == 0).show()

flat.printSchema()
print(flat.count())


flat.write.mode("overwrite").partitionBy("season", "round").parquet("storage/silver/results")

back = spark.read.parquet("storage/silver/results")
back.printSchema()
print(back.count())