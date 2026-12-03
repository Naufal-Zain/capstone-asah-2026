"""Asisten AI terpadu: data penjualan + RAG + model prediksi omzet.

Dipakai oleh `/ai/chat` dan `/ai/ask`. Tujuannya satu: jawaban LLM yang
menggabungkan tiga sumber sekaligus, bukan tiga endpoint yang terpisah-pisah.

Alur:
    1. Tentukan blok konteks yang relevan (prediksi / data / basis pengetahuan).
    2. Prediksi dihitung oleh `app.forecast` (model notebook CRISP-DM).
    3. RAG mengambil kutipan menu/SOP/panduan yang lolos ambang skor.
    4. Satu panggilan LLM merangkum semuanya; bila LLM gagal, dipakai template.
"""
from __future__ import annotations

import logging
from typing import Optional

from . import fallback, forecast, llm, prompts
from .rag import service as rag
from .schemas import RingkasanData

logger = logging.getLogger(__name__)

# Pertanyaan yang butuh angka masa depan / perencanaan stok.
SINYAL_PREDIKSI = (
    "prediksi", "ramalan", "forecast", "proyeksi", "perkiraan", "estimasi",
    "besok", "lusa", "minggu depan", "minggu ke depan", "bulan depan",
    "hari ke depan", "tren", "stok", "bahan", "belanja", "restock",
    "persediaan", "persiapan",
)

# Pertanyaan yang sebaiknya dijawab dari dokumen internal (RAG).
SINYAL_RAG = (
    "menu", "harga", "topping", "toping", "paket", "minuman", "makanan", "sop",
    "kasir", "panduan", "aplikasi", "prosedur", "aturan", "promo", "diskon",
    "jam buka", "cara", "resep", "komposisi",
    # Metrik & cara membaca laporan/prediksi
    "mape", "mae", "aov", "attach", "buffer", "metrik", "akurasi",
    "baseline", "moving average", "r kuadrat", "r2", "error",
    # Insight bisnis, jam sibuk, dan saran operasional
    "jam", "ramai", "sibuk", "puncak", "peak", "insight", "rekomendasi",
    "saran", "strategi", "bundling", "pelanggan", "loyalitas", "promosi",
)

# Pertanyaan yang menyangkut isi menu/harga: pastikan menu.md ikut konteks.
SINYAL_MENU = (
    "menu", "harga", "paket", "topping", "toping", "makanan", "minuman",
    "produk", "rasa", "porsi", "ukuran", "isian", "ceker", "tulang",
    "sayap", "kikil", "tetelan", "jamur", "enoki", "indomie", "bakso",
)

PESAN_KOSONG = (
    "Maaf, saya belum punya cukup konteks untuk menjawab. Sertakan data "
    "penjualan, atau tanyakan seputar menu, SOP, prediksi omzet, dan stok."
)


def butuh_prediksi(pertanyaan: str) -> bool:
    q = (pertanyaan or "").lower()
    return any(k in q for k in SINYAL_PREDIKSI)


def butuh_rag(pertanyaan: str, intent: Optional[str] = None) -> bool:
    if intent == "tanya_produk":
        return True
    q = (pertanyaan or "").lower()
    return any(k in q for k in SINYAL_RAG)


def _blok_prediksi(hasil: dict) -> str:
    m = hasil["model"]
    baris = [
        f"Model: {m['nama_model']} (MAE Rp{m['mae']:,.0f}, MAPE {m['mape']}%)"
        if m.get("mae") is not None and m.get("mape") is not None
        else f"Model: {m['nama_model']}",
        "Rincian prediksi (estimasi, bukan kepastian):",
    ]
    for item in hasil["forecast"]:
        baris.append(
            f"- {item['tanggal']} ({item['hari']}): omzet Rp{item['prediksi_omzet']:,}; "
            f"estimasi {item['estimasi_transaksi']} transaksi / "
            f"{item['estimasi_porsi']} porsi"
        )
    baris.append(f"Total prediksi {len(hasil['forecast'])} hari: Rp{hasil['total_omzet']:,}.")

    total_porsi = sum(i["estimasi_porsi"] for i in hasil["forecast"])
    artefak = forecast.load() or {}
    porsi_produk = (artefak.get("produk_terlaris") or {})
    if porsi_produk and total_porsi:
        baris.append(
            f"Perkiraan pembagian {total_porsi} porsi per produk "
            "(proporsi historis, untuk perencanaan stok):"
        )
        for nama, pct in porsi_produk.items():
            baris.append(f"- {nama}: sekitar {round(total_porsi * pct / 100)} porsi")

    if hasil.get("catatan"):
        baris.append(f"Catatan model: {hasil['catatan']}")
    return "PREDIKSI OMZET:\n" + "\n".join(baris)


def _blok_rag(pertanyaan: str, wajib_sumber: tuple[str, ...] = ()) -> tuple[Optional[str], str]:
    hasil, skor = rag.retrieve(pertanyaan, k=3, wajib_sumber=wajib_sumber)
    if not hasil:
        logger.info("RAG tidak dipakai (skor tertinggi %.3f)", skor)
        return None, ""
    teks = "\n\n".join(f"[{i+1}] ({h[1]}) {h[0]}" for i, h in enumerate(hasil))
    refs = ", ".join(sorted({h[1] for h in hasil}))
    return "BASIS PENGETAHUAN:\n" + teks, refs


def _template(pertanyaan: str, data: Optional[RingkasanData], hasil_prediksi: Optional[dict],
              kutipan: Optional[str], galat: str) -> str:
    baris = [f"Asisten AI sedang tidak tersedia ({galat}). Rangkuman otomatis:"]
    if data is not None:
        baris.append(fallback.template_summary(data))
    if hasil_prediksi is not None:
        total = hasil_prediksi["total_omzet"]
        porsi = sum(i["estimasi_porsi"] for i in hasil_prediksi["forecast"])
        baris.append(
            f"Estimasi omzet {len(hasil_prediksi['forecast'])} hari ke depan: "
            f"{fallback.rp(total)} ({porsi} porsi; estimasi, bukan kepastian)."
        )
    if kutipan:
        baris.append("Informasi dari basis pengetahuan:\n" + kutipan.split("\n\n")[0])
    if len(baris) == 1:
        baris.append("Belum ada data yang bisa dirangkum.")
    return "\n".join(baris)


def jawab(
    pertanyaan: str,
    data: Optional[RingkasanData] = None,
    riwayat: Optional[list[dict]] = None,
    intent: Optional[str] = None,
) -> dict:
    """Jawab pertanyaan dengan menggabungkan konteks yang tersedia.

    Return dict: jawaban, sumber, catatan, forecast (opsional).
    """
    bagian: list[str] = []
    sumber: list[str] = []
    catatan: list[str] = []
    hasil_prediksi: Optional[dict] = None
    kutipan: Optional[str] = None

    if butuh_prediksi(pertanyaan):
        try:
            hasil_prediksi = forecast.predict(hari=7, riwayat=riwayat)
            bagian.append(_blok_prediksi(hasil_prediksi))
            sumber.append("prediksi")
            if hasil_prediksi.get("catatan"):
                catatan.append(hasil_prediksi["catatan"])
        except (RuntimeError, ValueError) as e:
            logger.info("Prediksi tidak bisa dipakai: %s", e)
            catatan.append(f"model prediksi tidak tersedia: {e}")

    if data is not None:
        bagian.append("DATA PENJUALAN:\n" + data.model_dump_json(indent=2))
        sumber.append("data")

    if butuh_rag(pertanyaan, intent):
        q_lower = (pertanyaan or "").lower()
        wajib = ("menu.md",) if intent == "tanya_produk" or any(k in q_lower for k in SINYAL_MENU) else ()
        kutipan, refs = _blok_rag(pertanyaan, wajib_sumber=wajib)
        if kutipan:
            bagian.append(kutipan)
            sumber.append(f"rag: {refs}")

    if not bagian:
        return {
            "jawaban": PESAN_KOSONG,
            "sumber": "ditolak",
            "catatan": "; ".join(catatan) or "tidak ada konteks relevan",
            "forecast": None,
        }

    pesan = prompts.build_assistant_message(bagian, pertanyaan)
    try:
        text = llm.chat(prompts.ASSISTANT_SYSTEM, pesan)
        sumber_akhir = "llm"
    except llm.LLMUnavailable as e:
        logger.info("LLM tidak tersedia untuk asisten: %s", e)
        text = _template(pertanyaan, data, hasil_prediksi, kutipan, str(e))
        sumber_akhir = "template"
        catatan.append(str(e))

    return {
        "jawaban": text,
        "sumber": sumber_akhir,
        "catatan": "; ".join(sumber + catatan) if (sumber or catatan) else None,
        "forecast": hasil_prediksi["forecast"] if hasil_prediksi else None,
    }
