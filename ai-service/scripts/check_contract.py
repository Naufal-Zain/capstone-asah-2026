"""Uji kontrak AI Service dengan data transaksi ASLI dari database Laravel.

Skrip ini hanya menjalankan SELECT (read-only) ke DB POS, membentuk payload
`RingkasanData` untuk satu bulan, lalu memanggil `POST /ai/summary`.

Jalankan dari root proyek AI Service:

    python -m scripts.check_contract --bulan 2026-10

Prasyarat:
    pip install -r requirements.txt   # sudah termasuk PyMySQL
    Laravel sudah `php artisan migrate --seed`
    AI Service berjalan (uvicorn app.main:app) — atau gunakan --in-process

Contoh dengan service di port lain:

    python -m scripts.check_contract --bulan 2026-10 \
        --url http://127.0.0.1:8001 --api-key <AI_SERVICE_KEY>
"""
import argparse
import calendar
import json
import os
import sys
from datetime import date

import pymysql

SELECT_HEADER = """
    SELECT COUNT(*) AS n,
           COALESCE(SUM(total_bayar_transaksi), 0) AS omzet,
           ROUND(COALESCE(SUM(total_bayar_transaksi), 0) / NULLIF(COUNT(*), 0)) AS rata
    FROM transactions
    WHERE tanggal_order BETWEEN %s AND %s
      AND payment_status = 'paid'
"""

SELECT_PRODUK = """
    SELECT ti.nama_produk AS nama,
           SUM(ti.quantity_produk) AS jumlah_terjual,
           SUM(ti.total_harga_item) AS omzet
    FROM transaction_items ti
    JOIN transactions t ON t.id_transaksi = ti.id_transaksi
    WHERE t.tanggal_order BETWEEN %s AND %s
      AND t.payment_status = 'paid'
    GROUP BY ti.nama_produk
    ORDER BY omzet DESC
    LIMIT 5
"""

SELECT_KANAL = """
    SELECT channel_penjualan AS nama, COUNT(*) AS n
    FROM transactions
    WHERE tanggal_order BETWEEN %s AND %s AND payment_status = 'paid'
    GROUP BY channel_penjualan
"""

SELECT_BAYAR = """
    SELECT metode_pembayaran AS nama, COUNT(*) AS n
    FROM transactions
    WHERE tanggal_order BETWEEN %s AND %s AND payment_status = 'paid'
    GROUP BY metode_pembayaran
"""

SELECT_ITEM_TOTAL = """
    SELECT COALESCE(SUM(ti.total_harga_item), 0) AS omzet
    FROM transaction_items ti
    JOIN transactions t ON t.id_transaksi = ti.id_transaksi
    WHERE t.tanggal_order BETWEEN %s AND %s
      AND t.payment_status = 'paid'
"""


def rentang_bulan(bulan: str) -> tuple[str, str]:
    try:
        tahun, bln = (int(x) for x in bulan.split("-"))
        awal = date(tahun, bln, 1)
    except (ValueError, TypeError) as e:
        raise SystemExit(f"--bulan harus format YYYY-MM, contoh 2026-10 ({e})")
    akhir = date(tahun, bln, calendar.monthrange(tahun, bln)[1])
    return awal.isoformat(), akhir.isoformat()


def ambil_data(args, mulai: str, selesai: str) -> dict:
    conn = pymysql.connect(
        host=args.db_host, port=args.db_port, user=args.db_user,
        password=args.db_password, database=args.db_name,
        charset="utf8mb4", cursorclass=pymysql.cursors.DictCursor,
    )
    try:
        with conn.cursor() as cur:
            def rows(sql):
                cur.execute(sql, (mulai, selesai))
                return cur.fetchall()

            header = rows(SELECT_HEADER)[0]
            produk = rows(SELECT_PRODUK)
            kanal = rows(SELECT_KANAL)
            bayar = rows(SELECT_BAYAR)
            item_total = rows(SELECT_ITEM_TOTAL)[0]["omzet"]
    finally:
        conn.close()

    return {
        "payload": {
            "data": {
                "periode_mulai": mulai,
                "periode_selesai": selesai,
                "total_omzet": int(header["omzet"]),
                "jumlah_transaksi": int(header["n"]),
                "rata_rata_per_transaksi": int(header["rata"] or 0),
                "produk_terlaris": [
                    {
                        "nama": p["nama"],
                        "jumlah_terjual": int(p["jumlah_terjual"]),
                        "omzet": int(p["omzet"]),
                    }
                    for p in produk
                ],
                "komposisi_kanal": {k["nama"]: int(k["n"]) for k in kanal},
                "komposisi_pembayaran": {b["nama"]: int(b["n"]) for b in bayar},
                "prediksi_7_hari": [],
                "model_prediksi": None,
                "estimasi_stok_7_hari": [],
            }
        },
        "item_total": int(item_total),
    }


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--bulan", required=True, help="Periode uji, format YYYY-MM")
    p.add_argument("--db-host", default=os.getenv("CONTRACT_DB_HOST", "127.0.0.1"))
    p.add_argument("--db-port", type=int, default=int(os.getenv("CONTRACT_DB_PORT", "3306")))
    p.add_argument("--db-user", default=os.getenv("CONTRACT_DB_USER", "root"))
    p.add_argument("--db-password", default=os.getenv("CONTRACT_DB_PASSWORD", ""))
    p.add_argument("--db-name", default=os.getenv("CONTRACT_DB_NAME", "pos_baso_aci"))
    p.add_argument("--url", default=os.getenv("AI_SERVICE_URL", "http://127.0.0.1:8000"))
    p.add_argument("--api-key", default=os.getenv("AI_SERVICE_KEY", ""))
    p.add_argument("--in-process", action="store_true",
                   help="Panggil app lewat TestClient (tanpa server berjalan)")
    p.add_argument("--pertanyaan", default=None, help="Opsional: uji /ai/chat juga")
    args = p.parse_args()

    mulai, selesai = rentang_bulan(args.bulan)
    hasil = ambil_data(args, mulai, selesai)
    payload = hasil["payload"]

    print(f"=== Payload dari DB {args.db_name} ({mulai}..{selesai}) ===")
    print(json.dumps(payload, ensure_ascii=False, indent=2))

    total = payload["data"]["total_omzet"]
    print("\nKonsistensi internal:")
    print(f"  omzet transaksi : {total:,.0f}")
    print(f"  omzet item      : {hasil['item_total']:,.0f}")
    if total != hasil["item_total"]:
        print("  PERINGATAN: total item != total transaksi (cek data/agregasi)")
    top5 = sum(p["omzet"] for p in payload["data"]["produk_terlaris"])
    print(f"  omzet top-5     : {top5:,.0f} ({top5 / total:.1%} dari total)" if total else "")

    if args.in_process:
        sys.path.insert(0, os.getcwd())
        from fastapi.testclient import TestClient

        from app.main import app

        client = TestClient(app)
        headers = {"X-API-Key": args.api_key} if args.api_key else {}
        r = client.post("/ai/summary", json=payload, headers=headers)
        status, body = r.status_code, r.json()
        chat = None
        if args.pertanyaan:
            rc = client.post("/ai/chat", json={"pertanyaan": args.pertanyaan,
                                               "data": payload["data"]}, headers=headers)
            chat = rc.json()
    else:
        import httpx

        headers = {"X-API-Key": args.api_key} if args.api_key else {}
        r = httpx.post(f"{args.url.rstrip('/')}/ai/summary", json=payload,
                       headers=headers, timeout=120)
        status, body = r.status_code, r.json()
        chat = None
        if args.pertanyaan:
            rc = httpx.post(f"{args.url.rstrip('/')}/ai/chat",
                            json={"pertanyaan": args.pertanyaan, "data": payload["data"]},
                            headers=headers, timeout=120)
            chat = rc.json()

    print(f"\n[POST /ai/summary] status={status} sumber={body.get('sumber')}")
    print(f"catatan: {body.get('catatan')}")
    print("--- jawaban ---")
    print(str(body.get("jawaban", body))[:1500])

    if chat:
        print(f"\n[POST /ai/chat] intent={chat.get('intent')} "
              f"conf={chat.get('confidence')} sumber={chat.get('sumber')}")
        print("--- jawaban ---")
        print(str(chat.get("jawaban", chat))[:1500])

    if status != 200:
        print("\nGAGAL: endpoint mengembalikan non-200")
        sys.exit(1)
    print("\nOK: kontrak payload + validasi + endpoint berhasil")


if __name__ == "__main__":
    main()
