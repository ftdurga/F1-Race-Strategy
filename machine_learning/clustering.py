import duckdb
import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

con = duckdb.connect("storage/gold/f1.duckdb", read_only=True)
df = con.sql("select * from mart_stint_summary").df()
FEATURES = ["laps", "avg_lap_seconds", "lap_time_stddev",
            "degradation_s_per_lap", "start_tyre_age"]
df = df.dropna(subset=FEATURES)
print("stints:", len(df))

# Lap times differ by circuit, so use pace relative to the race average
df["pace_vs_race"] = df["avg_lap_seconds"] - df.groupby("round")["avg_lap_seconds"].transform("mean")
FEATURES = ["laps", "pace_vs_race", "lap_time_stddev",
            "degradation_s_per_lap", "start_tyre_age"]

scaler = StandardScaler()
X = scaler.fit_transform(df[FEATURES])

# Elbow + silhouette
inertia, sil = {}, {}
for k in range(2, 8):
    km = KMeans(n_clusters=k, n_init=10, random_state=42).fit(X)
    inertia[k] = km.inertia_
    sil[k] = silhouette_score(X, km.labels_)
print("inertia:", {k: round(v, 1) for k, v in inertia.items()})
print("silhouette:", {k: round(v, 3) for k, v in sil.items()})

best_k = max(sil, key=sil.get)
print("chosen k (best silhouette):", best_k)
km = KMeans(n_clusters=best_k, n_init=10, random_state=42).fit(X)
df["cluster"] = km.labels_

print(df.groupby("cluster")[FEATURES].mean().round(3))
print(df["cluster"].value_counts().sort_index())

# PCA plot
pca = PCA(n_components=2)
pts = pca.fit_transform(X)
plt.figure(figsize=(7, 5))
plt.scatter(pts[:, 0], pts[:, 1], c=df["cluster"], cmap="viridis", s=25)
plt.xlabel(f"PC1 ({pca.explained_variance_ratio_[0]:.0%})")
plt.ylabel(f"PC2 ({pca.explained_variance_ratio_[1]:.0%})")
plt.title("Stint clusters (PCA)")
plt.savefig("machine_learning/artifacts/clusters_pca.png", dpi=120, bbox_inches="tight")

df.assign(pc1=pts[:, 0], pc2=pts[:, 1]).to_csv(
    "machine_learning/artifacts/stint_clusters.csv", index=False)
joblib.dump({"scaler": scaler, "kmeans": km, "features": FEATURES},
            "machine_learning/artifacts/stint_kmeans.joblib")