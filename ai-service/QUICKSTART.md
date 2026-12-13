# Capstone AI Service - Quick Start

Panduan singkat untuk memulai development atau deployment.

## Prerequisites
- Python 3.10+
- Groq API Key ([dapatkan gratis](https://console.groq.com/keys))

## Setup Lokal (5 menit)

```bash
# 1. Clone dan masuk ke direktori
cd capstone-ai-service

# 2. Virtual environment
python -m venv .venv
.venv\Scripts\activate  # Windows
# source .venv/bin/activate  # macOS/Linux

# 3. Install dependencies
pip install -r requirements.txt

# 4. Konfigurasi
copy .env.example .env  # Windows
# cp .env.example .env  # macOS/Linux

# Edit .env dan isi:
#   GROQ_API_KEY  -> wajib
#   AI_SERVICE_KEY -> string acak (kosong = auth mati, hanya untuk dev)
notepad .env  # Windows
# nano .env     # macOS/Linux

# 5. Build RAG index (opsional; otomatis dibangun saat query pertama)
python -m scripts.build_index

# 6. Jalankan service
uvicorn app.main:app --reload
```

> Artefak model prediksi (`models/model_prediksi_omzet_harian.pkl`) sudah ikut
> repo. Untuk melatih ulang dengan data terbaru:
> ```bash
> pip install -r requirements.txt
> python -m scripts.train_model --source db
> ```

Buka **http://127.0.0.1:8001/docs** untuk Swagger UI.

## Uji Cepat

```bash
# Health check (publik)
curl http://127.0.0.1:8001/health

# Ringkasan dengan data contoh (publik)
curl http://127.0.0.1:8001/ai/summary/sample

# RAG (basis pengetahuan) — butuh X-API-Key bila AI_SERVICE_KEY diisi
curl -X POST http://127.0.0.1:8001/ai/rag/ask \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <AI_SERVICE_KEY>" \
  -d "{\"pertanyaan\":\"Bagaimana cara mencetak struk?\"}"

# Prediksi omzet 7 hari (model notebook CRISP-DM)
curl -X POST http://127.0.0.1:8001/ai/forecast \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <AI_SERVICE_KEY>" \
  -d "{\"hari\":7}"
```

### Untuk tester (tanpa curl)

```bash
python -m scripts.tanya "Bagaimana cara mencetak struk?"
python -m scripts.tanya --contoh "Berapa omzet periode ini?"
python -m scripts.tanya --forecast
```

Panduan lengkap: **[PANDUAN_TESTER.md](PANDUAN_TESTER.md)**.

## Struktur Proyek

```
capstone-ai-service/
├── app/              # FastAPI application
├── knowledge/        # Basis pengetahuan RAG (.md files)
├── models/           # Artefak model prediksi omzet (.pkl)
├── notebooks/        # Jupyter notebooks (CRISP-DM, RAG)
├── scripts/          # Utility scripts (termasuk train_model.py)
├── .env.example      # Template konfigurasi
└── README.md         # Dokumentasi lengkap
```

## Endpoints Utama

| Method | Path | Fungsi | Auth |
|--------|------|--------|------|
| GET | `/health` | Health check | ❌ |
| POST | `/ai/summary` | Ringkasan penjualan | ✅ |
| POST | `/ai/ask` | Tanya jawab data | ✅ |
| GET | `/ai/summary/sample` | Uji cepat (data contoh) | ❌ |
| POST | `/ai/rag/ask` | Tanya basis pengetahuan | ✅ |
| POST | `/ai/rag/reindex` | Rebuild RAG index | ✅ |
| POST | `/ai/chat` | Chat dengan klasifikasi intent | ✅ |
| POST | `/ai/forecast` | Prediksi omzet harian (model notebook) | ✅ |
| GET | `/v1/models` | Daftar model (shim OpenAI-compatible) | ✅ |
| POST | `/v1/chat/completions` | Proxy chat ke Groq (format OpenAI) | ✅ |

## Test Otomatis

```bash
pip install -r requirements.txt
pytest
```

## Docker (opsional)

```bash
cp .env.example .env      # isi GROQ_API_KEY & AI_SERVICE_KEY
docker compose up -d --build
curl http://127.0.0.1:8001/health
docker compose logs -f ai-service
```

## Troubleshooting

**Import error `dotenv`:**
```bash
pip install -r requirements.txt
```

**Microsoft Visual C++ error (Windows):**
Versi dependensi sekarang memakai wheel prebuilt, jadi build tools tidak perlu.
Jika masih muncul, pastikan venv baru dan jalankan `pip install -r requirements.txt`.
Lihat juga bagian Troubleshooting di [README.md](README.md#-troubleshooting).

**GROQ_API_KEY kosong:**
```bash
# Edit .env dan isi dengan key dari console.groq.com
```

**RAG index kosong:**
```bash
python -m scripts.build_index
```

**Download model lambat:**
```bash
# Download manual sebelum menjalankan:
python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('paraphrase-multilingual-MiniLM-L12-v2')"
```

## Dokumentasi Lengkap

Lihat **[README.md](README.md)** untuk:
- Arsitektur sistem lengkap
- Penjelasan endpoint + contoh request/response
- Konfigurasi RAG + kalibrasi ambang
- Deployment (Docker, VPS, Cloud)
- Security & best practices
- Roadmap pengembangan

## Status Proyek

✅ **Siap integrasi (P0 + P1 + P2 + model ML selesai):**
- Autentikasi `X-API-Key` (endpoint mahal diproteksi)
- `/ai/chat` tidak lagi 500 (fallback rules)
- Instalasi Windows tanpa C++ Build Tools
- Log per request + `X-Request-ID`
- Validasi silang data penjualan (rata-rata, omzet produk, periode, kanal)
- Model prediksi omzet dilatih dari data asli (MAPE 12,12%) + `POST /ai/forecast`
- Asisten terpadu LLM + RAG + model prediksi (`/ai/chat`)
- 57 test otomatis (`pytest`, dijalankan manual — belum ada CI)
- `Dockerfile` + `docker-compose` (non-root, healthcheck)

⚠️ **Belum produksi-ready:**
- UAT dengan pemilik UMKM dan deployment publik belum dilakukan
- Nama produk master belum disamakan dengan data historis
- Estimasi stok masih perkiraan dari konversi porsi, belum validasi dapur

Lihat **Roadmap** di README.md untuk rencana hardening.

---

Dibuat dengan ❤️ untuk UMKM Indonesia
