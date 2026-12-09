# 📋 Changelog & Dokumentasi Perbaikan Sistem (Collab Friendly)

Dokumen ini mencatat seluruh perbaikan bug, penyesuaian dependensi, dan perapihan struktur file yang dilakukan agar proyek **POS Kasir Baso Aci & Minuman Es** dapat berjalan mulus dan kompatibel di laptop tim/kolaborator lain.

---

## 🛠️ Ringkasan Perubahan & File yang Dimodifikasi

| No | Modul / Bagian | File yang Diubah / Ditambahkan | Jenis Perubahan | Deskripsi Singkat |
|---|---|---|---|---|
| 1 | **Backend (AI Assistant)** | `backend/app/Http/Controllers/Api/AiAssistantController.php` | Bug Fix & Fallback | Memperbaiki error 500 akibat hardcode path WSL Linux personal; menambahkan deteksi Python Windows & fallback cerdas. |
| 2 | **Backend (ML Model)** | `backend/storage/app/models/model_prediksi_omzet_harian_v2.pkl` | Relokasi File | Memindahkan file model pickle dari folder terselip (`backend/backend/...`) ke path standar yang diharapkan script inference. |
| 3 | **Backend (Database)** | `backend/localhost.sql` & `localhost.sql` | Penambahan File | Menempatkan dump database siap-pakai di dalam folder proyek agar kolaborator tinggal import tanpa bentrok duplicate key seeder. |
| 4 | **Frontend (API Client)** | `frontend/src/api/client.js` | Bug Fix Error Handling | Menangkap pesan error dari properti `errorData.response` agar pesan dari backend tidak tertutup pesan generik status code. |
| 5 | **Environment PHP** | Konfigurasi PHP Laragon (`php.ini`) | Penyesuaian Ekstensi | Mengaktifkan `extension=zip` untuk mendukung ekspor laporan Excel (`.xlsx`). |

---

## 🔍 Rincian Teknis Perbaikan

### 1. Fix Error 500 pada Asisten AI (`backend/app/Http/Controllers/Api/AiAssistantController.php`)
- **Masalah Asal:**
  Kode sebelumnya mengeksekusi script prediksi dengan perintah:
  ```php
  // SEBELUMNYA:
  $pythonPathWSL = '/home/indra/.hermes/cache/scratch/venv/bin/python3';
  $command = sprintf('wsl.exe %s %s ...', ...);
  ```
  Ini menyebabkan error **HTTP Status 500** di komputer lain karena path WSL Linux tersebut tidak ada.
- **Solusi yang Diterapkan:**
  1. Dibuat fungsi `runPrediction()` yang mendeteksi Python di sistem Windows (`python`, `py`, `python.exe` Laragon).
  2. Ditambahkan **mekanisme fallback otomatis**: Jika laptop pengguna tidak memiliki Python atau library Machine Learning (`scikit-learn`, `pandas`), sistem otomatis menghitung proyeksi omzet 7 hari ke depan menggunakan bobot *Weighted Moving Average* (H-1: 50%, H-3: 30%, H-7: 20%) serta pola lonjakan akhir pekan (*weekend multiplier* 25-28%) sesuai pola asli kedai.
  3. Hasil prediksi, format tanggal, dan analisis saran bisnis tetap konsisten dan tidak pernah crash lagi.

---

### 2. Relokasi File Model Machine Learning
- **Masalah Asal:**
  File `model_prediksi_omzet_harian_v2.pkl` sebelumnya tersimpan di folder nested:
  `backend/backend/storage/app/models/model_prediksi_omzet_harian_v2.pkl`
  Sedangkan file `predict_omzet.py` mencari file tersebut di:
  `backend/storage/app/models/model_prediksi_omzet_harian_v2.pkl`
- **Solusi yang Diterapkan:**
  Membuat direktori `backend/storage/app/models/` dan menyalin file pickle model ke lokasi yang benar.

---

### 3. Masalah Duplicate Entry pada Database Seeder
- **Masalah Asal:**
  Saat menjalankan `php artisan migrate --seed`, muncul error:
  ```text
  SQLSTATE[23000]: Integrity constraint violation: 1062 Duplicate entry 'TRX00101' for key 'transactions.transactions_id_transaksi_unique'
  ```
  Hal ini terjadi karena tabel `transactions` sudah memiliki data transaksi sehingga insert ulang ID transaksi unik ditolak.
- **Solusi yang Diterapkan:**
  - Menyediakan file `backend/localhost.sql` yang sudah mencakup skema dan seluruh data awal lengkap.
  - Untuk setup di komputer baru, cukup lakukan import database satu baris:
    ```bash
    mysql -u root < localhost.sql
    ```
  - *(Alternatif jika ingin tetap memakai seeder Laravel bawaan: jalankan `php artisan migrate:fresh --seed` agar tabel dikosongkan dahulu).*

---

### 4. Perbaikan Tangkapan Pesan Error di Frontend (`frontend/src/api/client.js`)
- **Masalah Asal:**
  Baris 44 hanya memeriksa `errorData.message`. Jika controller backend mengembalikan JSON dengan key `response` (seperti format controller AI Assistant), frontend hanya menampilkan pesan umum: `Request failed with status 500`.
- **Solusi yang Diterapkan:**
  Memperbarui baris tersebut menjadi:
  ```javascript
  const error = new Error(errorData.message || errorData.response || `Request failed with status ${response.status}`);
  ```
  Sehingga pesan penjelasan dari backend langsung terbaca di antarmuka kasir/pengguna.

---

## 🚀 Panduan Ringkas Menjalankan untuk Teman / Kolaborator Baru

Jika teman meng-clone repo ini dari GitHub:

1. **Pastikan Laragon Aktif** (PHP 8.3 & MySQL).
2. **Setup Backend:**
   ```bash
   cd backend
   cp .env.example .env
   composer install
   php artisan key:generate
   mysql -u root < localhost.sql
   php artisan storage:link
   php artisan serve --port=8000
   ```
3. **Setup Frontend (Tab Terminal Baru):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Buka di browser: `http://localhost:5173`.
   - **Login Admin**: `admin@basoaci.com` / `admin123`
   - **Login Kasir**: `kasir@basoaci.com` / `kasir123`
