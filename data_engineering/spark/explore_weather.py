from data_engineering.spark.spark_session import get_spark

spark = get_spark()

weather = spark.read.parquet("storage/bronze/fastf1/weather")

weather.printSchema()
print(weather.count())

weather.select('Time').show(5)
weather.select((weather["Time"] / 1_000_000).alias("weather_seconds")).show(5)

spark.stop()