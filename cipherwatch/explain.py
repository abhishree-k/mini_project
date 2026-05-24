"""
Generate SHAP-based explanations for the most anomalous network flows.
"""

import json

import joblib
import numpy as np
import pandas as pd
import shap


def explain_anomalies(
    results_path="results.csv",
    model_path="model.pkl",
    scaler_path="scaler.pkl",
    top_n=20,
    top_k_features=3,
    save_json_path="explanations.json",
    print_output=True,
):
    """
    Explain the most suspicious anomalous flows using SHAP.

    Returns:
        tuple: (explanations, df_sample, feature_names)
            - explanations: list[dict] for JSON/CLI rendering
            - df_sample: DataFrame used for explanation (top rows)
            - feature_names: list[str] of feature columns
    """
    model = joblib.load(model_path)
    scaler = joblib.load(scaler_path)

    df_results = pd.read_csv(results_path)

    excluded_cols = {"Label", "anomaly_score", "is_anomaly"}
    feature_names = [col for col in df_results.columns if col not in excluded_cols]
    if len(feature_names) == 0:
        raise ValueError(
            "No feature columns found in results.csv. "
            "Expected original features plus Label/anomaly_score/is_anomaly."
        )

    attack_anomalies = df_results[
        (df_results["is_anomaly"] == True) & (df_results["Label"].astype(str).str.upper() != "BENIGN")
    ].copy()

    if len(attack_anomalies) >= top_n:
        top_anomalies = attack_anomalies.nsmallest(top_n, "anomaly_score").copy()
    else:
        all_anomalies = df_results[df_results["is_anomaly"] == True].copy()
        if all_anomalies.empty:
            raise ValueError("No anomalous rows found in results.csv.")
        top_anomalies = all_anomalies.nsmallest(top_n, "anomaly_score").copy()

    X_top = top_anomalies[feature_names].values

    X_top_unscaled = scaler.inverse_transform(X_top)

    explainer = shap.TreeExplainer(model)
    shap_values = explainer.shap_values(X_top)

    if isinstance(shap_values, list):
        shap_values = shap_values[0]
    shap_values = np.asarray(shap_values)

    explanation_records = []

    for row_pos in range(len(top_anomalies)):
        row = top_anomalies.iloc[row_pos]
        row_shap = shap_values[row_pos]
        row_features_unscaled = X_top_unscaled[row_pos]

        k = min(top_k_features, len(feature_names))
        top_idx = np.argsort(np.abs(row_shap))[-k:][::-1]

        if print_output:
            print(
                f"Flow #{row.name}  Label: {row['Label']}  "
                f"Score: {row['anomaly_score']:.6f}"
            )
            print("Why flagged:")

        top_features_payload = []
        for idx in top_idx:
            feature_name = feature_names[idx]
            feature_value = float(row_features_unscaled[idx])
            shap_impact = float(row_shap[idx])
            if print_output:
                print(
                    f"  -> {feature_name}: value={feature_value}  impact={shap_impact:.6f}"
                )
            top_features_payload.append(
                {
                    "name": feature_name,
                    "value": feature_value,
                    "shap_impact": shap_impact,
                }
            )
        if print_output:
            print()

        explanation_records.append(
            {
                "index": int(row.name),
                "label": str(row["Label"]),
                "anomaly_score": float(row["anomaly_score"]),
                "top_features": top_features_payload,
            }
        )

    if save_json_path:
        with open(save_json_path, "w", encoding="utf-8") as f:
            json.dump(explanation_records, f, indent=2)

    return explanation_records, top_anomalies, feature_names


def main():
    explain_anomalies(
        results_path="results.csv",
        model_path="model.pkl",
        scaler_path="scaler.pkl",
        top_n=20,
        top_k_features=3,
        save_json_path="explanations.json",
        print_output=True,
    )


if __name__ == "__main__":
    main()
