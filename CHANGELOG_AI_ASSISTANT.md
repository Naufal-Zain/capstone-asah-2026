# Changelog: Penambahan Fitur AI Assistant Prediksi Omzet

**Tanggal:** 24 November 2026  
**Versi:** v2.1 (ML Forecasting + Groq LLM Integration & Frontend Widget)

---

## Ringkasan Perubahan

Menambahkan fitur **Asisten AI** berbasis kombinasi model Machine Learning (**RandomForest Regressor**) dan **Groq API** untuk memproyeksikan omzet harian (7 hari ke depan maupun tanggal/hari spesifik dalam rentang tersebut) serta memberikan saran operasional dan pengelolaan stok bahan baku secara interaktif di aplikasi POS **Baso Aci Juara & Es Segar**.

---

## File Baru & Perubahan Utama

### 1. Model Machine Learning (Python + scikit-learn 1.9.1)

**Lokasi model di Backend:**
- `backend/storage/app/models/model_prediksi_omzet_harian_v2.pkl`

**Arsip model di OneDrive:**
- `/mnt/c/Users/Asus/OneDrive/File/Program ASAH/Capstone Project/model/model_prediksi_omzet_harian_v2.pkl` (Best model: RandomForest)
- `/mnt/c/Users/Asus/OneDrive/File/Program ASAH/Capstone Project/model/model_linearregression_v2.pkl`
- `/mnt/c/Users/Asus/OneDrive/File/Program ASAH/Capstone Project/model/model_randomforest_v2.pkl`
- `/mnt/c/Users/Asus/OneDrive/File/Program ASAH/Capstone Project/model/model_gradientboosting_v2.pkl`
- `/mnt/c/Users/Asus/OneDrive/File/Program ASAH/Capstone Project/model/model_info_v2.json`

**Spesifikasi Model:**
- **Algoritma:** RandomForest Regressor
- **MAE Test:** Rp 204.002
- **R² Score:** 0.4276
- **MAPE:** 14,10%
- **Fitur Input:** `hari_ke`, `hari_minggu`, `adalah_weekend`, `omzet_lag1`, `omzet_lag3`, `omzet_lag7`
- **Target Output:** Prediksi omzet harian (Rupiah)

### 2. Backend Laravel - AI Service & Controller

**File baru:**
- `backend/app/ai_service/predict_omzet.py` — Script Python inference untuk menghasilkan proyeksi omzet 7 hari ke depan.
- `backend/app/Http/Controllers/Api/AiAssistantController.php` — Controller API untuk deteksi intent, eksekusi model ML, dan penyusunan saran bisnis via Groq API.

**Fungsi Utama `AiAssistantController`:**
- `chat()` — Endpoint utama (`POST /api/ai/chat`) untuk mendeteksi intent pertanyaan prediksi umum, pertanyaan hari/tanggal spesifik, maupun pertanyaan di luar topik prediksi.
- `handlePrediksiOmzet()` — Mengambil *lag features* (`H-1`, `H-3`, `H-7`) dari database transaksi lunas (`payment_status = 'paid'`), menjalankan `predict_omzet.py`, memfilter tanggal/hari spesifik jika diminta user, dan merakit laporan terstruktur.
- `findSpecificPrediction()` — Mendeteksi kata kunci relatif (`besok`, `lusa`), nama hari (`Senin`–`Minggu`), serta kombinasi tanggal dan bulan yang masuk dalam rentang proyeksi 7 hari.
- `generateLlmText()` — Menghubungi Groq API (`/openai/v1/chat/completions`) dengan pemilihan model chat aktif otomatis, pembersihan karakter *zero-width* serta markdown mentah, dan *fallback* lokal otomatis bila API tidak tersedia.

### 3. Routes API & Konfigurasi Environment

**Perubahan di `backend/routes/api.php`:**
```php
Route::post('/ai/chat', [\App\Http\Controllers\Api\AiAssistantController::class, 'chat']);