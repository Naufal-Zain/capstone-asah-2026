"""Pembuat embedding. Pilih lewat env EMBEDDING_BACKEND:

- "hashing" (disarankan untuk KB kecil): tanpa unduhan, tanpa key, tanpa kompilasi
  C++. Kualitas lebih rendah (kecocokan kata) tetapi cukup untuk basis pengetahuan
  yang kecil dan kosakatanya sempit.
- "sentence-transformers": lebih akurat, butuh `pip install -r requirements-rag.txt`
  dan unduhan model beberapa ratus MB saat pertama dipakai.
"""
import os
from typing import List

DEFAULT_ST_MODEL = "paraphrase-multilingual-MiniLM-L12-v2"
DEFAULT_DIM = 4096

# Versi konfigurasi hashing; ubah bila stopword/n-gram berubah agar indeks
# lama otomatis dibangun ulang (lihat store.embedding_signature).
HASHING_VERSION = "v2"

# Stopword Indonesia + Inggris yang paling sering memicu false positive pada
# retrieval berbasis kata ("cara install windows" vs "cara menutup shift").
STOPWORDS = [
    "yang", "dan", "di", "ke", "dari", "untuk", "dengan", "pada", "adalah", "itu",
    "ini", "atau", "juga", "akan", "bisa", "dapat", "apa", "apakah", "berapa",
    "bagaimana", "cara", "saja", "tidak", "belum", "sudah", "saya", "kami", "kita",
    "anda", "kamu", "nya", "ada", "oleh", "saat", "jika", "kalau", "agar", "supaya",
    "the", "a", "an", "to", "of", "in", "is", "are", "was", "were", "what", "how",
    "who", "why", "when", "where", "and", "or", "for", "on", "at", "with", "do",
]


def backend_name() -> str:
    return (os.getenv("EMBEDDING_BACKEND", "sentence-transformers").strip().lower()
            or "sentence-transformers")


def model_name() -> str:
    if backend_name() == "hashing":
        return "hashing"
    return os.getenv("EMBEDDING_MODEL", "").strip() or DEFAULT_ST_MODEL


def embedding_dim() -> int:
    try:
        return int(os.getenv("EMBEDDING_DIM", str(DEFAULT_DIM)))
    except ValueError:
        return DEFAULT_DIM


class HashingEmbedder:
    name = "hashing"

    def __init__(self, dim: int = DEFAULT_DIM):
        from sklearn.feature_extraction.text import HashingVectorizer
        self.dim = dim
        self.vec = HashingVectorizer(n_features=dim, alternate_sign=False, norm="l2",
                                     ngram_range=(1, 2), analyzer="word", lowercase=True,
                                     stop_words=STOPWORDS)

    def embed(self, texts: List[str]) -> List[List[float]]:
        return self.vec.transform(texts).toarray().tolist()


class STEmbedder:
    def __init__(self, model_name_: str):
        from sentence_transformers import SentenceTransformer  # impor lambat, sengaja lazy
        self.name = model_name_
        self.model = SentenceTransformer(model_name_)

    def embed(self, texts: List[str]) -> List[List[float]]:
        return self.model.encode(texts, normalize_embeddings=True).tolist()


_instance = None


def get_embedder():
    global _instance
    if _instance is None:
        if backend_name() == "hashing":
            _instance = HashingEmbedder(dim=embedding_dim())
        else:
            _instance = STEmbedder(model_name())
    return _instance
