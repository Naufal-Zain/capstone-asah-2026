"""Tiket keluhan → diteruskan ke pemilik usaha (admin).

Keluhan yang masuk lewat `/ai/chat` (intent `keluhan`) dicatat ke
`logs/keluhan.jsonl` dengan nomor tiket `KEL-YYYYMMDD-XXXX`. Pengguna aplikasi
adalah **kasir dan admin/pemilik**; keluhan adalah kendala transaksi/aplikasi
yang dilaporkan kasir. Pemilik usaha membacanya lewat `GET /ai/keluhan`
(atau `/api/ai/keluhan` di Laravel, khusus admin) dan menandai selesai lewat
`PATCH /ai/keluhan/{tiket}`. Satu baris JSON per keluhan, tanpa database
tambahan.

Lokasi file bisa diubah lewat env `KELUHAN_LOG_PATH` (dipakai test).
"""
from __future__ import annotations

import contextlib
import json
import logging
import os
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_LOG = ROOT / "logs" / "keluhan.jsonl"

_lock = threading.Lock()


def log_path() -> Path:
    return Path(os.getenv("KELUHAN_LOG_PATH") or DEFAULT_LOG)


@contextlib.contextmanager
def _kunci_berkas(path: Path):
    """Lock eksklusif lintas proses untuk file JSONL tiket.

    `threading.Lock` hanya melindungi satu proses; deployment Gunicorn/Uvicorn
    memakai beberapa worker. Tanpa lock file, dua worker bisa saling menimpa
    saat satu menambah tiket dan yang lain menulis ulang status.
    """
    lock_path = path.with_name(path.name + ".lock")
    lock_path.parent.mkdir(parents=True, exist_ok=True)

    with lock_path.open("a+b") as berkas:
        terkunci = False
        try:
            if os.name == "nt":
                import msvcrt

                berkas.seek(0)
                msvcrt.locking(berkas.fileno(), msvcrt.LK_LOCK, 1)
            else:
                import fcntl

                fcntl.flock(berkas.fileno(), fcntl.LOCK_EX)
            terkunci = True
            yield
        finally:
            if terkunci:
                if os.name == "nt":
                    berkas.seek(0)
                    msvcrt.locking(berkas.fileno(), msvcrt.LK_UNLCK, 1)
                else:
                    fcntl.flock(berkas.fileno(), fcntl.LOCK_UN)


def catat(
    teks: str,
    confidence: Optional[float] = None,
    kanal: str = "chat",
) -> dict:
    """Simpan satu keluhan sebagai tiket baru. Return entri yang ditulis."""
    sekarang = datetime.now()
    entri = {
        "tiket": f"KEL-{sekarang:%Y%m%d}-{uuid.uuid4().hex[:4].upper()}",
        "waktu": sekarang.isoformat(timespec="seconds"),
        "teks": (teks or "").strip(),
        "status": "baru",
        "kanal": kanal,
        "confidence": round(float(confidence), 4) if confidence is not None else None,
    }

    path = log_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with _lock, _kunci_berkas(path), path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(entri, ensure_ascii=False) + "\n")

    logger.info("Keluhan dicatat sebagai tiket %s", entri["tiket"])
    return entri


def daftar(limit: int = 50, status: Optional[str] = None) -> list[dict]:
    """Baca tiket terbaru lebih dulu. `status` opsional: baru/selesai."""
    path = log_path()
    if not path.exists():
        return []

    entri: list[dict] = []
    with _lock, path.open(encoding="utf-8") as f:
        for nomor, baris in enumerate(f, start=1):
            baris = baris.strip()
            if not baris:
                continue
            try:
                data = json.loads(baris)
            except json.JSONDecodeError:
                logger.warning("Baris %d di %s rusak, dilewati", nomor, path)
                continue
            if not isinstance(data, dict):
                logger.warning("Baris %d di %s bukan objek, dilewati", nomor, path)
                continue
            entri.append(data)

    if status:
        entri = [e for e in entri if e.get("status") == status]
    return list(reversed(entri))[: max(limit, 0)]


def tandai_selesai(tiket: str, status: str = "selesai") -> Optional[dict]:
    """Ubah status satu tiket. Return entri terbaru atau None bila tidak ada.

    File JSONL ditulis ulang (bukan append) karena status melekat pada baris
    tiket yang sama; penulisan dilakukan ke file sementara lalu di-`replace`
    agar tidak ada baris setengah jadi bila proses terhenti.
    """
    path = log_path()
    if not path.exists():
        return None

    kunci = (tiket or "").strip().upper()
    diubah: Optional[dict] = None
    baris_baru: list[str] = []

    with _lock, _kunci_berkas(path):
        with path.open(encoding="utf-8") as f:
            for baris in f:
                baris = baris.strip()
                if not baris:
                    continue
                try:
                    entri = json.loads(baris)
                except json.JSONDecodeError:
                    baris_baru.append(baris)
                    continue
                if not isinstance(entri, dict):
                    baris_baru.append(baris)
                    continue
                if str(entri.get("tiket", "")).upper() == kunci:
                    entri["status"] = status
                    entri["diperbarui"] = datetime.now().isoformat(timespec="seconds")
                    diubah = entri
                    baris_baru.append(json.dumps(entri, ensure_ascii=False))
                else:
                    baris_baru.append(baris)

        if diubah is None:
            return None

        sementara = path.with_suffix(path.suffix + ".tmp")
        sementara.write_text("\n".join(baris_baru) + "\n", encoding="utf-8")
        for percobaan in range(10):
            try:
                sementara.replace(path)
                break
            except PermissionError:
                # Windows: file tujuan bisa sedang dibuka proses lain.
                if percobaan == 9:
                    raise
                time.sleep(0.05)

    logger.info("Tiket %s ditandai %s", tiket, status)
    return diubah
