"""Jalankan dari root proyek: python -m scripts.build_index"""
from dotenv import load_dotenv
load_dotenv()
from app.rag.store import build_index
print("Chunk terindeks:", build_index())
