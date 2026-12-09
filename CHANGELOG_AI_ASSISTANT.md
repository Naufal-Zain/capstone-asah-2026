# Changelog: Penambahan Fitur AI Assistant Prediksi Omzet

**Tanggal:** 24 November 2026  
**Versi:** v2.1 (ML Forecasting + Groq LLM Integration & Frontend Widget)

> **Update 6 Desember 2026:** model dilatih ulang dengan data 1 April–5 Desember 2026
> (6.647 transaksi, 249 hari). Hasil terbaru: Linear Regression, MAE Rp207.560,
> MAPE 12,12%, R² 0,5685; baseline MA-7 MAE Rp377.729, MAPE 24,13%.
> Angka pada tabel di bawah adalah hasil latih periode sebelumnya (s/d 31 Okt 2026)
> dan disimpan sebagai riwayat.

---

## Ringkasan Perubahan

Menambahkan fitur **Asisten AI** berbasis kombinasi model Machine Learning (**RandomForest Regressor**) dan **Groq API** untuk memproyeksikan omzet harian (7 hari ke depan maupun tanggal/hari spesifik dalam rentang tersebut) serta memberikan saran operasional dan pengelolaan stok bahan baku secara interaktif di aplikasi POS **Baso Aci Juara & Es Segar**.

---

## File Baru & Perubahan Utama

### 1. Model Machine Learning (Python + scikit-learn 1.9.1)

**Lokasi model di Backend:**
- `backend/storage/app/models/model_prediksi_omzet_harian_v2.pkl`

**Arsip model lokal di Backend (`backend/storage/app/models/archive/model/`):**
- `model_linearregression_v2.pkl` (Model terbaik terpilih)
- `model_randomforest_v2.pkl`
- `model_gradientboosting_v2.pkl`
- `model_info_v2.json`
- `Analisis_Data_Bacitul_CRISP_DM.ipynb` (Notebook pelatihan model CRISP-DM)

**Perbandingan Evaluasi Model (dari notebook):**

| Model | MAE (Rp) | RMSE (Rp) | MAPE (%) | R² |
|---|---|---|---|---|
| Baseline (MA-7) | 300.622 | 359.680 | 20.67 | -0.08 |
| **Linear Regression** | **190.486** | **240.129** | **13.16** | **0.52** |
| Random Forest | 200.897 | 259.593 | 13.91 | 0.44 |
| Gradient Boosting | 212.397 | 265.282 | 14.90 | 0.41 |

**Spesifikasi Model:**
- **Algoritma:** Linear Regression (Terbaik dari notebook)
- **MAE Test:** Rp 190.486
- **R² Score:** 0.5195
- **MAPE:** 13.16%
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