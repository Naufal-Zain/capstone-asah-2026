"""Konfigurasi pytest.

Semua env harus diatur SEBELUM modul `app` diimpor, karena beberapa modul
membaca konfigurasi saat import (mis. path RAG, cache TTL, rate limiter).
"""
import os
import tempfile

os.environ["AI_SERVICE_KEY"] = "test-key"
os.environ["EMBEDDING_BACKEND"] = "hashing"
os.environ["EMBEDDING_MODEL"] = "hashing"
os.environ["EMBEDDING_DIM"] = "256"          # kecil & cepat untuk test
os.environ["RAG_MIN_SCORE"] = "0.20"
os.environ["RAG_DB_DIR"] = tempfile.mkdtemp(prefix="rag-test-")
os.environ["KELUHAN_LOG_PATH"] = str(
    tempfile.mkdtemp(prefix="keluhan-test-") + "/keluhan.jsonl"
)
os.environ["GROQ_API_KEY"] = "test-key"
os.environ["LLM_MAX_REQUESTS_PER_MINUTE"] = "1000"
os.environ["LLM_MAX_RETRIES"] = "0"
os.environ["LOG_LEVEL"] = "WARNING"
