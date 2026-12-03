"""Klasifikasi intent untuk Capstone AI Service (berbasis aturan kata kunci).

Intent yang didukung:

    tanya_produk    — pertanyaan seputar menu, harga, topping, stok produk
    tanya_penjualan — pertanyaan seputar omzet, transaksi, prediksi bisnis
    pemesanan       — permintaan memesan / order produk
    keluhan         — keluhan, komplain, masalah pesanan atau layanan

Tidak ada model biner: aturan ini deterministik, cepat, dan tidak menambah
dependensi. Cukup untuk routing `/ai/chat` sebelum LLM/RAG/prediksi dipanggil.
"""
import re
from typing import Dict, Tuple

# Urutan prioritas: intent pertama yang cocok menang.
# Keluhan & pemesanan didahulukan karena sering memuat kata produk
# (mis. "pesanan paket 22K saya salah").
PRIORITY = ("keluhan", "pemesanan", "tanya_penjualan", "tanya_produk")

KEYWORDS: Dict[str, Tuple[str, ...]] = {
    "keluhan": (
        "komplain", "keluhan", "kecewa", "mengecewakan", "salah", "keliru",
        "rusak", "basi", "dingin", "hambar", "pahit", "lama", "lama sekali",
        "telat", "terlambat", "kurang", "tidak sesuai", "nggak sesuai", "belum sampai",
        "belum diterima", "hilang", "refund", "uang kembali", "ganti rugi",
        "terlalu mahal", "kemahalan", "harga mahal",
        "pelayanan buruk", "kasir tidak ramah", "kotor", "bau",
    ),
    "pemesanan": (
        "pesan", "pesanan", "pemesanan", "order", "pre-order", "preorder",
        "beli", "membeli", "mau beli", "minta", "antar", "diantar", "kirim",
        "dikirim", "booking", "reservasi", "tambah pesanan", "bisa pesan",
        "dipesan", "checkout", "cod",
    ),
    "tanya_penjualan": (
        "omzet", "penjualan", "transaksi", "pendapatan", "untung", "laba",
        "rugi", "prediksi", "forecast", "proyeksi", "stok", "bahan baku",
        "laris", "terlaris", "terjual", "tren", "kanal", "channel", "gofood",
        "grabfood", "shopeefood", "whatsapp", "qris", "tunai", "aov", "mape",
        "mae", "target", "capai target", "minggu ini", "bulan ini", "tahun ini",
        "hari ini", "kemarin", "bandingkan", "naik", "turun",
        # Metrik, insight, dan pertanyaan operasional yang dijawab dari KB
        "jam", "ramai", "sibuk", "puncak", "peak", "attach", "buffer",
        "metrik", "akurasi", "baseline", "r kuadrat", "r2", "insight",
        "rekomendasi", "saran", "strategi", "bundling", "pelanggan",
        "loyalitas", "promosi",
    ),
    "tanya_produk": (
        "menu", "harga", "paket", "topping", "toping", "makanan", "lauk",
        "nasi", "minuman", "rasa", "porsi",
        "ukuran", "isian", "ceker", "tulang", "sayap", "kikil", "tetelan",
        "jamur", "enoki", "indomie", "bakso", "teh", "kopi", "es", "promo",
        "diskon", "varian", "bahan", "komposisi", "level", "pedas", "halal",
        "berapa harga", "ada apa saja",
    ),
}


def _compile_keywords() -> Dict[str, Tuple[re.Pattern, ...]]:
    """Precompile kata kunci.

    - Frasa (mengandung spasi) & kata panjang: cocok sebagai substring,
      supaya bentuk berimbuhan seperti "memesan" tetap tertangkap.
    - Kata pendek (<= 3 huruf, mis. "es", "teh", "aov"): wajib word-boundary
      agar tidak salah cocok di tengah kata lain ("prESiden").
    """
    compiled: Dict[str, Tuple[re.Pattern, ...]] = {}
    for intent, kws in KEYWORDS.items():
        patterns = []
        for kw in kws:
            if " " in kw or len(kw) >= 4:
                patterns.append(re.compile(re.escape(kw)))
            else:
                patterns.append(re.compile(rf"\b{re.escape(kw)}\b"))
        compiled[intent] = tuple(patterns)
    return compiled


_KEYWORD_PATTERNS = _compile_keywords()


def _result(intent: str, confidence: float, scores: Dict[str, float]) -> dict:
    return {
        "intent": intent,
        "confidence": round(float(confidence), 4),
        "all_scores": scores,
    }


def classify(text: str) -> dict:
    """Klasifikasikan teks ke intent.

    Return:
        {
            "intent": str,        # label intent
            "confidence": float,  # 0.0–1.0
            "all_scores": dict    # skor semua intent yang cocok
        }
    """
    text = (text or "").strip()
    if not text:
        return _result("tidak_dikenali", 0.0, {})

    lower = text.lower()
    hits = {
        intent: sum(1 for pat in pats if pat.search(lower))
        for intent, pats in _KEYWORD_PATTERNS.items()
    }
    best_intent = next((i for i in PRIORITY if hits.get(i, 0) > 0), None)
    if best_intent is None:
        return _result("tidak_dikenali", 0.0, {})

    total = sum(hits.values())
    scores = {i: round(h / total, 4) for i, h in hits.items() if h > 0}
    # 1 kata kunci = 0.55, tiap tambahan +0.10, maksimal 0.90
    confidence = min(0.90, 0.55 + 0.10 * (hits[best_intent] - 1))
    return _result(best_intent, confidence, scores)


def backend() -> str:
    """Nama backend yang aktif (selalu 'rules')."""
    return "rules"
