"""Cache in-memory dengan TTL + batas ukuran + thread-safe.

Dipakai untuk menghemat kuota LLM pada `/ai/summary`. Entri kedaluwarsa
dibuang saat diakses dan saat menyimpan, sehingga memori tidak tumbuh tanpa
batas pada proses yang hidup lama.
"""
import threading
import time
from collections import OrderedDict
from typing import Any, Optional


class TTLCache:
    def __init__(self, ttl_seconds: float, max_entries: int = 128):
        self.ttl = float(ttl_seconds)
        self.max_entries = max(1, int(max_entries))
        self._data: "OrderedDict[str, tuple[float, Any]]" = OrderedDict()
        self._lock = threading.Lock()

    def _prune(self, now: float) -> None:
        kedaluwarsa = [k for k, (ts, _) in self._data.items() if now - ts >= self.ttl]
        for k in kedaluwarsa:
            del self._data[k]

    def get(self, key: str) -> Optional[Any]:
        now = time.time()
        with self._lock:
            item = self._data.get(key)
            if item is None:
                return None
            ts, value = item
            if now - ts >= self.ttl:
                del self._data[key]
                return None
            self._data.move_to_end(key)
            return value

    def set(self, key: str, value: Any) -> None:
        now = time.time()
        with self._lock:
            self._prune(now)
            self._data[key] = (now, value)
            self._data.move_to_end(key)
            while len(self._data) > self.max_entries:
                self._data.popitem(last=False)

    def clear(self) -> None:
        with self._lock:
            self._data.clear()

    def __len__(self) -> int:
        with self._lock:
            return len(self._data)
