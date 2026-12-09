"""Prediksi omzet harian dari artefak hasil latih notebook CRISP-DM.

Artefak dibuat oleh `python -m scripts.train_model` dan berisi model sklearn
plus fitur lag yang dibutuhkan. Inferensi tidak membutuhkan pandas, kecuali
artefak dari notebook menyimpan nama fitur: saat itu pandas diimpor hanya
untuk membungkus satu baris agar sklearn tidak memperingatkan.

Catatan penting:
- Peramalan bersifat rekursif: prediksi hari ke-1 dipakai sebagai lag untuk
  hari ke-2, dst. Error bisa terakumulasi, karena itu horizon dibatasi 30 hari.
- Model memakai `hari_ke` (tren waktu). Bila dipakai jauh di luar periode
  latih, akurasi menurun — kondisi ini dilaporkan lewat field `catatan`.
"""
from __future__ import annotations

import logging
import os
from datetime import date, datetime, timedelta
from pathlib import Path
from threading import RLock

import joblib

logger = logging.getLogger(__name__)

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_PATH = ROOT / "models" / "model_prediksi_omzet_harian.pkl"
NAMA_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
MAKS_HARI = 30
MIN_RIWAYAT = 7

_lock = RLock()
_artefak: dict | None = None
_artefak_path: Path | None = None


def model_path() -> Path:
    return Path(os.getenv("FORECAST_MODEL_PATH", str(DEFAULT_PATH)))


def load() -> dict | None:
    """Muat artefak (cache di memori). None bila file belum ada / rusak."""
    global _artefak, _artefak_path
    path = model_path()
    with _lock:
        if _artefak is not None and _artefak_path == path:
            return _artefak
        if not path.exists():
            logger.warning(
                "Artefak forecast tidak ditemukan di %s. "
                "Jalankan: python -m scripts.train_model", path
            )
            return None
        try:
            data = joblib.load(path)
        except Exception:  # noqa: BLE001 - file korup / versi sklearn beda
            logger.exception("Gagal memuat artefak forecast %s", path)
            return None
        if not isinstance(data, dict) or "model" not in data:
            logger.error("Format artefak forecast tidak dikenal: %s", path)
            return None
        _artefak, _artefak_path = data, path
        logger.info(
            "Artefak forecast dimuat: %s (trained_at=%s)",
            data.get("model_name"), data.get("trained_at"),
        )
        return data


def info() -> dict | None:
    """Ringkasan artefak untuk /health (tanpa membocorkan objek model)."""
    data = load()
    if data is None:
        return None
    m = data.get("metrics") or {}
    return {
        "nama_model": data.get("model_name"),
        "mape": m.get("MAPE (%)"),
        "mae": m.get("MAE (Rp)"),
        "r2": m.get("R2"),
        "trained_at": data.get("trained_at"),
        "periode_data": data.get("periode_data"),
    }


def _parse_tanggal(nilai: str, nama: str) -> date:
    try:
        return datetime.fromisoformat(nilai).date()
    except (TypeError, ValueError) as e:
        raise ValueError(f"{nama} harus format YYYY-MM-DD, diterima: {nilai!r}") from e


def _riwayat_default(artefak: dict) -> list[dict]:
    riwayat = artefak.get("riwayat_7_hari") or []
    if len(riwayat) < MIN_RIWAYAT:
        raise ValueError(
            "Artefak tidak menyimpan riwayat 7 hari; kirim field 'riwayat' "
            "atau latih ulang dengan `python -m scripts.train_model`."
        )
    return riwayat


def _prediksi_satu(model, fitur: list[str], baris: dict) -> float:
    """Prediksi satu baris tanpa memicu peringatan nama fitur sklearn.

    Artefak dari notebook dilatih dengan DataFrame sehingga model menyimpan
    `feature_names_in_`; artefak dari `scripts/train_model.py` dilatih dengan
    numpy. Keduanya harus bisa dipakai tanpa warning.
    """
    kolom = getattr(model, "feature_names_in_", None)
    if kolom is not None:
        try:
            import pandas as pd
        except ImportError:
            # Runtime tanpa pandas: lepas nama fitur (urutan tetap dikunci artefak).
            del model.feature_names_in_
        else:
            kolom = list(kolom)
            return float(model.predict(pd.DataFrame([baris], columns=kolom))[0])
    return float(model.predict([[baris[f] for f in fitur]])[0])


def predict(
    hari: int = 7,
    mulai: str | None = None,
    riwayat: list[dict] | None = None,
) -> dict:
    """Ramal omzet `hari` hari ke depan.

    Args:
        hari: horizon 1..30.
        mulai: tanggal awal (YYYY-MM-DD); default H+1 dari riwayat terakhir.
        riwayat: daftar {"tanggal", "omzet"} minimal 7 hari terakhir. Jika
            diberikan, dipakai menggantikan riwayat di artefak — berguna agar
            lag mengikuti data terbaru dari Laravel.

    Raises:
        RuntimeError: artefak belum ada.
        ValueError: input tidak valid.
    """
    if not 1 <= hari <= MAKS_HARI:
        raise ValueError(f"hari harus 1..{MAKS_HARI}, diterima {hari}")

    artefak = load()
    if artefak is None:
        raise RuntimeError(
            "Model prediksi belum tersedia. Jalankan `python -m scripts.train_model`."
        )

    riwayat = list(riwayat or _riwayat_default(artefak))
    if len(riwayat) < MIN_RIWAYAT:
        raise ValueError(
            f"riwayat minimal {MIN_RIWAYAT} hari agar lag H-7 tersedia "
            f"(diterima {len(riwayat)})"
        )

    bersih = []
    for item in riwayat:
        tanggal = _parse_tanggal(item.get("tanggal"), "riwayat[].tanggal")
        omzet = item.get("omzet")
        if not isinstance(omzet, (int, float)) or isinstance(omzet, bool) or omzet < 0:
            raise ValueError(f"riwayat[].omzet harus angka >= 0, diterima {omzet!r}")
        bersih.append({"tanggal": tanggal, "omzet": int(omzet)})

    bersih.sort(key=lambda x: x["tanggal"])
    if len({r["tanggal"] for r in bersih}) != len(bersih):
        raise ValueError("riwayat berisi tanggal duplikat")
    for a, b in zip(bersih, bersih[1:]):
        if (b["tanggal"] - a["tanggal"]).days != 1:
            raise ValueError(
                "riwayat harus berurutan harian tanpa tanggal yang bolong "
                f"({a['tanggal']} -> {b['tanggal']})"
            )

    terakhir = bersih[-1]
    awal_prediksi = _parse_tanggal(mulai, "mulai") if mulai else terakhir["tanggal"] + timedelta(days=1)
    if awal_prediksi <= terakhir["tanggal"]:
        raise ValueError(
            f"mulai ({awal_prediksi}) harus setelah tanggal riwayat terakhir "
            f"({terakhir['tanggal']})"
        )

    tanggal_awal = _parse_tanggal(artefak.get("tanggal_awal"), "tanggal_awal artefak")
    if awal_prediksi - terakhir["tanggal"] > timedelta(days=1):
        logger.info(
            "Forecast mulai %s, sedangkan riwayat berakhir %s (ada %d hari kosong)",
            awal_prediksi, terakhir["tanggal"],
            (awal_prediksi - terakhir["tanggal"]).days - 1,
        )

    lag1 = bersih[-1]["omzet"]
    lag3 = bersih[-3]["omzet"]
    lag7 = bersih[-7]["omzet"]

    model = artefak["model"]
    fitur = artefak["feature_cols"]
    aov = float(artefak.get("aov") or 0)
    avg_items = float(artefak.get("avg_items_per_transaksi") or 0)

    hasil = []
    for i in range(hari):
        tanggal = awal_prediksi + timedelta(days=i)
        hari_minggu = tanggal.weekday()
        hari_ke = (tanggal - tanggal_awal).days

        baris = {
            "hari_ke": hari_ke,
            "hari_minggu": hari_minggu,
            "adalah_weekend": 1 if hari_minggu >= 5 else 0,
            "omzet_lag1": lag1,
            "omzet_lag3": lag3,
            "omzet_lag7": lag7,
        }
        pred = _prediksi_satu(model, fitur, baris)
        pred = max(0.0, pred)

        estimasi_transaksi = int(round(pred / aov)) if aov > 0 else 0
        estimasi_porsi = int(round(estimasi_transaksi * avg_items))

        hasil.append({
            "tanggal": tanggal.isoformat(),
            "hari": NAMA_HARI[hari_minggu],
            "prediksi_omzet": int(round(pred)),
            "estimasi_transaksi": estimasi_transaksi,
            "estimasi_porsi": estimasi_porsi,
        })

        lag7, lag3, lag1 = lag3, lag1, pred

    m = artefak.get("metrics") or {}
    periode = artefak.get("periode_data") or {}
    catatan = None
    selesai_latih = periode.get("selesai")
    if selesai_latih:
        selisih = (awal_prediksi - _parse_tanggal(selesai_latih, "periode_data.selesai")).days
        if selisih > MAKS_HARI:
            catatan = (
                f"Model dilatih s/d {selesai_latih}; prediksi dimulai "
                f"{selisih} hari setelah periode latih sehingga akurasi menurun. "
                "Latih ulang dengan data terbaru bila perlu."
            )
        elif selisih <= 0:
            catatan = (
                f"Periode prediksi masih di dalam rentang latih (s/d {selesai_latih}); "
                "hasil bisa terlalu optimistis."
            )

    return {
        "model": {
            "nama_model": artefak.get("model_name"),
            "mape": m.get("MAPE (%)"),
            "mae": m.get("MAE (Rp)"),
            "r2": m.get("R2"),
            "trained_at": artefak.get("trained_at"),
            "periode_data": periode,
        },
        "mulai": awal_prediksi.isoformat(),
        "forecast": hasil,
        "total_omzet": int(sum(h["prediksi_omzet"] for h in hasil)),
        "catatan": catatan,
    }
