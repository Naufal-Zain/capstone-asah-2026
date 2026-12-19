# Implementasi AI Service ke Web App

> **Status:** ✅ Terpasang di backend Laravel dan frontend React
>
> **Terakhir disesuaikan:** 14 Desember 2026

---

## Arsitektur

```
React (Frontend)
  ↓ POST /api/ai/chat, /api/ai/summary, /api/ai/forecast
  ↓ GET/PATCH /api/ai/keluhan
Laravel (Backend, auth:api + role)
  ↓ HTTP + header X-API-Key
FastAPI (AI Service)
  ↓ Groq (LLM) + ChromaDB (RAG) + artefak .pkl (intent & omzet)
```

- AI Service tidak diakses langsung oleh browser; Laravel yang memanggilnya.
- Kontrak request/response ada di `ai-service/integrasi.md` dan `ai-service/app/schemas.py`.

---

## Yang Sudah Diimplementasikan

### Backend Laravel (`backend/`)

1. **Service Layer**
   - `app/Services/AiServiceClient.php` — klien HTTP ke AI Service: `chat`, `summary`, `forecast`, `ragAsk`, `keluhan`, `tandaiKeluhan`; timeout dari `AI_SERVICE_TIMEOUT` (default 30 detik), retry 2×, dan log URL persis saat koneksi gagal.
   - `app/Services/AiSummaryBuilder.php` — agregator data penjualan sesuai kontrak `RingkasanData`.

2. **Controller** (`app/Http/Controllers/Api/AiController.php`)
   - `POST /api/ai/chat` — chat dengan routing intent (admin & kasir).
   - `POST /api/ai/summary` — ringkasan naratif + prediksi 7 hari (admin).
   - `POST /api/ai/forecast` — prediksi omzet 1–30 hari (admin).
   - `GET /api/ai/keluhan` — daftar tiket keluhan, filter `status` dan `limit` (admin).
   - `PATCH /api/ai/keluhan/{tiket}` — ubah status tiket `baru`/`selesai` (admin).

3. **Route & Middleware** (`routes/api.php`, `app/Providers/AppServiceProvider.php`)
   - `throttle:ai` → 30 request/menit per user untuk panggilan LLM (`chat`, `summary`, `forecast`).
   - `throttle:ai-read` → 60 request/menit per user untuk baca/ubah tiket keluhan (tidak memanggil LLM).
   - `role:admin` untuk summary, forecast, dan keluhan.
   - Chat terbuka untuk admin & kasir; kasir tidak menerima data penjualan.

4. **Config**
   - `config/services.php` — `ai.url`, `ai.key`, `ai.timeout`.
   - `.env` — `AI_SERVICE_URL=http://127.0.0.1:8001` dan `AI_SERVICE_KEY=...`; `AI_SERVICE_TIMEOUT` opsional (default 30 detik).

5. **Error Handling**
   - Fallback template lokal bila AI Service mati/timeout/kuota habis.
   - Cache ringkasan 10 menit per user.
   - Log warning + respons ramah, bukan HTTP 500.
   - Klien frontend menerjemahkan HTTP 429 menjadi pesan Indonesia dan menggabungkan GET identik yang berjalan bersamaan.

### Frontend React (`frontend/`)

1. **Komponen**
   - `src/components/AiInsightCard.jsx` — kartu insight AI di Beranda.
   - `src/components/AiForecastCard.jsx` — kartu prediksi omzet di Laporan.
   - `src/components/AiChatWidget.jsx` — tombol chat mengambang (global).
   - `src/components/Navbar.jsx` — tombol **Keluhan** khusus admin.

2. **Integrasi**
   - `src/pages/Dashboard.jsx` — insight AI + ringkasan "Keluhan kasir" (admin).
   - `src/pages/Complaints.jsx` — daftar tiket: filter Baru/Selesai/Semua, tandai selesai/buka kembali.
   - `src/pages/Reports.jsx` — kartu prediksi omzet setelah metrik utama.
   - `src/App.jsx` — widget chat global; tab Laporan, Pengaturan, dan Keluhan hanya untuk admin. Kasir masih bisa membuka Manajemen Menu, tetapi aksi tambah/ubah/hapus dibatasi admin.

3. **UX**
   - Loading state dan tombol coba lagi saat gagal.
   - Badge sumber jawaban: **AI** / **Template** / **Gagal**, plus intent + confidence.
   - Nomor tiket `KEL-YYYYMMDD-XXXX` tampil pada jawaban keluhan.
   - Contoh pertanyaan berbeda untuk admin dan kasir.
   - Disclaimer: "Prediksi adalah estimasi, bukan kepastian".

---

## Routing Chat

| Intent | Tujuan | Perilaku di `/api/ai/chat` |
|---|---|---|
| `tanya_produk` | `rag` | Dijawab dari basis pengetahuan (menu, SOP, panduan aplikasi) |
| `tanya_penjualan` | `data_penjualan` | LLM + data penjualan (admin); prediksi/stok lewat asisten terpadu |
| `pemesanan` | `kasir` | Arahan ke menu **Kasir > Transaksi Baru**; chat tidak membuat transaksi |
| `keluhan` | `pemilik_usaha` | Membuat tiket dan menyimpannya di `ai-service/logs/keluhan.jsonl` |
| `lainnya` | `ditolak` | Ditolak sopan tanpa memanggil LLM |

Detail model intent (298 kalimat, 5 kelas, metrik uji) ada di `ai-service/README.md` bagian **Klasifikasi Intent**.

---

## Peletakan Fitur

| Fitur | Lokasi | Role | Endpoint |
|---|---|---|---|
| Insight AI | Beranda, kartu setelah omzet | Admin | `POST /api/ai/summary` |
| Prediksi Omzet | Laporan, setelah metrik | Admin | `POST /api/ai/forecast` |
| Chat AI | Tombol mengambang kanan bawah | Admin & Kasir | `POST /api/ai/chat` |
| Tiket Keluhan | Kartu Beranda + tab Keluhan + Navbar | Admin | `GET/PATCH /api/ai/keluhan` |

---

## Testing Manual

### 1. AI Service

```bash
cd C:\laragon\www\capstone-asah-2026\ai-service

# .env harus berisi GROQ_API_KEY dan AI_SERVICE_KEY
uvicorn app.main:app --reload --port 8001

curl http://127.0.0.1:8001/health
```

Respons `/health` memuat `status`, `intent_backend` (`tfidf-logreg` atau `rules`), `intent_model`, `rag_signature`, `auth_enabled`, dan `forecast_model`.

### 2. Backend Laravel

```bash
cd C:\laragon\www\capstone-asah-2026\backend

# .env: AI_SERVICE_URL, AI_SERVICE_KEY, AI_SERVICE_TIMEOUT

curl -X POST http://localhost:8000/api/ai/summary \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json"

curl -X POST http://localhost:8000/api/ai/forecast \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"hari":7}'

curl -X POST http://localhost:8000/api/ai/chat \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"pertanyaan":"Produk terlaris minggu ini?"}'
```

> **Periode default:** chat dan summary memakai 7 hari terakhir sampai **tanggal transaksi terakhir** (bukan hari ini), agar angkanya sama dengan Insight AI di Beranda. Kirim `periode_mulai` dan/atau `periode_selesai` untuk mengganti rentang.

### 3. Frontend

```bash
cd C:\laragon\www\capstone-asah-2026\frontend
npm run dev
```

| Login | Kredensial | Yang terlihat |
|---|---|---|
| Admin | `admin@basoaci.com` / `admin123` | Insight AI, Prediksi Omzet, tab Keluhan, semua data penjualan di chat |
| Kasir | `kasir@basoaci.com` / `kasir123` | Tanpa Insight/Prediksi/Keluhan; chat hanya menu, SOP, panduan, dan pelaporan kendala |

---

## Troubleshooting

| Gejala | Penyebab | Solusi |
|---|---|---|
| "Insight AI tidak tersedia" | AI Service mati | Jalankan `uvicorn app.main:app --reload --port 8001` |
| HTTP 401 di Laravel | `AI_SERVICE_KEY` beda | Samakan nilai di `.env` Laravel & AI Service |
| HTTP 429 | Kuota LLM (30/menit) atau tiket (60/menit) habis | Tunggu 1 menit; ubah limit di `AppServiceProvider` bila perlu |
| Jawaban selalu "Template" | `GROQ_API_KEY` kosong atau kuota Groq habis | Isi/rotasi key di `ai-service/.env`, cek log service |
| Chat tidak muncul | Build frontend gagal | `npm run build` di folder `frontend` |
| Insight kosong | Belum ada data transaksi | Seed database: `php artisan db:seed` |
| `intent_backend` = `rules` | `models/intent_classifier.pkl` tidak ada/gagal dimuat | Latih ulang: `python -m scripts.train_intent` |
| "AI Service tidak dapat dihubungi" | URL/port salah | Log Laravel mencetak URL persis; cocokkan dengan `AI_SERVICE_URL` |
| Tiket keluhan tidak muncul | File log belum ada / service baru di-restart | Cek `ai-service/logs/keluhan.jsonl` dan `GET /ai/keluhan` |

---

## Keamanan

✅ **Yang sudah diterapkan:**
- API key Laravel ↔ AI Service (`X-API-Key`).
- Rate limit terpisah: LLM 30 request/menit, tiket keluhan 60 request/menit per user.
- Middleware role: summary, forecast, dan keluhan hanya admin.
- Kasir tidak menerima data penjualan/forecast di chat.
- Cache ringkasan 10 menit untuk mengurangi beban Groq.
- Fallback lokal bila AI Service mati.
- Validasi input maksimal 500 karakter.
- Tiket keluhan ditulis ke JSONL dengan lock lintas proses; folder `logs/` di-ignore Git.

⚠️ **Catatan produksi:**
- Deployment online: frontend di Vercel, backend + AI Service di Railway (MySQL Railway). AI Service dipanggil backend lewat jaringan internal Railway dan tetap memakai `AI_SERVICE_KEY`. Karena hosting free tier, AI Service dibangun dari `Dockerfile.render` dengan embedding `hashing` (`RAG_MIN_SCORE=0.20`); MiniLM dipakai di lokal/`Dockerfile`. Untuk pengembangan lokal, bind ke `127.0.0.1:8001`.
- Rotate `GROQ_API_KEY` bila pernah ter-commit.
- Pantau kuota Groq sesuai paket akun yang dipakai.
- Basis pengetahuan `ai-service/knowledge/*.md` berisi 54 chunk (menu, manajemen menu, SOP, panduan, FAQ, insight); reindex bila dokumen berubah.

---

## Struktur File

```
backend/
├── app/
│   ├── Services/
│   │   ├── AiServiceClient.php          # HTTP client ke AI Service
│   │   └── AiSummaryBuilder.php         # Agregator data penjualan
│   ├── Http/Controllers/Api/
│   │   └── AiController.php             # Endpoint /api/ai/*
│   └── Providers/
│       └── AppServiceProvider.php       # Rate limiter ai & ai-read
├── routes/api.php                       # Route AI + middleware role
└── config/services.php                  # URL, key, timeout AI Service

frontend/
└── src/
    ├── api/client.js                    # GET dedup + pesan error 429
    ├── components/
    │   ├── AiInsightCard.jsx            # Insight AI (Beranda)
    │   ├── AiForecastCard.jsx           # Prediksi omzet (Laporan)
    │   ├── AiChatWidget.jsx             # Chat mengambang
    │   └── Navbar.jsx                   # Tombol Keluhan (admin)
    ├── pages/
    │   ├── Dashboard.jsx                # Insight + ringkasan keluhan
    │   ├── Complaints.jsx               # Tiket keluhan (admin)
    │   └── Reports.jsx                  # Prediksi omzet
    └── App.jsx                          # Widget chat + pembatasan tab
```

---

## Referensi

- `ai-service/README.md` — instalasi, endpoint, model, RAG, intent, keluhan
- `ai-service/integrasi.md` — kontrak API dan panduan integrasi Laravel/React
- `ai-service/PANDUAN_TESTER.md` — contoh pertanyaan untuk pengujian
- `ai-service/DEVNOTES.md` — catatan pengembangan dan hasil uji
