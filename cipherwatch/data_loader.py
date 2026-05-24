"""
Data loading and preprocessing utility for CIC-IDS2017 CSV files.
"""

import argparse
import glob
import os

import joblib
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler


def load_data(folder_path):
    """
    Load and preprocess all CSV files from a folder.

    Steps:
    1) Load all CSVs and concatenate.
    2) Strip whitespace from column names.
    3) Replace inf/-inf with NaN, then drop those rows.
    4) Drop any remaining NaN rows.
    5) Split Label as y (string) and numeric features as X.
    6) Normalize X with StandardScaler and save scaler.pkl.

    Args:
        folder_path (str): Path containing CIC-IDS2017 CSV files.

    Returns:
        tuple: (X_scaled, y, feature_names)
            - X_scaled (np.ndarray): Scaled feature matrix.
            - y (pd.Series): Label column as strings.
            - feature_names (list[str]): Feature column names.
    """
    pattern = os.path.join(folder_path, "*.csv")
    csv_files = glob.glob(pattern)
    if not csv_files:
        raise FileNotFoundError(f"No CSV files found in folder: {folder_path}")

    frames = [pd.read_csv(file_path, low_memory=False) for file_path in csv_files]
    df = pd.concat(frames, ignore_index=True)

    total_rows_loaded = len(df)

    df.columns = df.columns.str.strip()

    if "Label" not in df.columns:
        raise KeyError("Expected 'Label' column was not found after stripping column names.")

    df = df.replace([np.inf, -np.inf], np.nan)
    rows_after_inf_nan_drop = len(df.dropna())
    rows_dropped_due_to_inf_nan = total_rows_loaded - rows_after_inf_nan_drop
    df = df.dropna()

    y = df["Label"].astype(str)

    X = df.drop(columns=["Label"]).select_dtypes(include=[np.number])
    feature_names = X.columns.tolist()
    if not feature_names:
        raise ValueError("No numeric feature columns found after preprocessing.")

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    joblib.dump(scaler, "scaler.pkl")

    print("=== CipherWatch Data Summary ===")
    print(f"Total rows loaded: {total_rows_loaded}")
    print(f"Rows dropped due to inf/NaN: {rows_dropped_due_to_inf_nan}")
    print(f"Number of features: {len(feature_names)}")
    print("Class distribution:")
    print(y.value_counts())

    return X_scaled, y, feature_names


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Load and preprocess CIC-IDS2017 CSV data.")
    parser.add_argument(
        "--folder",
        type=str,
        required=True,
        help="Path to folder containing CSV files (e.g., ./data)",
    )
    args = parser.parse_args()

    X_scaled, y, feature_names = load_data(args.folder)
    print(f"X_scaled shape: {X_scaled.shape}")
    print(f"y shape: {y.shape}")
    print(f"Feature count: {len(feature_names)}")
