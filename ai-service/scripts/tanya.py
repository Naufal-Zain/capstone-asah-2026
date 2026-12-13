"""CLI untuk tester: kirim pertanyaan ke AI Service dan tampilkan hasilnya.

Contoh:
    python -m scripts.tanya "Bagaimana cara mencetak struk?"
    python -m scripts.tanya "Prediksi omzet 7 hari ke depan?"
    python -m scripts.tanya --contoh "Berapa total omzet periode ini?"
    python -m scripts.tanya --forecast
    python -m scripts.tanya            # mode interaktif

Key diambil dari .env (`AI_SERVICE_KEY`) atau argumen `--key`.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")


def _rp(n: int | float | None) -> str:
    if n is None:
        return "-"
    return "Rp" + f"{int(n):,}".replace(",", ".")


def _tabel_forecast(items: list[dict]) -> None:
    print(f"  {'Tanggal':<12} {'Hari':<8} {'Prediksi omzet':>16} {'Transaksi':>10} {'Porsi':>7}")
    for i in items:
        print(
            f"  {i['tanggal']:<12} {i['hari']:<8} "
            f"{_rp(i['prediksi_omzet']):>16} {i['estimasi_transaksi']:>10} "
            f"{i['estimasi_porsi']:>7}"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Tester AI Service")
    parser.add_argument("pertanyaan", nargs="?", help="Pertanyaan untuk /ai/chat")
    parser.add_argument("--url", default=os.getenv("AI_SERVICE_URL", "http://127.0.0.1:8001"))
    parser.add_argument("--key", default=os.getenv("AI_SERVICE_KEY", ""))
    parser.add_argument("--contoh", action="store_true", help="sertakan data penjualan contoh")
    parser.add_argument("--data-file", help="file JSON berisi objek RingkasanData")
    parser.add_argument("--riwayat-file", help="file JSON berisi 7 hari riwayat omzet")
    parser.add_argument("--forecast", action="store_true", help="panggil /ai/forecast (tanpa LLM)")
    args = parser.parse_args()

    headers = {"Content-Type": "application/json"}
    if args.key:
        headers["X-API-Key"] = args.key

    # ── Mode /ai/forecast ────────────────────────────────────────────────
    if args.forecast:
        payload: dict = {"hari": 7}
        if args.riwayat_file:
            payload["riwayat"] = json.loads(Path(args.riwayat_file).read_text(encoding="utf-8"))
        return _kirim(args.url, "/ai/forecast", payload, headers, forecast=True)

    # ── Mode /ai/chat ────────────────────────────────────────────────────
    pertanyaan = args.pertanyaan or input("Pertanyaan: ").strip()
    if not pertanyaan:
        print("Pertanyaan kosong.")
        return 2

    payload = {"pertanyaan": pertanyaan}

    if args.contoh:
        from app.sample_data import SAMPLE

        payload["data"] = SAMPLE.model_dump()

    if args.data_file:
        payload["data"] = json.loads(Path(args.data_file).read_text(encoding="utf-8"))

    if args.riwayat_file:
        payload["riwayat"] = json.loads(Path(args.riwayat_file).read_text(encoding="utf-8"))

    return _kirim(args.url, "/ai/chat", payload, headers)


def _kirim(base_url: str, path: str, payload: dict, headers: dict, forecast: bool = False) -> int:
    url = base_url.rstrip("/") + path
    try:
        r = httpx.post(url, json=payload, headers=headers, timeout=120)
    except httpx.HTTPError as e:
        print(f"GAGAL menghubungi {url}: {type(e).__name__}")
        print("Pastikan service berjalan: uvicorn app.main:app --reload")
        return 1

    if r.status_code != 200:
        print(f"HTTP {r.status_code}")
        try:
            print(json.dumps(r.json(), ensure_ascii=False, indent=2))
        except ValueError:
            print(r.text)
        if r.status_code == 401:
            print("\nIsi AI_SERVICE_KEY di .env, atau kirim --key <key>.")
        return 1

    body = r.json()

    if forecast:
        m = body.get("model") or {}
        print(f"Model    : {m.get('nama_model')} (MAPE {m.get('mape')}%, MAE {_rp(m.get('mae'))})")
        print(f"Mulai    : {body.get('mulai')}")
        _tabel_forecast(body.get("forecast") or [])
        print(f"Total    : {_rp(body.get('total_omzet'))}")
        if body.get("catatan"):
            print(f"Catatan  : {body['catatan']}")
        return 0

    print(f"Intent   : {body.get('intent')} ({body.get('confidence', 0):.0%})")
    print(f"Sumber   : {body.get('sumber')}")
    if body.get("catatan"):
        print(f"Catatan  : {body['catatan']}")
    print("\nJawaban:\n" + (body.get("jawaban") or "-").strip())

    if body.get("forecast"):
        print("\nTabel prediksi:")
        _tabel_forecast(body["forecast"])
    return 0


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except AttributeError:  # pragma: no cover
        pass
    raise SystemExit(main())
