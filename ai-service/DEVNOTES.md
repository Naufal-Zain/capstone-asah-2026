# Development Notes

## Changelog

### 2026-12-13 - Model intent terlatih + tiket keluhan
- `scripts/train_intent.py`: TF-IDF kata (1–2 gram) + karakter (2–4 gram) +
  Logistic Regression; C dipilih 5-fold CV (C=2,0)
- Dataset `data/intent_dataset.tsv` (298 kalimat, 5 kelas: 100 `tanya_produk`,
  54 `tanya_penjualan`, 48 `pemesanan`, 48 `keluhan`, 48 `lainnya`) ikut repo
  (exception di `.gitignore`); seluruh kalimat adalah percakapan staf internal —
  `tanya_produk` berisi pengelolaan data menu + SOP aplikasi, `keluhan` berisi
  kendala transaksi/aplikasi, bukan pertanyaan atau komplain pelanggan
- Evaluasi data uji 60 kalimat: accuracy 0,9833, macro-F1 0,9846 (baseline aturan
  0,5833/0,5684); CV 5-fold 0,8872 ± 0,0597; artefak `models/intent_classifier.pkl` + `.metrics.json`
- Notebook `notebooks/Training_Klasifikasi_Intent.ipynb`: alur yang sama plus
  tabel evaluasi, confusion matrix, analisis kesalahan, dan sel kesimpulan otomatis
- `app/intent_classifier.py`: model primer + fallback aturan bila artefak tidak ada
  atau confidence < `INTENT_MIN_CONFIDENCE` (default 0,40)
- `app/escalation.py` + `logs/keluhan.jsonl`: tiket `KEL-YYYYMMDD-XXXX` untuk keluhan
- Endpoint baru `POST /ai/intent`, `GET /ai/keluhan`, dan `PATCH /ai/keluhan/{tiket}`;
  Laravel proxy `GET`/`PATCH /api/ai/keluhan` (role:admin); widget menampilkan
  intent + tiket, dan admin memantau tiket di tab **Keluhan**
- `knowledge/manajemen_menu.md` ditambahkan dan `sop_kasir.md` diperluas
  (total indeks 54 chunk); `tanya_produk` tidak lagi memaksa `menu.md`, dan
  asisten prediksi hanya dipakai untuk `tanya_penjualan`
- Test: 57 pytest (termasuk intent, tiket, auth) + 8 feature test AI Laravel

### 2026-12-13 - Embedding sentence-transformers jadi default produksi
- `EMBEDDING_BACKEND=sentence-transformers` + `paraphrase-multilingual-MiniLM-L12-v2`
  (384-dim) dipakai untuk RAG produksi; indeks dibangun ulang (42 chunk saat itu,
  menjadi 54 chunk setelah panduan manajemen menu dan SOP diperluas)
- `RAG_MIN_SCORE` dinaikkan 0,20 → **0,35** setelah kalibrasi ulang: OOD tertinggi
  0,4456, in-domain terendah 0,3875, median 0,5722 (ambang 0,45 menolak pertanyaan sah)
- `requirements.txt`: `sentence-transformers==6.3.0` menjadi dependensi default
  (sebelumnya baris opsional yang dikomentari); `torch` mengikuti wheel OS
- `pytest` tetap memakai `hashing` + ambang 0,20 (cepat & deterministik)
- Uji OOD dijalankan ulang dengan embedding baru (lihat README)

### 2026-12-06 - Retrain model prediksi (data s/d 5 Des 2026)
- Notebook `notebooks/Retrain_Analisis_Data_Bacitul_CRISP_DM.ipynb`:
  6.647 transaksi, 9.937 item, 249 hari (1 Apr–5 Des 2026)
- `models/model_prediksi_omzet_harian.pkl`: Linear Regression, MAE Rp207.560,
  MAPE 12,12%, R² 0,5685; forecast 7 hari Rp10.329.989 (identik notebook)
- Baseline MA-7: MAE Rp377.729, MAPE 24,13%, R² −0,0708
- Artefak kini menyimpan `schema_version`, `target_col`, `perbandingan`,
  `periode_data`, `tanggal_awal`, `riwayat_7_hari`, dan `produk_terlaris`
- Data baru 1 Nov–5 Des 2026 diimpor ke DB lokal (6.647 transaksi, 9.937 item)

### 2026-12-02 - Shim OpenAI-compatible + log User-Agent
- `GET /v1/models` dan `POST /v1/chat/completions` (proxy Groq) agar klien yang
  memanggil `/v1/models` tidak lagi mendapat 404
- Auth `/v1/*` menerima `X-API-Key` atau `Authorization: Bearer`
- Model dari klien dipetakan ke `OPENAI_COMPAT_MODEL`/`GROQ_MODEL`; `stream=true`
  diteruskan sebagai SSE
- Log akses mencatat User-Agent untuk melacak request nyasar
- `tests/test_api.py`: 44 test
- `PANDUAN_TESTER.md` + `scripts/tanya.py` (CLI tanya jawab untuk tester)

### 2026-12-02 - Konsolidasi dependensi ke satu file
- Semua dependensi digabung ke `requirements.txt` (runtime + training + test)
- Hapus `requirements-dev.txt`, `requirements-ml.txt`, `requirements-rag.txt`
- `sentence-transformers` tetap tersedia sebagai baris opsional (dikomentari)
  agar image default tetap ringan dan tidak menarik PyTorch
- Dokumentasi, skrip, dan CI kini cukup memakai `pip install -r requirements.txt`

### 2026-12-02 - Model prediksi + asisten terpadu + pembersihan
- `scripts/train_model.py`: reproduksi §4.2 notebook (agregasi harian, lag
  H-1/H-3/H-7, temporal split, 3 model + baseline MA-7) dan simpan artefak
- `models/model_prediksi_omzet_harian.pkl`: Linear Regression, MAE Rp207.560,
  MAPE 12,12%, R² 0,5685; forecast 7 hari Rp10.329.989 (identik notebook)
- `app/forecast.py`: inferensi rekursif tanpa pandas, validasi riwayat,
  peringatan bila prediksi jauh dari periode latih
- `POST /ai/forecast`: endpoint prediksi (auth + validasi 422/503)
- `app/assistant.py`: asisten terpadu **LLM + RAG + model prediksi**; dipakai
  `/ai/chat` & `/ai/ask` saat pertanyaan menyebut prediksi/stok
- `ChatResponse.forecast`: frontend dapat tabel prediksi tanpa request tambahan
- `app/sample_data.py`: prediksi & estimasi stok diambil dari model (bukan
  angka hardcode)
- `intent_classifier`: disederhanakan jadi aturan kata kunci saja (ML intent
  dihapus karena tidak ada dataset/model)
- Hapus file duplikat/usang: `PUSH_GITHUB.md`, `PUSH_INSTRUCTIONS.md`,
  `README_PUSH.md`, `TROUBLESHOOTING_INSTALL.md`, `scripts/train_intent.py`
- `tests/test_api.py`: 44 test (tambah forecast + asisten terpadu + shim /v1)

### 2026-12-02 - Uji kontrak dengan data asli Laravel
- DB `pos_baso_aci` dibuat + `php artisan migrate --seed` (5.707 transaksi,
  8.534 item dari CSV asli, Apr–Okt 2026)
- `scripts/check_contract.py`: bangun `RingkasanData` dari SQL (read-only),
  panggil `/ai/summary` + opsional `/ai/chat`, cek konsistensi omzet
- `PyMySQL` masuk `requirements.txt`
- Hasil: `/ai/summary` 200 (llm), angka sesuai; 4/4 uji chat sesuai
- Temuan: DB awal belum ada, `bacitul_db` korup, prediksi/stok belum terisi,
  nama produk master vs data historis berbeda
- Laporan: `LAPORAN_UJI_KONTRAK.md`

### 2026-12-02 - P2: validasi data, Docker, CI
- `app/schemas.py`: validasi silang `RingkasanData` (periode, rata-rata vs
  total omzet, omzet produk terlaris, komposisi kanal/pembayaran) dengan
  toleransi 2% untuk pembulatan
- `Dockerfile`: python 3.12-slim, non-root (`appuser`), healthcheck via
  urllib, `libgomp1` untuk numpy/scikit-learn
- `docker-compose.yml`: env_file, volume `chroma_data`, knowledge read-only
- `.dockerignore` (tanpa `.env`, `.venv`, notebooks, tests)
- `.github/workflows/ci.yml`: pytest 3.11 & 3.12 + docker build & smoke
- `tests/test_api.py`: 24 test (tambah 5 test validasi silang)

### 2026-12-02 - P1: hardening keamanan & keandalan
- `app/auth.py`: autentikasi `X-API-Key` (constant-time) untuk `/ai/summary`,
  `/ai/ask`, `/ai/rag/ask`, `/ai/rag/reindex`, `/ai/chat`; mati bila env kosong
- `app/cache.py`: `TTLCache` (TTL + batas 128 entri + thread-safe); cache hit
  dilaporkan `sumber="cache"`
- `app/logging_config.py`: log per request + `X-Request-ID`; `LOG_LEVEL` via env
- `app/llm.py`: rate limiter thread-safe, retry 429/5xx, pesan error memuat
  detail dari Groq
- `app/rag/store.py`: path di-anchor ke root proyek, lock saat rebuild,
  signature embedding disimpan di metadata koleksi (auto-rebuild bila berubah)
- `app/rag/embedder.py`: stopword ID/EN + `EMBEDDING_DIM=4096` untuk mengurangi
  tabrakan hash
- `RAG_MIN_SCORE` dikalibrasi 0.10 -> 0.20 (`scripts/calibrate_rag.py`)
- `tests/test_api.py` + `pytest.ini`: 19 test (auth, cache, fallback, routing
  intent, RAG gate)
- Dependensi dev/opsional (kini disatukan ke `requirements.txt`)

### 2026-12-02 - P0: blocker /ai/chat & instalasi
- `intent_classifier`: fallback aturan kata kunci (word-boundary untuk kata pendek)
- `chromadb==1.5.9` masuk `requirements.txt` (tanpa C++ Build Tools)
- hapus `requirement.txt` (typo, pip freeze global UTF-16)
- `.gitignore`: izinkan `models/*.pkl`

### 2026-11-28 - Initial Setup
- Initialized Git repository di direktori proyek (bukan di home)
- Commit pertama: 24 files (app, knowledge, scripts, notebooks)
- Added comprehensive README.md (11 sections, 500+ baris)
- Added QUICKSTART.md untuk onboarding cepat
- Branch: `main` (renamed dari master)

## Next Steps (Prioritas)

### ✅ Sudah selesai
- Pin dependencies + `requirements.txt` (satu file: runtime, training, test)
- Remote GitHub + push `main`
- Autentikasi `X-API-Key` (semua endpoint mahal)
- `TTLCache` (bounded + TTL) dengan `sumber="cache"`
- `threading.Lock` di `RateLimiter` + retry 429/5xx
- Logging per request + `X-Request-ID`
- `/health` informatif (intent backend, signature embedding, status auth)
- `pytest` 57 test + mock Groq
- Metadata signature embedding di koleksi Chroma (auto-rebuild)
- Validasi silang `RingkasanData`
- `Dockerfile` + `docker-compose.yml` (non-root, healthcheck)
- Uji kontrak dengan data transaksi asli (`LAPORAN_UJI_KONTRAK.md`)
- Model prediksi omzet dilatih dari data asli + `POST /ai/forecast`
- Asisten terpadu LLM + RAG + model prediksi (`app/assistant.py`)

### 🔴 Berikutnya (P3 / sebelum go-live)
1. **Samakan nama produk** master (`products`) dengan `transaction_items.nama_produk`
   ("Paket 15K".."Paket 27K") — lihat `LAPORAN_UJI_KONTRAK.md` temuan #3
2. **Ganti/perbarui knowledge base** bila nama/harga produk final berubah
3. Metrics/dashboard (Prometheus/Grafana) + alert saat LLM sering gagal
4. Rate limit terdistribusi (Redis) bila jalan multi-worker
5. Git LFS untuk `notebooks/*.ipynb` bila ingin di-commit
6. CI GitHub Actions (pytest + docker build) — workflow **belum dikonfigurasi**
7. ~~UAT dengan pemilik UMKM + deployment publik~~ → selesai: UAT 12 Des 2026 (semua skenario lulus); deployment aktif di Vercel + Railway.

## Known Issues

1. **Git repo sebelumnya di C:\Users\Asus** - sudah dipindah ke proyek
2. ~~**Knowledge base sudah 54 chunk** (`menu`, `manajemen_menu`, `sop_kasir`, `panduan_aplikasi`, `faq`, `insight_bisnis`); selaraskan bila master produk final berubah~~ → selesai 16 Des 2026: master produk (3 kategori/36 item) dan `knowledge/menu.md` sudah disamakan dengan DB `pos_baso_aci`.
3. **Notebooks belum di .gitignore** - 1.6 MB, pertimbangkan Git LFS
4. **Tidak ada .gitattributes** - line ending inconsistent (LF vs CRLF)

## Security Checklist Before Production

- [x] Tambah autentikasi (API key / JWT) — `X-API-Key`
- [ ] Rate limiting per IP (bukan hanya per process)
- [ ] Input validation lebih ketat (max length, regex)
- [ ] Secrets management (vault / AWS Secrets Manager)
- [ ] HTTPS enforcement
- [x] CORS configuration — via `CORS_ORIGINS`
- [ ] Request size limit
- [ ] SQL injection prevention (jika tambah database)
- [x] Logging sensitive data (jangan log API key) — key tidak pernah dilog
- [ ] Security headers (Helmet.js equivalent untuk FastAPI)

## Performance Optimization Ideas

- [ ] Connection pooling untuk Groq API (reuse httpx.Client)
- [ ] Async endpoints (FastAPI native async/await)
- [ ] Redis untuk distributed cache
- [ ] Batch embedding untuk multiple queries
- [ ] Lazy loading ChromaDB collection
- [ ] Response compression (gzip)
- [ ] CDN untuk static assets (jika ada frontend)

## Monitoring Metrics to Track

- Request count per endpoint
- Response time (p50, p95, p99)
- LLM vs template vs cache ratio
- RAG rejection rate (OOD)
- Groq API error rate
- Cache hit rate
- Embedding inference time

## Useful Commands

```bash
# Development
uvicorn app.main:app --reload --log-level debug

# Production
gunicorn app.main:app --workers 4 --worker-class uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000

# Testing
pytest
python -m scripts.test_ood
python -m scripts.calibrate_rag
python -m scripts.build_index

# Docker
docker build -t capstone-ai-service:latest .
docker run -p 8000:8000 --env-file .env capstone-ai-service:latest

# Git
git log --oneline --graph --all
git diff HEAD~1
git show 70ebf78

# Dependency management
pip list --outdated
pip-audit  # security vulnerabilities
```

## Resources

- FastAPI docs: https://fastapi.tiangolo.com/
- Groq API: https://console.groq.com/docs
- ChromaDB: https://docs.trychroma.com/
- sentence-transformers: https://www.sbert.net/
- Pydantic v2: https://docs.pydantic.dev/latest/

---

Last updated: 2026-11-28
