"""Klasifikasi intent untuk Capstone AI Service.

Dua lapis:

1. **Model terlatih** (`models/intent_classifier.pkl`): TF-IDF kata + karakter +
   Logistic Regression, dilatih oleh `scripts/train_intent.py` dari
   `data/intent_dataset.tsv` (298 kalimat berlabel, 5 kelas).
2. **Fallback aturan kata kunci**: dipakai bila file model tidak ada, gagal
   dimuat, atau keyakinan model di bawah `INTENT_MIN_CONFIDENCE` (default 0,40).
   Dengan begitu service tetap jalan tanpa artefak model.

Intent yang didukung (pengguna aplikasi hanya kasir dan admin/pemilik):

    tanya_produk    — pengelolaan data menu & SOP/panduan aplikasi (staf internal)
    tanya_penjualan — pertanyaan omzet, transaksi, prediksi, stok (khusus pemilik)
    pemesanan       — pencatatan pesanan/transaksi oleh kasir
    keluhan         — kendala transaksi/aplikasi yang diteruskan ke pemilik
    lainnya         — sapaan, obrolan umum, atau topik di luar bisnis

Hasil klasifikasi dipakai `/ai/chat` untuk merutekan pertanyaan: panduan/menu →
RAG, penjualan → LLM + data, pemesanan → arahan menu Transaksi, keluhan → tiket
pemilik usaha. Tidak ada akun pelanggan; asisten dipakai staf internal.
"""
from __future__ import annotations

import logging
import os
import re
from pathlib import Path
from typing import Dict, Optional, Tuple

logger = logging.getLogger(__name__)

MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "intent_classifier.pkl"
DEFAULT_MIN_CONFIDENCE = 0.40

# Urutan prioritas aturan: intent pertama yang cocok menang.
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


def classify_rules(text: str) -> dict:
    """Klasifikasi berbasis aturan kata kunci (tanpa memuat model).

    Dipakai sebagai fallback dan sebagai pembanding pada `scripts/train_intent.py`.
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


# ── Model terlatih ───────────────────────────────────────────────────────────

# None = belum dicoba, False = tidak tersedia, dict = artefak joblib.
_artifact: Optional[dict] | bool = None
_load_error: Optional[str] = None


def _min_confidence() -> float:
    try:
        return float(os.getenv("INTENT_MIN_CONFIDENCE", DEFAULT_MIN_CONFIDENCE))
    except ValueError:
        return DEFAULT_MIN_CONFIDENCE


def _load_model() -> Optional[dict]:
    """Muat artefak sekali (lazy). Kembalikan None bila model tidak dipakai."""
    global _artifact, _load_error
    if _artifact is not None:
        return _artifact or None
    if os.getenv("INTENT_BACKEND", "").strip().lower() == "rules":
        _artifact = False
        return None
    if not MODEL_PATH.exists():
        logger.info("Model intent tidak ada (%s); memakai aturan kata kunci", MODEL_PATH)
        _artifact = False
        return None

    try:
        import joblib

        paket = joblib.load(MODEL_PATH)
        if "pipeline" not in paket:
            raise ValueError("artefak tidak berisi 'pipeline'")
        _artifact = paket
        logger.info(
            "Model intent dimuat: %s (accuracy %.3f)",
            paket.get("nama_model", "tfidf-logreg"),
            paket.get("metrics", {}).get("accuracy", 0.0),
        )
    except Exception as exc:  # noqa: BLE001 - service tetap jalan dengan aturan
        _load_error = str(exc)
        _artifact = False
        logger.warning("Model intent gagal dimuat (%s); memakai aturan kata kunci", exc)
    return _artifact or None


def reload() -> None:
    """Paksa muat ulang artefak (dipakai test dan setelah training ulang)."""
    global _artifact, _load_error
    _artifact = None
    _load_error = None


def _predict_model(paket: dict, text: str) -> Optional[dict]:
    pipeline = paket["pipeline"]
    proba = pipeline.predict_proba([text])[0]
    classes = list(pipeline.classes_)
    idx = int(proba.argmax())
    scores = {
        label: round(float(p), 4)
        for label, p in zip(classes, proba)
        if p >= 0.01
    }
    return _result(classes[idx], float(proba[idx]), scores)


def classify(text: str) -> dict:
    """Klasifikasikan teks ke intent (model, fallback aturan bila perlu).

    Return:
        {
            "intent": str,        # label intent
            "confidence": float,  # 0.0–1.0
            "all_scores": dict    # probabilitas/skor semua intent
        }
    """
    text = (text or "").strip()
    if not text:
        return _result("tidak_dikenali", 0.0, {})

    paket = _load_model()
    if paket is not None:
        try:
            hasil = _predict_model(paket, text)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Prediksi intent gagal: %s", exc)
            hasil = None
        if hasil is not None and hasil["confidence"] >= _min_confidence():
            return hasil

    return classify_rules(text)


def backend() -> str:
    """Nama backend yang aktif: 'tfidf-logreg' atau 'rules'."""
    return "tfidf-logreg" if _load_model() is not None else "rules"


def info() -> dict:
    """Ringkasan model untuk `/health` dan README."""
    paket = _load_model()
    if paket is None:
        return {
            "backend": "rules",
            "min_confidence": _min_confidence(),
            "catatan": _load_error or "artefak model tidak tersedia",
        }
    return {
        "backend": "tfidf-logreg",
        "nama_model": paket.get("nama_model", "tfidf-logreg"),
        "min_confidence": _min_confidence(),
        "trained_at": paket.get("trained_at"),
        "dataset": paket.get("dataset"),
        "metrics": paket.get("metrics"),
    }
