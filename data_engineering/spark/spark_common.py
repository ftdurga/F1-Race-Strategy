from pyspark.sql import SparkSession

# Create session
def get_spark(app_name="f1-pipeline"):
    return (
        SparkSession.builder
        .appName(app_name)
        .master("local[*]")
        .config("spark.sql.shuffle.partitions", "8")
        .getOrCreate()
    )