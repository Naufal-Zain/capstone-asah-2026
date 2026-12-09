# Dockerfile Capstone AI Service
# Build: docker build -t capstone-ai-service .
# Run:   docker run --env-file .env -p 8000:8000 capstone-ai-service

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PORT=8000

WORKDIR /app

# libgomp1 dibutuhkan numpy/scikit-learn (wheel manylinux) saat runtime.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install -r requirements.txt

COPY app ./app
COPY knowledge ./knowledge
# Artefak model prediksi (kecil, ~2 KB). Bila tidak ada, /ai/forecast -> 503.
COPY models ./models

# Jalankan sebagai non-root dan pastikan direktori indeks dapat ditulis.
RUN useradd --create-home --uid 10001 appuser \
    && mkdir -p /app/.chroma \
    && chown -R appuser:appuser /app
USER appuser

EXPOSE 8000

# Healthcheck tanpa curl (image slim tidak menyediakan curl).
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c "import urllib.request,sys; r=urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3); sys.exit(0 if r.status == 200 else 1)"

# Catatan: rate limiter bersifat per proses. Untuk multi-worker, batasi juga
# di sisi Laravel/API gateway.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
