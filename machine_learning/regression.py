import duckdb
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

con = duckdb.connect("storage/gold/f1.duckdb", read_only=True)
df = con.sql("""
    select f.round, c.circuit_id, f.lap_number, f.compound, f.tyre_age,
           f.track_temp_c, f.air_temp_c, f.is_raining,
           f.sector1_seconds, f.sector2_seconds, f.sector3_seconds,
           f.lap_time_seconds
    from fact_lap f join dim_circuit c using (season, round)
    where f.is_valid_for_model
""").df()
df["is_raining"] = df["is_raining"].astype(int)
df = df.dropna()
df["race_mean"] = df.groupby("round")["lap_time_seconds"].transform("mean")
df["target"] = df["lap_time_seconds"] - df["race_mean"]
print("rows:", len(df), "by round:", df["round"].value_counts().to_dict())

CAT = ["compound", "circuit_id"]
NUM_A = ["tyre_age", "lap_number", "track_temp_c", "air_temp_c", "is_raining"]
NUM_B = NUM_A + ["sector1_seconds", "sector2_seconds", "sector3_seconds"]


def make(model, num):
    pre = ColumnTransformer(
        [("cat", OneHotEncoder(handle_unknown="ignore"), CAT)],
        remainder="passthrough",
    )
    return Pipeline([("pre", pre), ("model", model)])


def evaluate(name, num, model_factory):
    rows = []
    for test_round in sorted(df["round"].unique()):
        train, test = df[df["round"] != test_round], df[df["round"] == test_round]
        p = make(model_factory(), num)
        cols = CAT + num
        p.fit(train[cols], train["lap_time_seconds"])
        pred = p.predict(test[cols])
        y = test["lap_time_seconds"]
        rows.append({
            "experiment": name, "model": type(model_factory()).__name__,
            "test_round": test_round,
            "MAE": mean_absolute_error(y, pred),
            "RMSE": np.sqrt(mean_squared_error(y, pred)),
            "R2": r2_score(y, pred),
        })
    return rows


results = []
for exp, num in [("A", NUM_A), ("B", NUM_B)]:
    results += evaluate(exp, num, LinearRegression)
    results += evaluate(exp, num, lambda: RandomForestRegressor(
        n_estimators=200, random_state=42, n_jobs=-1))

res = pd.DataFrame(results)
pd.set_option("display.width", 200)
print(res.round(3))
print(res.groupby(["experiment", "model"])[["MAE", "RMSE", "R2"]].mean().round(3))
res.to_csv("machine_learning/artifacts/regression_results.csv", index=False)

# Final model: Experiment A, Random Forest, trained on all rounds
final = make(RandomForestRegressor(n_estimators=200, random_state=42, n_jobs=-1), NUM_A)
final.fit(df[CAT + NUM_A], df["lap_time_seconds"])
joblib.dump(final, "machine_learning/artifacts/lap_time_rf.joblib")

# Feature importance
names = final.named_steps["pre"].get_feature_names_out()
imp = pd.Series(final.named_steps["model"].feature_importances_, index=names)
imp.sort_values(ascending=False).head(10).to_csv(
    "machine_learning/artifacts/feature_importance.csv")
print(imp.sort_values(ascending=False).head(10).round(3))