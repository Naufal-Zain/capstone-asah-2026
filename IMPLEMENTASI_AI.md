# Implementasi AI Service ke Web App

> **Status:** ✅ Implementasi selesai (Backend + Frontend)
> 
> **Tanggal:** 2 Desember 2026

---

## Arsitektur

```
React (Frontend)
  ↓ POST /api/ai/chat, /summary, /forecast
Laravel (Backend)
  ↓ POST /ai/chat, /summary, /forecast (dengan X-API-Key)
FastAPI (AI Service :8001)
  ↓ Groq API + ChromaDB + Model Prediksi
```

---

## Yang Sudah Diimplementasikan

### Backend Laravel (`/backend`)

1. **Service Layer**
   - `app/Services/AiServiceClient.php` — HTTP client ke AI Service dengan retry + timeout
   - `app/Services/AiSummaryBuilder.php` — Agregator data penjualan sesuai kontrak `RingkasanData`

2. **Controller**
   - `app/Http/Controllers/Api/AiController.php`
     - `POST /api/ai/chat` — Chat dengan klasifikasi intent (admin & kasir)
     - `POST /api/ai/summary` — Ringkasan naratif + prediksi 7 hari (admin only)
     - `POST /api/ai/forecast` — Prediksi omzet 7 hari (admin only)
     - `GET /api/ai/keluhan` — Daftar tiket keluhan untuk pemilik/admin (admin only)
     - `PATCH /api/ai/keluhan/{tiket}` — Tandai tiket selesai/baru (admin only)

3. **Route & Middleware**
   - Route LLM (`chat`, `summary`, `forecast`) dibatasi 30 request/menit per user; endpoint tiket keluhan punya kuota terpisah 60 request/menit
   - Middleware `role:admin` untuk summary, forecast, dan keluhan
   - Chat terbuka untuk admin & kasir, tapi kasir tidak dapat data penjualan

4. **Config**
   - `config/services.php` — konfigurasi `ai.url`, `ai.key`, `ai.timeout`
   - `.env` — `AI_SERVICE_URL=http://127.0.0.1:8001`, `AI_SERVICE_KEY=...`

5. **Error Handling**
   - Fallback otomatis bila AI Service mati (template lokal)
   - Cache ringkasan 10 menit per user
   - Log warning + return pesan ramah, bukan 500

### Frontend React (`/frontend`)

1. **Komponen UI**
   - `src/components/AiInsightCard.jsx` — Kartu insight AI di Dashboard
   - `src/components/AiForecastCard.jsx` — Kartu prediksi omzet di Reports
   - `src/components/AiChatWidget.jsx` — Floating chat button (global)

2. **Integrasi**
   - `src/pages/Dashboard.jsx` — Insight card + ringkasan "Keluhan kasir" (admin only)
   - `src/pages/Complaints.jsx` — Daftar tiket keluhan: filter baru/selesai/semua, tandai selesai
   - `src/pages/Reports.jsx` — Forecast card muncul setelah metrik utama
   - `src/App.jsx` — Chat widget floating di kanan bawah, di atas BottomNav

3. **UX**
   - Loading state animasi 2–10 detik
   - Badge sumber: AI / Template / Ditolak, plus intent + confidence hasil model
   - Nomor tiket `KEL-YYYYMMDD-XXXX` tampil untuk jawaban keluhan
   - Error handling dengan retry button
   - Contoh pertanyaan (admin vs kasir berbeda)
   - Disclaimer: "Prediksi adalah estimasi, bukan kepastian"

---

## Peletakan Fitur

| Fitur | Lokasi | Role | Endpoint |
|---|---|---|---|
| **Insight AI** | Dashboard, kartu setelah omzet utama | Admin | POST /api/ai/summary |
| **Prediksi Omzet** | Reports, setelah metrik rekap | Admin | POST /api/ai/forecast |
| **Chat AI** | Floating button kanan bawah | Admin & Kasir | POST /api/ai/chat |
| **Tiket Keluhan** | Beranda admin + tab Keluhan | Admin | GET/PATCH /api/ai/keluhan |

**Catatan Chat:**
- **Admin** — dapat bertanya data penjualan, prediksi, menu, SOP
- **Kasir** — hanya menu, SOP, panduan aplikasi (tidak ada data penjualan)

---

## Testing Manual

### 1. Pastikan AI Service Aktif

```bash
cd C:\laragon\www\capstone-asah-2026\ai-service

# Cek .env berisi:
# GROQ_API_KEY=gsk_...
# AI_SERVICE_KEY=<string-acak-panjang-sama-dengan-ai-service>

# Jalankan service
uvicorn app.main:app --reload --port 8001
```

**Verifikasi:**
```bash
curl http://127.0.0.1:8001/health
# harus return: {"status":"ok","intent_backend":"tfidf-logreg","intent_model":{...},"auth_enabled":true,...}
```

### 2. Test Backend Laravel

```bash
cd C:\laragon\www\capstone-asah-2026\backend

# Pastikan .env berisi:
# AI_SERVICE_URL=http://127.0.0.1:8001
# AI_SERVICE_KEY=<string-acak-panjang-sama-dengan-ai-service>

# Test manual dengan curl (ganti TOKEN dengan token admin dari login)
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

> **Periode default:** chat dan summary memakai 7 hari terakhir sampai
> **tanggal transaksi terakhir** (bukan sampai hari ini), agar angkanya sama
> dengan Insight AI di Dashboard. Kirim `periode_mulai` dan/atau
> `periode_selesai` untuk mengganti rentang.

### 3. Test Frontend

1. **Jalankan dev server:**
   ```bash
   cd C:\laragon\www\capstone-asah-2026\frontend
   npm run dev
   ```

2. **Login sebagai Admin:**
   - Email: `admin@basoaci.com`
   - Password: `admin123`

3. **Cek Dashboard:**
   - Kartu "Insight AI" muncul setelah header omzet
   - Klik refresh → insight dimuat ulang
   - Badge sumber: "AI" atau "Template"

4. **Cek Reports:**
   - Kartu "Prediksi Omzet 7 Hari" muncul setelah metrik
   - Tabel prediksi dengan bar chart
   - Total estimasi + estimasi porsi
   - Disclaimer di bawah

5. **Cek Chat Widget:**
   - Floating button kanan bawah dengan notifikasi ping
   - Klik → modal/drawer chat terbuka
   - Pilih contoh pertanyaan atau ketik manual
   - Chat menampilkan jawaban + badge sumber
   - Bila pertanyaan prediksi → tabel forecast muncul inline

6. **Logout & Login sebagai Kasir:**
   - Email: `kasir@basoaci.com`
   - Password: `kasir123`
   - Dashboard **tidak** menampilkan Insight AI
   - Reports **tidak** dapat diakses
   - Chat tetap bisa, tapi hanya jawab menu/SOP (tidak ada data penjualan)

---

## Troubleshooting

| Gejala | Penyebab | Solusi |
|---|---|---|
| "Insight AI tidak tersedia" | AI Service mati | Jalankan `uvicorn app.main:app --reload --port 8001` |
| HTTP 401 di Laravel | `AI_SERVICE_KEY` beda | Samakan nilai di `.env` Laravel & AI Service |
| HTTP 429 | Rate limit tercapai | Tunggu 1 menit atau naikkan limit di `AppServiceProvider` |
| Jawaban selalu "Template" | Groq key kosong/limit | Cek `GROQ_API_KEY` di AI Service `.env` |
| Chat tidak muncul | Build frontend gagal | `npm run build` di folder frontend |
| Insight card kosong | Data transaksi kosong | Seed database: `php artisan db:seed` |

---

## Keamanan

✅ **Yang Sudah Diterapkan:**
- API key Laravel ↔ AI Service (`X-API-Key` header)
- Rate limit LLM 30 request/menit per user; tiket keluhan 60 request/menit
- Role middleware: summary & forecast hanya admin
- Kasir tidak mendapat data penjualan di chat
- Cache 10 menit untuk mengurangi beban Groq
- Fallback lokal bila AI Service mati
- Validasi input 500 karakter maksimal

⚠️ **Catatan Produksi:**
- AI Service harus listen `127.0.0.1` saja (tidak diekspos ke publik)
- Rotate `GROQ_API_KEY` bila pernah ter-commit
- Monitor rate limit Groq (gratis: 30 request/menit)
- Knowledge base `ai-service/knowledge/*.md` sudah berisi data asli (54 chunk: menu, manajemen menu, SOP, panduan, FAQ, insight); perbarui bila dokumen berubah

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
│       └── AppServiceProvider.php       # Rate limiter
├── routes/api.php                       # Route AI
└── config/services.php                  # Config AI Service URL & key

frontend/
├── src/
│   ├── components/
│   │   ├── AiInsightCard.jsx           # Insight AI (Dashboard)
│   │   ├── AiForecastCard.jsx          # Prediksi omzet (Reports)
│   │   └── AiChatWidget.jsx            # Floating chat button
│   ├── pages/
│   │   ├── Dashboard.jsx               # + AiInsightCard + ringkasan keluhan
│   │   ├── Complaints.jsx              # Tiket keluhan kasir (admin)
│   │   └── Reports.jsx                 # + AiForecastCard
│   └── App.jsx                          # + AiChatWidget
```

---

## Dokumentasi AI Service

Referensi lengkap ada di:
- `ai-service/README.md` — Overview, instalasi, endpoint, RAG
- `ai-service/integrasi.md` — Panduan integrasi Laravel + React
- `ai-service/PANDUAN_TESTER.md` — Contoh pertanyaan untuk testing

---

## Next Steps (Opsional)

- [ ] Fine-tune threshold RAG bila jawaban OOD terlalu banyak lolos
- [ ] Tambah metrik observability (Prometheus + Grafana)
- [ ] Deploy AI Service dengan Docker Compose
- [ ] Ganti knowledge base CONTOH dengan SOP/harga asli
- [ ] Latih ulang model prediksi dengan data terbaru (bila >1 bulan)
- [ ] A/B testing prompt variants untuk insight lebih actionable

---

**Implementasi selesai dan siap diuji!** 🚀
