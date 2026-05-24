"""
CipherWatch CLI entrypoint.

Run:
  python cli.py train --folder ./data
  python cli.py analyze --results ./results.csv
"""

import click
import pandas as pd
from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from rich.text import Text

import explain
import train_model


console = Console()


@click.group(help="CipherWatch — ML-based anomaly detection for encrypted traffic using flow metadata.")
def cipherwatch():
    pass


@cipherwatch.command(
    "train",
    help=(
        "Train an Isolation Forest on BENIGN flows (sampled for speed), "
        "save model/scaler artifacts, and write a scored results.csv sample."
    ),
)
@click.option(
    "--folder",
    default="./data",
    show_default=True,
    type=click.Path(exists=True, file_okay=False, dir_okay=True),
    help="Folder containing CIC-IDS2017 MachineLearningCSV files.",
)
def train_cmd(folder):
    train_model.train(folder=folder, model_path="model.pkl", results_path="results.csv")

    console.print("\n[bold green]Saved:[/bold green] model.pkl, scaler.pkl, results.csv")


@cipherwatch.command(
    "analyze",
    help=(
        "Analyze a scored results.csv, explain the most suspicious anomalies with SHAP, "
        "and display human-readable reasons."
    ),
)
@click.option(
    "--results",
    "results_path",
    default="./results.csv",
    show_default=True,
    type=click.Path(exists=True, file_okay=True, dir_okay=False),
    help="Path to results.csv produced by the train command.",
)
def analyze_cmd(results_path):
    explanations, top_df, _feature_names = explain.explain_anomalies(
        results_path=results_path,
        model_path="model.pkl",
        scaler_path="scaler.pkl",
        top_n=20,
        top_k_features=3,
        save_json_path="explanations.json",
        print_output=False,
    )

    df_results = pd.read_csv(results_path)
    total_analyzed = len(df_results)
    total_anomalies = int((df_results["is_anomaly"] == True).sum()) if "is_anomaly" in df_results.columns else 0
    attack_types = sorted(
        set(
            df_results.loc[
                df_results["Label"].astype(str).str.upper() != "BENIGN",
                "Label",
            ].astype(str)
        )
    )

    for item in explanations:
        header = Text("⚠  ANOMALY DETECTED", style="bold yellow")
        lines = [
            f"Flow #{item['index']}   Label: {item['label']}",
            f"Anomaly Score: {item['anomaly_score']:.3f}",
        ]

        t = Table.grid(padding=(0, 1))
        t.add_column(justify="left", no_wrap=True)
        t.add_column(justify="right")
        for f in item["top_features"]:
            t.add_row(f"→ {f['name']}", f"{f['value']}")

        body = "\n".join(lines)
        console.print(Panel.fit(body, title=header, border_style="yellow"))
        console.print(Text("Why flagged:", style="bold"))
        console.print(t)
        console.print()

    summary_lines = [
        f"Total flows analyzed: {total_analyzed}",
        f"Total anomalies: {total_anomalies}",
        f"Attack types found: {', '.join(attack_types) if attack_types else 'None'}",
        "Saved: explanations.json",
    ]
    console.print(Panel.fit("\n".join(summary_lines), title="[bold cyan]Summary[/bold cyan]", border_style="cyan"))


if __name__ == "__main__":
    cipherwatch()

