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
- Batasan dan status proyek

## Status Proyek

✅ **Selesai dan siap diuji:**
- Autentikasi `X-API-Key` untuk endpoint mahal; hanya `/health` dan `/ai/summary/sample` yang publik.
- Model intent terlatih (TF-IDF + Logistic Regression, 5 kelas, 298 kalimat): accuracy uji 0,9833; CV macro-F1 0,8872.
- Routing chat: `tanya_produk` → RAG, `tanya_penjualan` → LLM + data, `pemesanan` → arahan Kasir, `keluhan` → tiket pemilik, `lainnya` → ditolak.
- RAG default (lokal/`Dockerfile`) memakai `sentence-transformers` (`paraphrase-multilingual-MiniLM-L12-v2`) + ChromaDB, 54 chunk, ambang `RAG_MIN_SCORE=0.35`. Deployment free tier memakai `hashing` (`Dockerfile.render`, ambang 0.20).
- Model prediksi omzet dari data asli: MAE Rp207.560, MAPE 12,12%, R² 0,5685 + `POST /ai/forecast`.
- Tiket keluhan `GET/PATCH /ai/keluhan` dengan lock lintas proses.
- 57 test `pytest` + 17 test Laravel (8 khusus AI), dijalankan manual.
- `Dockerfile`, `Dockerfile.render`, dan `docker-compose.yml` (non-root, healthcheck).
- Deployment online: frontend di Vercel, backend + AI Service di Railway (MySQL Railway).
- UAT dengan pemilik UMKM (12 Desember 2026): seluruh skenario lulus.
- Integrasi Laravel + React lengkap: insight, forecast, chat, serta halaman Keluhan khusus admin.

⚠️ **Belum selesai:**
- CI GitHub Actions belum dikonfigurasi.
- Model sentimen ulasan pelanggan (Side Quest opsional) belum dibuat karena belum ada dataset berlabel.
- Estimasi stok masih perkiraan dari konversi porsi, belum divalidasi dapur.

Detail batasan ada di [README.md](README.md#ruang-lingkup-dan-batasan).

---

Dibuat dengan ❤️ untuk UMKM Indonesia
