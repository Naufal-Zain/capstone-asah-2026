"""Reproduksi eksperimen hyperparameter tuning & rekayasa fitur (README Pemodelan).

Skrip ini memakai data dan fungsi dari `scripts/train_model.py`, lalu mencetak
tabel markdown yang sama dengan tabel di README:

  1. Baseline MA-7 + Linear Regression + Random Forest + Gradient Boosting default.
  2. GridSearchCV (TimeSeriesSplit 5, MAE) untuk Random Forest & Gradient Boosting.
  3. Varian fitur Linear Regression (ma7, lag2, lag14, log-target).

Contoh:
    python -m scripts.experiment_tuning
    python -m scripts.experiment_tuning --csv-dir "C:/laragon/.../database/data"

Catatan: tuning hanya memakai data latih; data uji 49 hari hanya dievaluasi sekali.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import GridSearchCV, TimeSeriesSplit

from scripts import train_model as tm

BASE_FEATURES = list(tm.FEATURE_COLS)
TARGET = tm.TARGET_COL


def muat_harian(csv_dir: str) -> pd.DataFrame:
    if csv_dir:
        folder = Path(csv_dir)
    else:
        folder = next((p for p in tm.CSV_KANDIDAT if (p / "tbl_transaksi_header.csv").exists()), None)
        if folder is None:
            raise SystemExit("Folder CSV tidak ditemukan; isi --csv-dir.")
    header, _ = tm.baca_csv(folder)
    harian = tm.siapkan_harian(header)

    # Fitur tambahan yang diuji (sama seperti eksperimen di README).
    harian["omzet_lag2"] = harian["omzet"].shift(2)
    harian["omzet_lag14"] = harian["omzet"].shift(14).fillna(harian["omzet"].shift(7))
    return harian.dropna(
        subset=["omzet_lag1", "omzet_lag3", "omzet_lag7"]
    ).reset_index(drop=True)


def tabel(rows: list[dict], judul: str) -> None:
    print(f"\n{judul}\n")
    print("| Model | MAE (Rp) | RMSE (Rp) | MAPE | R² |")
    print("|---|---:|---:|---:|---:|")
    for r in rows:
        print(
            f"| {r['Model']} | {r['MAE (Rp)']:,.0f} | {r['RMSE (Rp)']:,.0f} "
            f"| {r['MAPE (%)']:.2f}% | {r['R2']:.4f} |"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv-dir", default="", help="Folder berisi tbl_transaksi_*.csv")
    args = parser.parse_args()

    data = muat_harian(args.csv_dir)
    split = int(len(data) * 0.8)
    train, test = data.iloc[:split].copy(), data.iloc[split:].copy()
    X_tr, y_tr = train[BASE_FEATURES], train[TARGET]
    X_te, y_te = test[BASE_FEATURES], test[TARGET]

    print(
        f"Data: {len(data)} hari · latih {len(train)} "
        f"({train['tanggal'].min().date()}–{train['tanggal'].max().date()}) · "
        f"uji {len(test)} ({test['tanggal'].min().date()}–{test['tanggal'].max().date()})"
    )

    rows = [tm.hitung_metrik(y_te, test["omzet_ma7"], "Baseline (MA-7)")]
    for nama, model in tm.buat_model().items():
        model.fit(X_tr, y_tr)
        rows.append(tm.hitung_metrik(y_te, model.predict(X_te), nama))
    tabel(rows, "### Model default")

    print("\n### Hyperparameter tuning (TimeSeriesSplit 5, scoring MAE)")
    cv = TimeSeriesSplit(n_splits=5)
    grids = {
        "Random Forest tuned": (
            RandomForestRegressor(random_state=tm.RANDOM_STATE),
            {
                "n_estimators": [100, 200, 300],
                "max_depth": [4, 6, 8, None],
                "min_samples_leaf": [1, 2, 4],
            },
        ),
        "Gradient Boosting tuned": (
            GradientBoostingRegressor(random_state=tm.RANDOM_STATE),
            {
                "n_estimators": [100, 200],
                "learning_rate": [0.03, 0.05, 0.1],
                "max_depth": [3, 5],
            },
        ),
    }
    tuned_rows = []
    for nama, (estimator, grid) in grids.items():
        search = GridSearchCV(
            estimator, grid, cv=cv, scoring="neg_mean_absolute_error", n_jobs=-1
        )
        search.fit(X_tr, y_tr)
        print(f"{nama}: best_params={search.best_params_}")
        tuned_rows.append(tm.hitung_metrik(y_te, search.predict(X_te), nama))
    tabel(tuned_rows, "### Model setelah tuning")

    print("\n### Varian fitur Linear Regression")
    print("| Varian | MAE (Rp) | MAPE | R² |")
    print("|---|---:|---:|---:|")
    variants = [
        ("Fitur dasar (final)", BASE_FEATURES, False),
        ("+ omzet_ma7", BASE_FEATURES + ["omzet_ma7"], False),
        ("+ omzet_lag2", BASE_FEATURES + ["omzet_lag2"], False),
        ("+ omzet_lag14", BASE_FEATURES + ["omzet_lag14"], False),
        ("Log-target log1p(omzet)", BASE_FEATURES, True),
    ]
    for nama, fitur, log_target in variants:
        model = LinearRegression()
        if log_target:
            model.fit(train[fitur], np.log1p(y_tr))
            pred = np.clip(np.expm1(model.predict(test[fitur])), 0, None)
        else:
            model.fit(train[fitur], y_tr)
            pred = model.predict(test[fitur])
        m = tm.hitung_metrik(y_te, pred, nama)
        print(f"| {nama} | {m['MAE (Rp)']:,.0f} | {m['MAPE (%)']:.2f}% | {m['R2']:.4f} |")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
