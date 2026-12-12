"""Latih model prediksi omzet harian (reproduksi §4.2 notebook CRISP-DM).

Alur (sama dengan notebook `Analisis_Data_Bacitul_CRISP_DM.ipynb`):
  1. Muat tabel transaksi (header) + item (detail) dari CSV Laravel atau MySQL.
  2. Agregasi omzet per hari, buat fitur kalender + lag H-1/H-3/H-7.
  3. Temporal split 80% train / 20% test (bukan random split).
  4. Baseline Moving Average 7 hari, lalu Linear Regression, Random Forest,
     Gradient Boosting. Pilih MAE test terendah.
  5. Recursive forecast 7 hari + konversi ke estimasi transaksi/porsi.
  6. Simpan artefak `models/model_prediksi_omzet_harian.pkl` + metrics JSON.

Contoh:
    python -m scripts.train_model
    python -m scripts.train_model --source csv --csv-dir "C:/laragon/www/.../database/data"
    python -m scripts.train_model --source db --db-name pos_baso_aci

Catatan: butuh `pip install -r requirements.txt` (pandas untuk training).
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

RANDOM_STATE = 42
ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = ROOT / "models"
ARTEFAK = MODEL_DIR / "model_prediksi_omzet_harian.pkl"
METRIK_JSON = MODEL_DIR / "model_prediksi_omzet_harian.metrics.json"

FEATURE_COLS = [
    "hari_ke",
    "hari_minggu",
    "adalah_weekend",
    "omzet_lag1",
    "omzet_lag3",
    "omzet_lag7",
]
TARGET_COL = "omzet"

# Angka acuan dari notebook retrain v2 (data s/d 5 Des 2026) untuk deteksi regresi reproducibility.
NOTEBOOK = {
    "MAE (Rp)": 207_560,
    "MAPE (%)": 12.12,
    "R2": 0.5685,
    "total_forecast_7_hari": 10_329_989,
}

# Lokasi default CSV Laravel (kalau ada di mesin ini).
CSV_KANDIDAT = [
    Path(r"C:\laragon\www\capstone-asah-2026\backend\database\data"),
    ROOT.parent / "capstone-asah-2026" / "backend" / "database" / "data",
]


# ── Sumber data ──────────────────────────────────────────────────────────────


def baca_csv(csv_dir: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    header_path = csv_dir / "tbl_transaksi_header.csv"
    detail_path = csv_dir / "tbl_transaksi_detail.csv"
    if not header_path.exists() or not detail_path.exists():
        raise SystemExit(
            f"CSV tidak ditemukan di {csv_dir}\n"
            "Gunakan --csv-dir ke folder database/data milik Laravel."
        )

    def baca_gabungan(paths: list[Path]) -> pd.DataFrame:
        ada = [p for p in paths if p.exists()]
        return pd.concat([pd.read_csv(p) for p in ada], ignore_index=True)

    # v1 + v2 bila tersedia (retraining Nov–Des 2026), supaya hasil CSV = DB.
    header = baca_gabungan([header_path, csv_dir / "tbl_transaksi_headerv2.csv"])
    detail = baca_gabungan([detail_path, csv_dir / "tbl_transaksi_detail_v2.csv"])
    return header, detail


def baca_db(args) -> tuple[pd.DataFrame, pd.DataFrame]:
    try:
        import pymysql
    except ImportError as e:  # pragma: no cover
        raise SystemExit(
            "PyMySQL belum terpasang. Jalankan: pip install -r requirements.txt"
        ) from e

    conn = pymysql.connect(
        host=args.db_host,
        port=args.db_port,
        user=args.db_user,
        password=args.db_password,
        database=args.db_name,
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id_transaksi, tanggal_order, total_bayar_transaksi "
                "FROM transactions"
            )
            header = pd.DataFrame(cur.fetchall())
            cur.execute(
                "SELECT id_transaksi, nama_produk, quantity_produk, total_harga_item "
                "FROM transaction_items"
            )
            detail = pd.DataFrame(cur.fetchall())
    finally:
        conn.close()

    if header.empty:
        raise SystemExit(f"Tabel transactions di DB {args.db_name} kosong.")
    header["total_bayar_transaksi"] = header["total_bayar_transaksi"].astype("int64")
    for col in ("quantity_produk", "total_harga_item"):
        detail[col] = detail[col].astype("int64")
    return header, detail


def muat_data(args) -> tuple[pd.DataFrame, pd.DataFrame, str]:
    if args.source == "db":
        return (*baca_db(args), f"db:{args.db_name}")
    if args.source == "csv":
        return (*baca_csv(Path(args.csv_dir)), f"csv:{args.csv_dir}")

    # auto: coba DB dulu, lalu CSV
    try:
        return (*baca_db(args), f"db:{args.db_name}")
    except SystemExit:
        pass
    except Exception as e:  # koneksi gagal, dsb.
        print(f"[auto] DB tidak bisa dipakai ({type(e).__name__}: {e}); coba CSV.",
              file=sys.stderr)
    for kandidat in CSV_KANDIDAT:
        if (kandidat / "tbl_transaksi_header.csv").exists():
            return (*baca_csv(kandidat), f"csv:{kandidat}")
    raise SystemExit(
        "Sumber data tidak ditemukan. Pakai --source db atau --csv-dir <folder>."
    )


# ── Persiapan data ───────────────────────────────────────────────────────────


def siapkan_harian(header: pd.DataFrame) -> pd.DataFrame:
    df = header.copy()
    df["tanggal_order"] = pd.to_datetime(df["tanggal_order"])
    df["total_bayar_transaksi"] = df["total_bayar_transaksi"].astype("int64")

    harian = (
        df.groupby("tanggal_order")
        .agg(
            omzet=("total_bayar_transaksi", "sum"),
            jumlah_transaksi=("id_transaksi", "count"),
        )
        .reset_index()
    )
    harian.columns = ["tanggal", "omzet", "jumlah_transaksi"]
    harian = harian.sort_values("tanggal").reset_index(drop=True)

    # Isi hari yang bolong (kalau ada) supaya lag benar-benar H-1/H-3/H-7.
    lengkap = pd.date_range(harian["tanggal"].min(), harian["tanggal"].max(), freq="D")
    harian = (
        harian.set_index("tanggal")
        .reindex(lengkap)
        .rename_axis("tanggal")
        .reset_index()
    )
    harian[["omzet", "jumlah_transaksi"]] = (
        harian[["omzet", "jumlah_transaksi"]].fillna(0).astype("int64")
    )

    harian["hari_minggu"] = harian["tanggal"].dt.dayofweek
    harian["adalah_weekend"] = (harian["hari_minggu"] >= 5).astype(int)
    harian["hari_ke"] = (harian["tanggal"] - harian["tanggal"].min()).dt.days

    harian["omzet_lag1"] = harian["omzet"].shift(1)
    harian["omzet_lag3"] = harian["omzet"].shift(3)
    harian["omzet_lag7"] = harian["omzet"].shift(7)
    harian["omzet_ma7"] = harian["omzet"].shift(1).rolling(window=7, min_periods=1).mean()
    return harian


def hitung_metrik(y_true, y_pred, nama: str) -> dict:
    mae = mean_absolute_error(y_true, y_pred)
    rmse = np.sqrt(mean_squared_error(y_true, y_pred))
    mape = np.mean(np.abs((y_true - y_pred) / y_true)) * 100
    r2 = r2_score(y_true, y_pred)
    return {
        "Model": nama,
        "MAE (Rp)": round(float(mae), 0),
        "RMSE (Rp)": round(float(rmse), 0),
        "MAPE (%)": round(float(mape), 2),
        "R2": round(float(r2), 4),
    }


def buat_model() -> dict:
    return {
        "Linear Regression": LinearRegression(),
        "Random Forest": RandomForestRegressor(
            n_estimators=100, max_depth=8, random_state=RANDOM_STATE
        ),
        "Gradient Boosting": GradientBoostingRegressor(
            n_estimators=100, learning_rate=0.05, max_depth=5,
            random_state=RANDOM_STATE,
        ),
    }


def latih(harian_model: pd.DataFrame):
    split_idx = int(len(harian_model) * 0.8)
    train = harian_model.iloc[:split_idx].copy()
    test = harian_model.iloc[split_idx:].copy()

    X_train, y_train = train[FEATURE_COLS].to_numpy(), train[TARGET_COL]
    X_test, y_test = test[FEATURE_COLS].to_numpy(), test[TARGET_COL]

    baseline = hitung_metrik(y_test, test["omzet_ma7"], "Baseline (MA-7)")

    hasil, models = [], {}
    for nama, model in buat_model().items():
        model.fit(X_train, y_train)
        models[nama] = model
        hasil.append(hitung_metrik(y_test, model.predict(X_test), nama))

    perbandingan = pd.DataFrame([baseline] + hasil)
    ml_only = perbandingan[perbandingan["Model"] != "Baseline (MA-7)"]
    best_row = ml_only.sort_values("MAE (Rp)").iloc[0]
    best_name = best_row["Model"]

    return {
        "train": train,
        "test": test,
        "perbandingan": perbandingan,
        "baseline": baseline,
        "models": models,
        "best_name": best_name,
        "best_model": models[best_name],
        "best_row": best_row,
        "y_test": y_test,
    }


def ramal(best_model, harian: pd.DataFrame, hari: int) -> pd.DataFrame:
    last_date = harian["tanggal"].max()
    last_row = harian.iloc[-1]

    future_dates = [last_date + pd.Timedelta(days=i) for i in range(1, hari + 1)]
    rows = []

    current_lag1 = int(last_row["omzet"])
    current_lag3 = int(harian.iloc[-3]["omzet"])
    current_lag7 = int(harian.iloc[-7]["omzet"])
    current_hari_ke = int(last_row["hari_ke"])

    for future_date in future_dates:
        current_hari_ke += 1
        hari_minggu = future_date.dayofweek
        X_future = pd.DataFrame([{
            "hari_ke": current_hari_ke,
            "hari_minggu": hari_minggu,
            "adalah_weekend": 1 if hari_minggu >= 5 else 0,
            "omzet_lag1": current_lag1,
            "omzet_lag3": current_lag3,
            "omzet_lag7": current_lag7,
        }])[FEATURE_COLS]

        pred = float(best_model.predict(X_future.to_numpy())[0])
        rows.append({
            "tanggal": future_date,
            "hari": ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"][hari_minggu],
            "prediksi_omzet": int(round(pred)),
        })

        current_lag7 = current_lag3
        current_lag3 = current_lag1
        current_lag1 = pred

    return pd.DataFrame(rows)


# ── Main ─────────────────────────────────────────────────────────────────────


def parse_args(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source", choices=["auto", "db", "csv"], default="auto")
    p.add_argument("--csv-dir", default=os.getenv("LARAVEL_DATA_DIR", ""))
    p.add_argument("--db-host", default=os.getenv("CONTRACT_DB_HOST", "127.0.0.1"))
    p.add_argument("--db-port", type=int, default=int(os.getenv("CONTRACT_DB_PORT", "3306")))
    p.add_argument("--db-user", default=os.getenv("CONTRACT_DB_USER", "root"))
    p.add_argument("--db-password", default=os.getenv("CONTRACT_DB_PASSWORD", ""))
    p.add_argument("--db-name", default=os.getenv("CONTRACT_DB_NAME", "pos_baso_aci"))
    p.add_argument("--hari", type=int, default=7, help="Horizon forecast (default 7)")
    p.add_argument("--out", default=str(ARTEFAK))
    return p.parse_args(argv)


def main(argv=None) -> int:
    args = parse_args(argv)

    header, detail, sumber = muat_data(args)
    harian = siapkan_harian(header)
    harian_model = harian.dropna().reset_index(drop=True)

    hasil = latih(harian_model)
    best_name = hasil["best_name"]
    best_model = hasil["best_model"]
    best_row = hasil["best_row"]

    # Rasio historis untuk konversi omzet -> transaksi -> porsi (seperti notebook).
    aov = float(pd.to_numeric(header["total_bayar_transaksi"], errors="coerce").mean())
    avg_items = float(pd.to_numeric(detail["quantity_produk"], errors="coerce").sum()) / len(header)
    produk_pct = (
        detail.groupby("nama_produk")["quantity_produk"].sum().sort_values(ascending=False)
    )
    produk_pct = (produk_pct / produk_pct.sum() * 100).round(2)

    forecast = ramal(best_model, harian, args.hari)
    forecast["estimasi_transaksi"] = (forecast["prediksi_omzet"] / aov).round(0).astype(int)
    forecast["estimasi_porsi"] = (forecast["estimasi_transaksi"] * avg_items).round(0).astype(int)

    metrics = {
        "sumber_data": sumber,
        "periode": {
            "mulai": str(harian["tanggal"].min().date()),
            "selesai": str(harian["tanggal"].max().date()),
            "hari": int(len(harian)),
        },
        "baris": {"transaksi": int(len(header)), "item": int(len(detail))},
        "split": {
            "train_hari": int(len(hasil["train"])),
            "test_hari": int(len(hasil["test"])),
            "train_mulai": str(hasil["train"]["tanggal"].min().date()),
            "train_selesai": str(hasil["train"]["tanggal"].max().date()),
            "test_mulai": str(hasil["test"]["tanggal"].min().date()),
            "test_selesai": str(hasil["test"]["tanggal"].max().date()),
        },
        "perbandingan": hasil["perbandingan"].to_dict(orient="records"),
        "model_terpilih": best_name,
        "rasio": {"aov": round(aov, 2), "avg_items_per_transaksi": round(avg_items, 4)},
        "forecast": [
            {
                "tanggal": str(r.tanggal.date()),
                "hari": r.hari,
                "prediksi_omzet": int(r.prediksi_omzet),
                "estimasi_transaksi": int(r.estimasi_transaksi),
                "estimasi_porsi": int(r.estimasi_porsi),
            }
            for r in forecast.itertuples()
        ],
        "total_forecast": int(forecast["prediksi_omzet"].sum()),
        "trained_at": datetime.now().isoformat(timespec="seconds"),
    }

    riwayat_7_hari = [
        {
            "tanggal": str(r.tanggal.date()),
            "omzet": int(r.omzet),
            "hari_ke": int(r.hari_ke),
        }
        for r in harian.tail(7).itertuples()
    ]

    artefak = {
        "schema_version": 1,
        "model": best_model,
        "model_name": best_name,
        "feature_cols": FEATURE_COLS,
        "target_col": TARGET_COL,
        "aov": aov,
        "avg_items_per_transaksi": avg_items,
        "produk_pct": produk_pct.to_dict(),
        "metrics": best_row.to_dict(),
        "perbandingan": hasil["perbandingan"].to_dict(orient="records"),
        "periode_data": metrics["periode"],
        "tanggal_awal": str(harian["tanggal"].min().date()),
        "riwayat_7_hari": riwayat_7_hari,
        "produk_terlaris": produk_pct.head(5).to_dict(),
        "trained_at": metrics["trained_at"],
    }

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artefak, out)
    METRIK_JSON.write_text(
        json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # ── Laporan ──
    print(f"Sumber data      : {sumber}")
    print(f"Periode          : {metrics['periode']['mulai']} s/d "
          f"{metrics['periode']['selesai']} ({metrics['periode']['hari']} hari)")
    print(f"Transaksi / item : {len(header):,} / {len(detail):,}")
    print(f"Train / test     : {len(hasil['train'])} / {len(hasil['test'])} hari")
    print("\n=== PERBANDINGAN MODEL ===")
    print(hasil["perbandingan"].to_string(index=False))
    print(f"\nModel terpilih   : {best_name}")
    print(f"MAE              : Rp {best_row['MAE (Rp)']:,.0f}")
    print(f"MAPE             : {best_row['MAPE (%)']}%")
    print(f"R2               : {best_row['R2']}")
    print(f"Baseline MA-7    : MAPE {hasil['baseline']['MAPE (%)']}% "
          f"| MAE Rp {hasil['baseline']['MAE (Rp)']:,.0f}")

    print(f"\n=== FORECAST {args.hari} HARI ===")
    print(forecast.to_string(index=False))
    print(f"\nTotal forecast   : Rp {metrics['total_forecast']:,}")
    print(f"AOV historis     : Rp {aov:,.2f}")
    print(f"Porsi/transaksi  : {avg_items:.2f}")

    # Cek reproducibility terhadap notebook (hanya bila horizon 7 hari).
    if args.hari == 7:
        aktual = {
            "MAE (Rp)": int(best_row["MAE (Rp)"]),
            "MAPE (%)": float(best_row["MAPE (%)"]),
            "R2": float(best_row["R2"]),
            "total_forecast_7_hari": metrics["total_forecast"],
        }
        beda = {k: (aktual[k], NOTEBOOK[k]) for k in NOTEBOOK
                if abs(float(aktual[k]) - float(NOTEBOOK[k])) > 1e-6}
        if beda:
            print("\n[!] Berbeda dari notebook:")
            for k, (a, b) in beda.items():
                print(f"    {k}: {a} vs {b}")
        else:
            print("\n[OK] Reproduksi notebook: MAE, MAPE, R2, dan total forecast sama.")

    print(f"\nArtefak          : {out}")
    print(f"Metrik JSON      : {METRIK_JSON}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
