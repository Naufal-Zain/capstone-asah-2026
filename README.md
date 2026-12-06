# Aplikasi Kasir Baso Aci & Minuman Es (POS Mobile-First)

Aplikasi kasir (Point of Sale) dan pencatatan penjualan modern khusus kedai baso aci dan minuman es. Dirancang khusus dengan pengalaman pengguna mobile-first (optimal di layar HP mulai dari 360px), alur kasir cepat, pencatatan transaksi atomic, validasi ganda, dan ekspor laporan penjualan ke file Excel `.xlsx` nyata.

---

## 🛠️ Arsitektur Teknologi

- **Frontend**: React 19 + Vite 8 + JavaScript
- **Styling**: Tailwind CSS v4 (Mobile-First responsive viewport 360px hingga Desktop)
- **Icons**: Lucide React
- **Backend**: Laravel REST API + PHP 8.3
- **Autentikasi**: Laravel Sanctum (Bearer Token)
- **Database**: MySQL 8.4 (InnoDB, Foreign Key, Database Transaction)
- **Ekspor Excel**: Laravel Excel (`maatwebsite/excel` v4 + `phpoffice/phpspreadsheet`)
- **AI Service**: FastAPI (Python 3.12) + Groq LLM + RAG (ChromaDB) + model prediksi omzet (scikit-learn)
- **Zona Waktu**: `Asia/Jakarta` (WIB) & Format Mata Uang Rupiah (`IDR`)

---

## 📱 Fitur Utama (MVP)

1. **Autentikasi & Role Multi-User**:
   - **Kasir**: Akses Kasir/POS, Keranjang, Konfirmasi Tunai/QRIS, Cetak Struk Digital, Riwayat Transaksi, dan Toggle Ketersediaan Menu.
   - **Admin / Owner**: Akses penuh termasuk Dashboard Omzet, Laporan Penjualan (Harian/Mingguan/Bulanan), Download Excel `.xlsx`, Manajemen Menu & Kategori, serta Pengaturan Toko.
2. **Dashboard Penjualan**:
   - Total omzet hari ini (hanya transaksi lunas).
   - Jumlah transaksi lunas.
   - Rekap omzet Tunai vs QRIS Statis.
   - Peringkat 5 Menu Terlaris & riwayat transaksi terkini.
3. **Kasir Mobile-First (POS)**:
   - Pencarian menu instan & filter kategori berbasis horizontal chips.
   - Menu habis otomatis berlabel "Habis" dan terkunci sehingga tidak bisa dipesan.
   - Keranjang belanja melayang (floating sheet) dengan stepper kuantitas (+/-) dan catatan khusus per item (misal: "Level 3 pedas", "Es sedikit").
   - Catatan pesanan keseluruhan (misal: "Meja 4 / Bungkus").
   - Penghitungan subtotal dan total otomatis.
4. **Metode Pembayaran**:
   - **Tunai (Cash)**: Tombol nominal cepat ("Uang Pas", Rp 20.000, 50.000, 100.000, dll.), validasi uang diterima tidak boleh kurang, dan hitung kembalian instan.
   - **QRIS Statis (Manual)**: Tampilan QRIS statis toko dan instruksi verifikasi manual di aplikasi perbankan/e-wallet kasir sebelum konfirmasi.
   - Transaksi diproses dalam **Database Transaction** atomic dengan nomor invoice unik terurut: `TR-YYYYMMDD-XXXX`.
   - Snapshot harga dan nama menu disimpan pada `transaction_items` agar histori tidak berubah bila menu di kemudian hari diedit harganya.
5. **Struk Digital & Cetak**:
   - Nota digital otomatis muncul setelah pembayaran sukses dengan format siap cetak printer thermal (`window.print()`).
6. **Riwayat & Pembatalan Transaksi**:
   - Filter invoice, rentang tanggal, status, dan metode bayar.
   - Pembatalan transaksi wajib mencantumkan alasan, menyimpan jejak audit (`cancelled_at`, `cancelled_by`), dan otomatis **dikeluarkan dari omzet**.
7. **Laporan & Ekspor Excel (.xlsx)**:
   - Periode: Hari Ini, Minggu Ini, Bulan Ini, dan Rentang Tanggal Kustom.
   - Ekspor file Excel nyata dengan 2 sheet:
     - **Sheet 1**: _Rekap Penjualan_ (Omzet lunas, rekap tunai, rekap QRIS, Top 5 menu terlaris).
     - **Sheet 2**: _Detail Transaksi_ (Nomor invoice, tanggal & jam, kasir, status, rincian menu x kuantitas @ harga, total tagihan, nominal tunai & kembalian).
8. **Pengaturan Toko**:
   - Kustomisasi nama kedai, alamat, nomor telepon/WA, dan pesan footer struk belanja.

---

## 🔑 Akun Default untuk Pengujian

| Role              | Email               | Password   | Hak Akses                                                                                      |
| ----------------- | ------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| **Admin (Owner)** | `admin@basoaci.com` | `admin123` | Akses Penuh (Dashboard, Kasir, Transaksi, Laporan, Excel, CRUD Menu & Kategori, Pengaturan)    |
| **Kasir**         | `kasir@basoaci.com` | `kasir123` | Operasional Kasir (POS, Checkout Tunai/QRIS, Cetak Struk, Riwayat Transaksi, Toggle Stok Menu) |

> Catatan: Pada halaman login kasir, tersedia tombol switcher 1-klik untuk berganti antara akun Kasir dan Admin dengan cepat.

---

## 🚀 Panduan Menjalankan di Lokal

### Prasyarat

- PHP >= 8.2 (dengan ekstensi `pdo_mysql`, `zip`, `gd`, `openssl`, `mbstring`)
- Composer >= 2.0
- MySQL / MariaDB (sudah berjalan pada port 3306)
- Node.js >= 18 & npm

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

# Jalankan migrasi dan seeder (data transaksi dari CSV)
php artisan migrate:fresh --seed

# Hubungkan symlink storage publik
php artisan storage:link

# Jalankan server API backend
php artisan serve --port=8000 --host=0.0.0.0
```

API backend akan aktif pada `http://localhost:8000/api`.

> **Catatan**: Data transaksi awal (25 transaksi + 30 item) di-import otomatis dari CSV di `backend/database/data/` saat seeder dijalankan.

### 2. Menjalankan Frontend (React + Vite)

```bash
cd frontend

# Pasang dependensi jika baru di-clone
npm install

# Jalankan development server
npm run dev -- --host 0.0.0.0 --port 5173
```

Aplikasi kasir siap dibuka di browser desktop atau HP (melalui IP WiFi yang sama) pada `http://localhost:5173`.

### 3. Menjalankan AI Service (FastAPI)

AI Service berada di folder `ai-service/` dan berjalan di port **8001** karena
Laravel memakai port 8000.

```bash
cd ai-service

# Sekali saja: buat virtual environment & install dependensi
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux
pip install -r requirements.txt

# Konfigurasi (isi GROQ_API_KEY & AI_SERVICE_KEY)
copy .env.example .env         # Windows
# cp .env.example .env         # macOS/Linux

# Jalankan
.venv\Scripts\uvicorn app.main:app --reload --port 8001
```

Cek service:

```bash
curl http://127.0.0.1:8001/health
```

```bash
# Jika ai gagal berjalan bersihkan cache dan coffig di backend
php artisan cache:clear
php artisan config:clear
```

Dokumentasi AI Service: `ai-service/README.md` dan `ai-service/PANDUAN_TESTER.md`.
Model prediksi (`ai-service/models/*.pkl`) sudah ikut repo; arsitektur RAG +
prediksi dijelaskan di sana.

Untuk menghubungkan Laravel ke AI Service, isi `backend/.env`:

```env
AI_SERVICE_URL=http://127.0.0.1:8001
AI_SERVICE_KEY=<sama dengan AI_SERVICE_KEY di ai-service/.env>
```

---

## 🌐 Panduan Deployment Online

Untuk membawa aplikasi ini online:

### Opsi A: VPS (Ubuntu 22.04 / 24.04 dengan Nginx + MySQL + Node)

1. **Database**: Buat database MySQL di server:
   ```sql
   CREATE DATABASE pos_baso_aci CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. **Backend**:
   - Clone repo ke `/var/www/pos-baso-aci/backend`.
   - Jalankan `composer install --no-dev --optimize-autoloader`.
   - Setup `.env` dengan kredensial database server, `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://api.namadomain.com`.
   - Jalankan `php artisan key:generate`, `php artisan migrate:fresh --seed`, `php artisan storage:link`.
   - Arahkan Nginx root ke `/var/www/pos-baso-aci/backend/public`.
3. **Frontend**:
   - Di folder `frontend`, atur environment variable `VITE_API_URL=https://api.namadomain.com/api`.
   - Jalankan `npm run build`.
   - Salin isi folder `dist/` ke direktori web server (misal `/var/www/pos-baso-aci/frontend/dist`).
   - Konfigurasi Nginx untuk React SPA (`try_files $uri $uri/ /index.html;`).
4. **SSL / HTTPS**:
   - Pasang sertifikat Let's Encrypt gratis menggunakan `certbot --nginx`.

### Opsi B: Cloud Hosting Terpisah (Frontend di Vercel / Netlify + Backend di Railway / Render / Fly.io)

1. **Database**: Gunakan managed MySQL seperti Railway MySQL, TiDB Serverless, atau Aiven.
2. **Backend**: Deploy folder `backend/` ke Railway / Render Web Service dengan build command `composer install && php artisan migrate --force`.
3. **Frontend**: Deploy folder `frontend/` ke Vercel dengan environment variable:
   `VITE_API_URL=https://url-backend-kamu.up.railway.app/api`.
