"""Chunking dokumen knowledge base dan vector store (ChromaDB lokal)."""
import logging
import os
import re
import threading
from pathlib import Path
from typing import List, Tuple

import chromadb

from . import embedder
from .embedder import get_embedder

logger = logging.getLogger(__name__)

# Path di-anchor ke root proyek agar tidak bergantung pada CWD
# (penting saat service dipindah ke subfolder monorepo, mis. capstone-asah-2026/ai-service).
PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _resolve_dir(env_name: str, default: str) -> Path:
    raw = os.getenv(env_name, "").strip()
    p = Path(raw).expanduser() if raw else PROJECT_ROOT / default
    if not p.is_absolute():
        p = PROJECT_ROOT / p
    return p


KB_DIR = _resolve_dir("RAG_KB_DIR", "knowledge")
DB_DIR = _resolve_dir("RAG_DB_DIR", ".chroma")
COLLECTION = "business_kb"

# Wajib RLock: build_index() bisa dipanggil dari dalam search().
_BUILD_LOCK = threading.RLock()


def embedding_signature() -> str:
    """Identitas backend embedding yang dipakai untuk membangun indeks.

    Disimpan di metadata koleksi supaya pergantian backend/model/dimensi terdeteksi
    dan indeks dibangun ulang otomatis (mencegah skor sampah tanpa error).
    """
    backend = embedder.backend_name()
    model = embedder.model_name()
    if backend == "hashing":
        return f"{backend}/{model}/{embedder.HASHING_VERSION}/dim={embedder.embedding_dim()}"
    return f"{backend}/{model}"


def load_chunks() -> List[Tuple[str, str, str]]:
    """Pecah setiap file .md per sub-judul (##). Return (id, teks, sumber)."""
    if not KB_DIR.is_dir():
        logger.warning("Folder knowledge base tidak ditemukan: %s", KB_DIR)
        return []
    chunks = []
    for f in sorted(KB_DIR.glob("*.md")):
        text = f.read_text(encoding="utf-8")
        title = ""
        m = re.match(r"#\s+(.+)", text)
        if m:
            title = m.group(1).strip()
        parts = re.split(r"\n(?=##\s)", text)
        for i, p in enumerate(parts):
            lines = [l for l in p.strip().splitlines() if not l.startswith(">")]
            body = "\n".join(lines).strip()
            if body.startswith("# ") and "\n" not in body:
                continue  # hanya judul dokumen
            if len(body) < 20:
                continue
            # sertakan judul dokumen agar konteks tidak hilang
            if not body.startswith("# ") and title:
                body = f"{title} - {body.lstrip('# ').strip()}" if body.startswith("##") else f"{title}\n{body}"
            chunks.append((f"{f.stem}-{i}", body, f.name))
    return chunks


def _client():
    return chromadb.PersistentClient(path=str(DB_DIR))


def _build_index_locked(client) -> "chromadb.api.models.Collection.Collection":
    chunks = load_chunks()
    emb = get_embedder()
    sig = embedding_signature()
    try:
        client.delete_collection(COLLECTION)
    except Exception as exc:  # koleksi belum ada (normal saat pertama kali)
        logger.debug("Koleksi %s belum ada: %s", COLLECTION, exc)
    col = client.create_collection(
        COLLECTION,
        metadata={"hnsw:space": "cosine", "embedding": sig},
    )
    if chunks:
        col.add(
            ids=[c[0] for c in chunks],
            documents=[c[1] for c in chunks],
            metadatas=[{"sumber": c[2]} for c in chunks],
            embeddings=emb.embed([c[1] for c in chunks]),
        )
    logger.info("Indeks RAG dibangun ulang: %d chunk, embedding=%s", len(chunks), sig)
    return col


def build_index() -> int:
    """Bangun ulang indeks. Aman dipanggil bersamaan (dilindungi lock)."""
    with _BUILD_LOCK:
        col = _build_index_locked(_client())
        return col.count()


def _get_collection(client):
    """Ambil koleksi; bangun ulang bila hilang atau signature embedding berubah."""
    try:
        col = client.get_collection(COLLECTION)
    except Exception:
        logger.info("Indeks RAG belum ada; membangun ulang")
        return _build_index_locked(client)

    stored = str((col.metadata or {}).get("embedding", ""))
    current = embedding_signature()
    if stored != current:
        logger.warning(
            "Indeks RAG dibuat dengan embedding '%s' tapi konfigurasi sekarang '%s'; rebuild",
            stored or "(tidak diketahui)", current,
        )
        return _build_index_locked(client)
    return col


def search(query: str, k: int = 3):
    """Return list of (teks, sumber, skor) dengan skor = 1 - jarak kosinus."""
    client = _client()
    with _BUILD_LOCK:
        col = _get_collection(client)
    if col.count() == 0:
        logger.warning("Indeks RAG kosong (tidak ada chunk knowledge base)")
        return []

    res = col.query(query_embeddings=get_embedder().embed([query]), n_results=k)
    out = []
    for doc, meta, dist in zip(res["documents"][0], res["metadatas"][0], res["distances"][0]):
        out.append((doc, meta["sumber"], 1 - dist))
    return out


def chunks_by_source(sumber: str):
    """Return semua teks chunk milik satu file knowledge base.

    Dipakai untuk memastikan dokumen yang wajib ikut konteks (mis. menu.md
    untuk pertanyaan harga/minuman) tetap terambil walau skor vektornya rendah.
    """
    client = _client()
    with _BUILD_LOCK:
        col = _get_collection(client)
    if col.count() == 0:
        return []
    res = col.get(where={"sumber": sumber})
    return list(res.get("documents") or [])
