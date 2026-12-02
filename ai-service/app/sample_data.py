"""Data contoh untuk uji cepat `/ai/summary/sample`.

Angka penjualan sengaja tetap (data contoh), tetapi **prediksi dan estimasi
stok diambil dari model asli** (`models/model_prediksi_omzet_harian.pkl`),
bukan daftar angka hardcode. Dengan begitu demo selalu konsisten dengan
`POST /ai/forecast`.
"""
from .schemas import RingkasanData


def _dari_model():
    from . import forecast

    try:
        hasil = forecast.predict(hari=7)
        artefak = forecast.load() or {}
    except (RuntimeError, ValueError):
        return [], None, []

    prediksi = [
        {
            "tanggal": i["tanggal"],
            "hari": i["hari"],
            "omzet": i["prediksi_omzet"],
            "estimasi_transaksi": i["estimasi_transaksi"],
            "estimasi_porsi": i["estimasi_porsi"],
        }
        for i in hasil["forecast"]
    ]

    info = hasil["model"]
    model = {
        "nama_model": info["nama_model"],
        "mape": info["mape"],
        "mae": int(info["mae"]) if info["mae"] is not None else None,
    }

    total_porsi = sum(i["estimasi_porsi"] for i in hasil["forecast"])
    stok = [
        {
            "bahan": nama,
            "kebutuhan": round(total_porsi * pct / 100),
            "satuan": "porsi",
        }
        for nama, pct in list((artefak.get("produk_terlaris") or {}).items())[:3]
    ]
    return prediksi, model, stok


_PREDIKSI, _MODEL, _STOK = _dari_model()

SAMPLE = RingkasanData(
    periode_mulai="2026-10-25",
    periode_selesai="2026-10-31",
    total_omzet=11_200_000,
    jumlah_transaksi=185,
    rata_rata_per_transaksi=60_541,
    produk_terlaris=[
        {"nama": "Paket 22K", "jumlah_terjual": 70, "omzet": 1_680_000},
        {"nama": "Paket 18K", "jumlah_terjual": 68, "omzet": 1_360_000},
        {"nama": "Paket 20K", "jumlah_terjual": 54, "omzet": 1_190_000},
    ],
    komposisi_kanal={"Offline": 129, "GoFood": 35, "WhatsApp": 21},
    komposisi_pembayaran={"QRIS": 106, "Tunai": 79},
    prediksi_7_hari=_PREDIKSI,
    model_prediksi=_MODEL,
    estimasi_stok_7_hari=_STOK,
)
