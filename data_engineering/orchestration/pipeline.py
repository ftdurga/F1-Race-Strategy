import subprocess
import sys

from prefect import flow, task, get_run_logger


def run_script(path: str):
    logger = get_run_logger()
    logger.info("Running %s", path)
    result = subprocess.run([sys.executable, path], capture_output=True, text=True)
    if result.returncode != 0:
        logger.error(result.stderr[-2000:])
        raise RuntimeError(f"{path} failed")
    logger.info("Finished %s", path)


# Network-dependent steps get retries; local steps do not need them
@task(retries=3, retry_delay_seconds=30)
def ingest_jolpica():
    run_script("data_engineering/ingestion/jolpica.py")


@task(retries=3, retry_delay_seconds=30)
def ingest_fastf1_laps():
    run_script("data_engineering/ingestion/fastf1_laps.py")


@task(retries=3, retry_delay_seconds=30)
def ingest_fastf1_telemetry():
    run_script("data_engineering/ingestion/fastf1_telemetry.py")


@task
def silver_results():
    run_script("data_engineering/spark/explore_results.py")


@task
def silver_weather():
    run_script("data_engineering/spark/silver_weather.py")


@task
def silver_laps():
    run_script("data_engineering/spark/silver_laps.py")


@task
def silver_telemetry():
    run_script("data_engineering/spark/silver_telemetry.py")


@task
def gold_dbt():
    logger = get_run_logger()
    for cmd in (["dbt", "run"], ["dbt", "test"]):
        r = subprocess.run(cmd, cwd="data_engineering/dbt", capture_output=True, text=True)
        if r.returncode != 0:
            logger.error(r.stdout[-2000:])
            raise RuntimeError(f"{' '.join(cmd)} failed")
        logger.info("%s passed", " ".join(cmd))


@flow(name="f1-pipeline", log_prints=True)
def f1_pipeline():
    # Bronze: ingestion (jolpica and fastf1 are independent)
    a = ingest_jolpica.submit()
    b = ingest_fastf1_laps.submit()
    c = ingest_fastf1_telemetry.submit()

    # Silver: wait for Bronze, then build in dependency order
    r = silver_results.submit(wait_for=[a])
    w = silver_weather.submit(wait_for=[b])
    l = silver_laps.submit(wait_for=[r, w, b])
    t = silver_telemetry.submit(wait_for=[l, c])

    # Gold: wait for Silver
    gold_dbt(wait_for=[l, t])


if __name__ == "__main__":
    f1_pipeline()