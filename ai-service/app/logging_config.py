"""Konfigurasi logging aplikasi.

Level diatur lewat env `LOG_LEVEL` (default INFO). Format ringkas supaya log
mudah dibaca di terminal maupun saat dikumpulkan Laravel/journalctl.
"""
import logging
import os

_FORMAT = "%(asctime)s %(levelname)-7s %(name)s: %(message)s"


def setup_logging() -> None:
    level_name = os.getenv("LOG_LEVEL", "INFO").strip().upper() or "INFO"
    level = getattr(logging, level_name, logging.INFO)

    root = logging.getLogger()
    if not root.handlers:
        logging.basicConfig(level=level, format=_FORMAT, datefmt="%Y-%m-%d %H:%M:%S")
    else:
        root.setLevel(level)
        # Pastikan logger aplikasi memakai handler yang sudah ada (mis. uvicorn).
        logging.getLogger("app").setLevel(level)

    # httpx mencatat setiap request HTTP ke Groq; terlalu berisik di INFO.
    logging.getLogger("httpx").setLevel(logging.WARNING)
