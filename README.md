# Aplikasi Kasir Baso Aci & Minuman Es (POS Mobile-First)

Aplikasi kasir (Point of Sale) dan pencatatan penjualan modern khusus kedai baso aci dan minuman es. Dirancang mobile-first (optimal di layar HP mulai 360px), dengan alur kasir cepat, pencatatan transaksi atomic, validasi ganda, ekspor laporan Excel `.xlsx`, serta asisten AI internal untuk admin dan kasir.

---

## 🛠️ Arsitektur Teknologi

- **Frontend**: React 19 + Vite 8 + JavaScript
- **Styling**: Tailwind CSS v4 (Mobile-First, 360px hingga desktop)
- **Icons**: Lucide React
- **Backend**: Laravel REST API + PHP 8.3
- **Autentikasi**: JWT Bearer Token (`php-open-source-saver/jwt-auth`, guard `api`)
- **Database**: MySQL 8.x / MariaDB 10.x (InnoDB, foreign key, database transaction)
- **Ekspor Excel**: Laravel Excel (`maatwebsite/excel` v4 + `phpoffice/phpspreadsheet`)
- **AI Service**: FastAPI (Python 3.12) + Groq LLM + RAG ChromaDB + model scikit-learn
  - Embedding RAG: `sentence-transformers` (`paraphrase-multilingual-MiniLM-L12-v2`, 54 chunk)
  - Model omzet: Linear Regression (MAE Rp207.560, MAPE 12,12%, R² 0,5685)
  - Model intent: TF-IDF + Logistic Regression, 5 kelas, dataset 298 kalimat (238 latih / 60 uji)
- **Zona Waktu**: `Asia/Jakarta` (WIB) & format mata uang Rupiah (`IDR`)

---

## 📱 Fitur Utama

1. **Autentikasi & Role Multi-User**:
   - **Kasir**: POS/Kasir, keranjang, konfirmasi tunai/QRIS, cetak struk, riwayat transaksi, toggle ketersediaan menu, dan pelaporan kendala lewat chat.
   - **Admin / Owner**: akses penuh ke dashboard, laporan (harian/mingguan/bulanan), unduh Excel, manajemen menu & kategori, pengaturan toko, insight AI, prediksi omzet, serta tiket keluhan kasir.
2. **Dashboard Penjualan**:
   - Omzet hari ini (hanya transaksi lunas), jumlah transaksi lunas, dan rekap Tunai vs QRIS.
   - Peringkat 5 menu terlaris dan riwayat transaksi terkini.
   - Kartu **Insight AI** (admin): ringkasan naratif penjualan + prediksi 7 hari.
   - Kartu **Keluhan kasir** (admin): jumlah tiket baru dan tiket terbaru.
3. **Kasir Mobile-First (POS)**:
   - Pencarian menu instan, filter kategori berbasis chips, dan foto menu.
   - Menu habis otomatis berlabel "Habis" dan tidak bisa dipesan.
   - Keranjang melayang dengan stepper kuantitas dan catatan per item.
   - Catatan pesanan keseluruhan (mis. "Meja 4 / Bungkus").
   - Penghitungan subtotal dan total otomatis.
4. **Metode Pembayaran**:
   - **Tunai**: nominal cepat ("Uang Pas", Rp20.000, Rp50.000, Rp100.000), validasi uang diterima, hitung kembalian instan.
   - **QRIS Statis (Manual)**: tampilan QRIS toko dan verifikasi manual sebelum konfirmasi.
   - Transaksi diproses dalam **database transaction** dengan nomor invoice `TR-YYYYMMDD-XXXX`.
   - Snapshot harga dan nama menu disimpan di `transaction_items` agar histori tidak berubah saat menu diedit.
5. **Struk Digital & Cetak**:
   - Nota digital otomatis setelah pembayaran, siap cetak thermal (`window.print()`).
6. **Riwayat & Pembatalan Transaksi**:
   - Filter invoice, rentang tanggal, status, dan metode bayar.
   - Pembatalan wajib beralasan, menyimpan audit (`cancelled_at`, `cancelled_by`), dan otomatis dikeluarkan dari omzet.
7. **Laporan & Ekspor Excel (.xlsx)**:
   - Periode: Hari Ini, Minggu Ini, Bulan Ini, dan rentang kustom.
   - Sheet 1 _Rekap Penjualan_; Sheet 2 _Detail Transaksi_.
   - Kartu **Prediksi Omzet** (admin): proyeksi 1–30 hari dari model terlatih.
8. **Manajemen Menu**:
   - CRUD menu & kategori (admin), upload foto menu, dan toggle ketersediaan untuk kasir.
9. **Asisten AI Internal** (lihat `IMPLEMENTASI_AI.md`):
   - **Chat** untuk admin dan kasir, dengan routing 5 intent:
     `tanya_produk` → RAG, `tanya_penjualan` → LLM + data, `pemesanan` → arahan Kasir, `keluhan` → tiket pemilik, `lainnya` → ditolak.
   - **RAG** menjawab pertanyaan pengelolaan menu, SOP, dan panduan aplikasi dari 54 chunk knowledge internal.
   - **Tiket keluhan** `KEL-YYYYMMDD-XXXX` untuk kendala transaksi/aplikasi, dikelola admin di tab **Keluhan** (filter Baru/Selesai/Semua).
   - Penolakan pertanyaan di luar konteks (uji 12/12 OOD ditolak) dan fallback template saat LLM mati/kuota habis.
10. **Pengaturan Toko**:
    - Nama kedai, alamat, telepon/WA, dan pesan footer struk.

---

## 🔑 Akun Default untuk Pengujian

| Role | Email | Password | Hak Akses |
| --- | --- | --- | --- |
| **Admin (Owner)** | `admin@basoaci.com` | `admin123` | Penuh: dashboard, kasir, transaksi, laporan, Excel, CRUD menu & kategori, pengaturan, insight/prediksi AI, dan tiket keluhan |
| **Kasir** | `kasir@basoaci.com` | `kasir123` | POS, checkout tunai/QRIS, cetak struk, riwayat, toggle stok menu, chat menu/SOP/panduan, dan pelaporan kendala |

> Pada halaman login tersedia tombol switcher 1-klik untuk berganti akun Kasir/Admin.

---

## 📂 Struktur Proyek

```
capstone-asah-2026/
├── backend/        # Laravel REST API (auth JWT, POS, laporan, proxy AI)
├── frontend/       # React + Vite (kasir, dashboard, laporan, keluhan, widget AI)
├── ai-service/     # FastAPI (LLM + RAG + model omzet & intent)
└── README.md
```

---

## 🚀 Panduan Menjalankan di Lokal

### Prasyarat

- PHP >= 8.3 (ekstensi `pdo_mysql`, `zip`, `gd`, `openssl`, `mbstring`)
- Composer >= 2.0
- MySQL 8.x / MariaDB 10.x berjalan di port `3306`
- Node.js >= 18 & npm
- Python 3.12 (untuk AI Service)

### 1. Menjalankan Backend (Laravel)

```bash
cd backend

# Salin file environment jika belum ada
cp .env.example .env

# Edit .env: sesuaikan DB_DATABASE, DB_USERNAME, DB_PASSWORD

# Install dependencies
composer install

# Generate application key & JWT secret (cukup sekali saat setup .env)
php artisan key:generate
php artisan jwt:secret

# Buat database (via phpMyAdmin / MySQL CLI)
# CREATE DATABASE pos_baso_aci CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# Jalankan migrasi dan seeder
php artisan migrate:fresh --seed

# Hubungkan symlink storage publik (foto menu)
php artisan storage:link

# Jalankan server API backend
php artisan serve --port=8000 --host=0.0.0.0
```

API backend aktif di `http://localhost:8000/api`.

> **Catatan data:** seeder membaca 4 CSV di `backend/database/data/` (v1 + v2) dan mengimpor **6.647 transaksi / 9.937 item** (1 Apr–5 Des 2026). Dataset ini sintetis dan disiapkan tim Data Science.

### 2. Menjalankan Frontend (React + Vite)

```bash
cd frontend

npm install
npm run dev -- --host 0.0.0.0 --port 5173
```

Buka `http://localhost:5173` (bisa juga dari HP di WiFi yang sama).

### 3. Menjalankan AI Service (FastAPI)

AI Service berjalan di port **8001** karena Laravel memakai port 8000.

```bash
cd ai-service

# Sekali saja: virtual environment & dependensi
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux
pip install -r requirements.txt

# Konfigurasi: isi GROQ_API_KEY dan AI_SERVICE_KEY
copy .env.example .env         # Windows
# cp .env.example .env         # macOS/Linux

# Jalankan
.venv\Scripts\uvicorn app.main:app --reload --port 8001
```

Cek service:

```bash
curl http://127.0.0.1:8001/health
```

Model omzet (`models/model_prediksi_omzet_harian.pkl`) dan model intent
(`models/intent_classifier.pkl`) sudah ikut repo, jadi prediksi dan klasifikasi
intent langsung berjalan. Indeks RAG dibangun otomatis saat query pertama
(embedding `sentence-transformers`, 54 chunk, ambang `RAG_MIN_SCORE=0.35`).

Hubungkan Laravel ke AI Service lewat `backend/.env`:

```env
AI_SERVICE_URL=http://127.0.0.1:8001
AI_SERVICE_KEY=<sama dengan AI_SERVICE_KEY di ai-service/.env>
# AI_SERVICE_TIMEOUT=30   # opsional, default 30 detik
```

Jika route/config Laravel berubah:

```bash
php artisan cache:clear
php artisan config:clear
```

Dokumentasi AI Service: `ai-service/README.md`, `ai-service/QUICKSTART.md`,
dan `ai-service/PANDUAN_TESTER.md`.

---

## 🧪 Pengujian

```bash
# AI Service — 57 test
cd ai-service
.venv\Scripts\python.exe -m pytest -q

# Backend — 17 test / 129 assertion (phpunit.xml memakai SQLite in-memory)
cd backend
php -d extension=pdo_sqlite -d extension=sqlite3 vendor\bin\phpunit

# Frontend — lint + build produksi
cd frontend
npm run lint
npm run build
```

Feature test AI di backend memakai `Http::fake`, sehingga tidak membutuhkan
Groq atau AI Service yang hidup. Pengujian dilakukan manual; CI belum dikonfigurasi.

---

## 🌐 Panduan Deployment Online

> Deployment publik belum dilakukan. Alamat AI Service saat ini masih lokal
> (`127.0.0.1:8001`), dan UAT dengan pemilik UMKM belum dijalankan.

### Opsi A: VPS (Ubuntu 22.04 / 24.04 + Nginx + MySQL + Node)

1. **Database**: buat database MySQL:
   ```sql
   CREATE DATABASE pos_baso_aci CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. **Backend**:
   - Clone repo ke `/var/www/pos-baso-aci/backend`.
   - `composer install --no-dev --optimize-autoloader`.
   - `.env`: kredensial DB, `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://api.namadomain.com`, `AI_SERVICE_URL=http://127.0.0.1:8001`.
   - `php artisan key:generate`, `php artisan jwt:secret`, `php artisan migrate --force`, `php artisan storage:link`.
   - Arahkan Nginx root ke `backend/public`.
3. **AI Service**:
   - Jalankan `uvicorn app.main:app --host 127.0.0.1 --port 8001` lewat systemd/supervisor.
   - Isi `GROQ_API_KEY` dan `AI_SERVICE_KEY`; jangan ekspos port 8001 ke publik.
   - Build indeks RAG sekali: `python -m scripts.build_index`.
4. **Frontend**:
   - Set `VITE_API_URL=https://api.namadomain.com/api`, jalankan `npm run build`.
   - Salin `dist/` ke web server; Nginx SPA: `try_files $uri $uri/ /index.html;`.
5. **SSL**: pasang Let's Encrypt dengan `certbot --nginx`.

### Opsi B: Cloud Hosting Terpisah

1. **Database**: managed MySQL (Railway MySQL, Aiven, dsb.).
2. **Backend**: deploy `backend/` (sudah ada `Dockerfile` + `docker-entrypoint.sh`) ke Railway/Render; build `composer install && php artisan migrate --force`.
3. **AI Service**: deploy `ai-service/` memakai `Dockerfile.render` (Railway/Render) atau `docker compose up -d --build` untuk VPS; set `AI_SERVICE_KEY`, `GROQ_API_KEY`, dan hubungkan `backend/.env` ke URL internal service.
4. **Frontend**: deploy `frontend/` ke Vercel/Netlify dengan `VITE_API_URL=https://url-backend/api`.

---

## 📚 Dokumentasi Tambahan

- `IMPLEMENTASI_AI.md` — pemetaan fitur AI di backend Laravel & frontend React
- `ai-service/README.md` — arsitektur, dataset, model, RAG, intent, endpoint, deployment
- `ai-service/integrasi.md` — kontrak API dan checklist integrasi
- `ai-service/PANDUAN_TESTER.md` — daftar pertanyaan & skenario uji per role
- `ai-service/DEVNOTES.md` — catatan pengembangan dan hasil pengujian
- `CHANGELOG_AI_ASSISTANT.md` — riwayat perubahan fitur AI
