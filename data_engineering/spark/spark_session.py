from .spark_common import get_spark

if __name__ == "__main__":
    spark = get_spark()
    print("Spark version:", spark.version)

    data = spark.createDataFrame([("VER", 25), ("RUS", 18), ("LEC", 15)],["driver", "points"])
    data.show()
    data.printSchema()
    
    spark.stop()