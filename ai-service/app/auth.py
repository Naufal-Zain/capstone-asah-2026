"""Autentikasi sederhana memakai header X-API-Key.

Dipakai Laravel sebagai pemanggil utama (server-to-server). Endpoint
OpenAI-compatible (`/v1/...`) juga menerima `Authorization: Bearer <key>`
karena klien OpenAI umumnya mengirim header tersebut. Jika `AI_SERVICE_KEY`
kosong, autentikasi dimatikan supaya pengembangan lokal tidak ribet — tetapi
service akan mencatat peringatan saat start.
"""
import hmac
import logging
import os

from fastapi import Header, HTTPException

logger = logging.getLogger(__name__)


def auth_enabled() -> bool:
    return bool(os.getenv("AI_SERVICE_KEY", "").strip())


def _tolak() -> HTTPException:
    logger.warning("Permintaan ditolak: API key tidak valid")
    return HTTPException(
        status_code=401,
        detail="API key tidak valid",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _cek(token: str | None) -> None:
    expected = os.getenv("AI_SERVICE_KEY", "").strip()
    if not expected:
        return
    if not token or not hmac.compare_digest(token, expected):
        raise _tolak()


def verify_api_key(x_api_key: str | None = Header(default=None, alias="X-API-Key")) -> None:
    """Validasi header `X-API-Key` (perbandingan constant-time)."""
    _cek(x_api_key)


def verify_api_key_or_bearer(
    x_api_key: str | None = Header(default=None, alias="X-API-Key"),
    authorization: str | None = Header(default=None),
) -> None:
    """Validasi `X-API-Key` atau `Authorization: Bearer <key>`."""
    token = x_api_key
    if not token and authorization:
        skema, _, nilai = authorization.partition(" ")
        if skema.lower() == "bearer":
            token = nilai.strip()
    _cek(token)
