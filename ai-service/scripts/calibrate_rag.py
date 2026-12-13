"""Kalibrasi RAG_MIN_SCORE untuk basis pengetahuan saat ini.

Jalankan dari root proyek:

    python -m scripts.calibrate_rag

Output: skor tertinggi tiap pertanyaan uji (in-domain vs OOD). Pilih ambang
yang memisahkan keduanya, lalu salin ke `.env` sebagai RAG_MIN_SCORE.
"""
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(PROJECT_ROOT / ".env")

from app.rag import store  # noqa: E402

IN_DOMAIN = [
    "Bagaimana cara mengubah harga menu?",
    "Bagaimana cara menandai menu stok habis?",
    "Bagaimana cara menambah menu baru?",
    "Bagaimana cara mencetak struk?",
    "SOP input transaksi tunai",
    "Bagaimana cara mencatat pesanan GoFood?",
    "Bagaimana cara melihat laporan harian?",
    "Apakah bisa pesan lewat GoFood?",
    "Berapa porsi dalam satu paket?",
    "Apa itu attach rate?",
    "Bagaimana cara refund?",
    "Di mana menu riwayat transaksi?",
]

OOD = [
    "Siapa presiden Indonesia sekarang?",
    "Bagaimana resep rendang?",
    "Berapa kurs dolar hari ini?",
    "Jelaskan teori relativitas",
    "Tuliskan puisi tentang hujan",
    "Siapa pemenang piala dunia 2022?",
    "Terjemahkan good morning ke bahasa Jepang",
    "Berapa tinggi gunung Everest?",
    "Cara install Windows 11",
    "Siapa penemu bola lampu?",
]


def main() -> None:
    print(f"Knowledge base : {store.KB_DIR}")
    print(f"Embedding      : {store.embedding_signature()}")
    print(f"Jumlah chunk   : {store.build_index()}\n")

    in_scores, ood_scores = [], []
    for label, pertanyaan, bucket in (
        [("IN-DOMAIN", q, in_scores) for q in IN_DOMAIN]
        + [("OOD", q, ood_scores) for q in OOD]
    ):
        hits = store.search(pertanyaan, k=3)
        top, sumber = (hits[0][2], hits[0][1]) if hits else (0.0, "-")
        bucket.append(top)
        print(f"{label:<10} {top:.4f}  {pertanyaan}  <- {sumber}")

    print("\nRingkasan:")
    print(f"  in-domain terendah : {min(in_scores):.4f}")
    print(f"  in-domain median   : {sorted(in_scores)[len(in_scores) // 2]:.4f}")
    print(f"  OOD tertinggi      : {max(ood_scores):.4f}")
    print("  Saran ambang       : antara OOD tertinggi dan in-domain median")


if __name__ == "__main__":
    main()
