"""
Train Isolation Forest on BENIGN traffic and evaluate on full dataset.
"""

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from data_loader import load_data


def train(folder="./data", model_path="model.pkl", results_path="results.csv"):
    """
    Train Isolation Forest on sampled BENIGN flows and score a sample of flows.

    Args:
        folder (str): Folder containing CIC-IDS2017 CSVs.
        model_path (str): Where to save the trained model.
        results_path (str): Where to save scored results CSV.

    Returns:
        pd.DataFrame: Sampled evaluation dataframe with anomaly outputs.
    """
    print("Loading data...")
    X_scaled, y, feature_names = load_data(folder)

    benign_mask = y.astype(str).str.upper() == "BENIGN"
    X_benign = X_scaled[benign_mask.values]
    if X_benign.shape[0] == 0:
        raise ValueError("No BENIGN rows found. Cannot train Isolation Forest on normal traffic.")

    if len(X_benign) < 50000:
        X_benign_sample = X_benign
    else:
        X_benign_sample = X_benign[np.random.choice(len(X_benign), 50000, replace=False)]

    print("Training on 50,000 benign samples...")
    model = IsolationForest(
        n_estimators=100,
        contamination=0.01,
        random_state=42,
    )
    model.fit(X_benign_sample)

    joblib.dump(model, model_path)

    print("Scoring flows...")

    df_eval = pd.DataFrame(X_scaled, columns=feature_names).copy()
    df_eval["Label"] = y.reset_index(drop=True)

    df_sample = df_eval.sample(n=100000, random_state=42)

    X_eval = df_sample[feature_names].values
    y_eval = df_sample["Label"].values

    scores = model.decision_function(X_eval)
    predictions = model.predict(X_eval)  # -1 = anomaly, 1 = normal

    df_sample = df_sample.copy()
    df_sample["anomaly_score"] = scores
    df_sample["is_anomaly"] = predictions == -1

    print("Saving results...")
    df_sample.to_csv(results_path, index=False)

    flagged = df_sample[df_sample["is_anomaly"] == True]
    print(f"\nTotal scored: {len(df_sample)}")
    print(f"Flagged as anomaly: {len(flagged)}")
    print(f"Actual attacks in flagged: {(flagged['Label'] != 'BENIGN').sum()}")
    print("\nDetection rate per attack type:")
    for label in df_sample["Label"].unique():
        if label == "BENIGN":
            continue
        subset = df_sample[df_sample["Label"] == label]
        if len(subset) == 0:
            continue
        caught = subset["is_anomaly"].sum()
        print(f"  {label}: {caught}/{len(subset)} ({100 * caught / len(subset):.1f}%)")

    return df_sample


def main():
    train(folder="./data", model_path="model.pkl", results_path="results.csv")


if __name__ == "__main__":
    main()
