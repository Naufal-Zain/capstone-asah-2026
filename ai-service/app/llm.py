"""Klien LLM (Groq, API kompatibel OpenAI) dengan rate limit & retry sederhana."""
import logging
import os
import threading
import time
from collections import deque

import httpx

logger = logging.getLogger(__name__)

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


class LLMUnavailable(Exception):
    """LLM tidak bisa dipakai (key kosong, timeout, kuota habis, atau error lain)."""


class RateLimiter:
    """Pembatas sliding-window 60 detik yang thread-safe.

    Catatan: batas ini per proses. Jika service dijalankan dengan beberapa worker
    (`--workers N`), batas efektif menjadi N x `max_per_minute`. Untuk produksi
    multi-worker, gunakan rate limit di sisi Groq/API gateway.
    """

    def __init__(self, max_per_minute: int):
        self.max = max(1, int(max_per_minute))
        self.hits: deque[float] = deque()
        self._lock = threading.Lock()

    def allow(self) -> bool:
        now = time.time()
        with self._lock:
            while self.hits and now - self.hits[0] > 60:
                self.hits.popleft()
            if len(self.hits) >= self.max:
                return False
            self.hits.append(now)
            return True


_limiter: RateLimiter | None = None
_limiter_lock = threading.Lock()


def _get_limiter() -> RateLimiter:
    global _limiter
    if _limiter is None:
        with _limiter_lock:
            if _limiter is None:
                try:
                    limit = int(os.getenv("LLM_MAX_REQUESTS_PER_MINUTE", "20"))
                except ValueError:
                    limit = 20
                _limiter = RateLimiter(limit)
    return _limiter


def _max_retries() -> int:
    try:
        return max(0, int(os.getenv("LLM_MAX_RETRIES", "1")))
    except ValueError:
        return 1


def timeout_seconds() -> float:
    try:
        return float(os.getenv("LLM_TIMEOUT_SECONDS", "15"))
    except ValueError:
        return 15.0


def request_headers() -> dict[str, str]:
    """Header ke Groq sekaligus cek API key + rate limit lokal."""
    key = os.getenv("GROQ_API_KEY", "").strip()
    if not key:
        raise LLMUnavailable("GROQ_API_KEY belum diisi")
    if not _get_limiter().allow():
        raise LLMUnavailable("Batas permintaan per menit tercapai")
    return {"Authorization": f"Bearer {key}"}


def error_detail(r: httpx.Response) -> str:
    """Ambil pesan error dari Groq, dibatasi panjangnya."""
    try:
        body = r.json()
        msg = body.get("error", {}).get("message") if isinstance(body, dict) else None
        if msg:
            return str(msg)[:200]
    except (ValueError, AttributeError):
        pass
    return (r.text or "").strip()[:200]


def chat(system: str, user: str) -> str:
    headers = request_headers()

    payload = {
        "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "temperature": 0.2,
        "max_tokens": 600,
    }
    timeout = timeout_seconds()

    retries = _max_retries()
    r: httpx.Response | None = None
    for attempt in range(retries + 1):
        try:
            r = httpx.post(
                GROQ_URL,
                json=payload,
                headers=headers,
                timeout=timeout,
            )
        except httpx.TimeoutException as e:
            raise LLMUnavailable("LLM timeout") from e
        except httpx.HTTPError as e:
            raise LLMUnavailable(f"Gagal menghubungi LLM: {type(e).__name__}") from e

        # Retry hanya untuk gangguan sementara (rate limit / 5xx).
        if (r.status_code == 429 or 500 <= r.status_code < 600) and attempt < retries:
            delay = min(2.0, 0.5 * (2 ** attempt))
            logger.warning(
                "Groq status %s (percobaan %d/%d); coba lagi dalam %.1fs",
                r.status_code, attempt + 1, retries + 1, delay,
            )
            time.sleep(delay)
            continue
        break

    if r is None:  # pragma: no cover - loop selalu menetapkan r
        raise LLMUnavailable("Tidak ada respons dari LLM")
    if r.status_code == 429:
        raise LLMUnavailable("Kuota/rate limit Groq tercapai: " + error_detail(r))
    if r.status_code >= 400:
        raise LLMUnavailable(f"Groq status {r.status_code}: {error_detail(r)}")

    try:
        return r.json()["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, ValueError, AttributeError) as e:
        raise LLMUnavailable("Respons LLM tidak sesuai format") from e
