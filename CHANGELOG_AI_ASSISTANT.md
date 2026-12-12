# Changelog: Penambahan Fitur AI Assistant Prediksi Omzet

**Tanggal:** 24 November 2026  
**Versi:** v2.1 (ML Forecasting + Groq LLM Integration & Frontend Widget)

> **Update 6 Desember 2026** (artefak & dokumentasi disinkronkan 13 Desember 2026):
> model dilatih ulang dengan data 1 April–5 Desember 2026 — **6.647 transaksi, 9.937 item,
> 249 hari, omzet Rp402.986.000**. Split temporal: 193 hari latih (8 Apr–17 Okt 2026) dan
> 49 hari uji (18 Okt–5 Des 2026); baseline Moving Average 7 hari.
>
> | Model | MAE (Rp) | RMSE (Rp) | MAPE | R² |
> |---|---:|---:|---:|---:|
> | Baseline MA-7 | 377.729 | 450.636 | 24,13% | −0,0708 |
> | **Linear Regression** ✅ | **207.560** | **286.066** | **12,12%** | **0,5685** |
> | Random Forest | 256.380 | 337.333 | 15,02% | 0,4000 |
> | Gradient Boosting | 249.258 | 329.177 | 15,01% | 0,4286 |
>
> Model final tetap **Linear Regression**: MAE 45% lebih rendah daripada baseline, dan
> Random Forest setelah tuning (`n_estimators=300`, `max_depth=4`, `min_samples_leaf=4`)
> masih lebih tinggi (MAE Rp230.257; −10,2% dari default) dibanding Linear Regression.
> Gradient Boosting tetap pada konfigurasi default (MAE Rp249.258).
>
> Perubahan pendukung pada rilis ini:
> - `ai-service/scripts/train_model.py` membaca empat CSV (v1 + v2) dan memverifikasi
>   reproducibility terhadap notebook retrain (MAE, MAPE, R², total forecast).
> - Artefak aktif diperbarui: `ai-service/models/model_prediksi_omzet_harian.pkl` dan
>   `.metrics.json`. Salinan legacy `backend/storage/app/models/model_info_v2.json` +
>   `model_prediksi_omzet_harian_v2.pkl` disamakan dengan artefak aktif.
> - `ai-service/knowledge/insight_bisnis.md` diperbarui ke periode 1 Apr–5 Des 2026
>   (6.647 transaksi, Rp402,99 juta) lalu indeks RAG dibangun ulang (42 chunk).
> - `README.md`, `QUICKSTART.md`, `DEVNOTES.md`, dan `integrasi.md` diselaraskan
>   (metrik, 46 test, threshold RAG 0.20, status integrasi).
>
> Angka pada tabel perbandingan dan Spesifikasi Model di bawah adalah hasil latih
> periode sebelumnya (s/d 31 Okt 2026) dan disimpan sebagai riwayat.

---

## Ringkasan Perubahan

Menambahkan fitur **Asisten AI** berbasis kombinasi model Machine Learning (**RandomForest Regressor**, kemudian diganti **Linear Regression** pada retraining v2) dan **Groq API** untuk memproyeksikan omzet harian (7 hari ke depan maupun tanggal/hari spesifik dalam rentang tersebut) serta memberikan saran operasional dan pengelolaan stok bahan baku secara interaktif di aplikasi POS **Baso Aci Juara & Es Segar**.

---

## File Baru & Perubahan Utama

### 1. Model Machine Learning (Python + scikit-learn 1.9.1)

**Lokasi model di Backend:**
- `backend/storage/app/models/model_prediksi_omzet_harian_v2.pkl`

> Sejak integrasi dipindah ke `ai-service/`, artefak aktif ada di
> `ai-service/models/model_prediksi_omzet_harian.pkl` (+ `.metrics.json`);
> file di folder backend adalah salinan/arsip.

**Arsip model lokal di Backend (`backend/storage/app/models/archive/model/`):**
- `model_linearregression_v2.pkl` (Model terbaik terpilih)
- `model_randomforest_v2.pkl`
- `model_gradientboosting_v2.pkl`
- `model_info_v2.json`
- `Analisis_Data_Bacitul_CRISP_DM.ipynb` (Notebook pelatihan model CRISP-DM)

**Perbandingan Evaluasi Model — periode latih lama, s/d 31 Okt 2026 (riwayat):**

| Model | MAE (Rp) | RMSE (Rp) | MAPE (%) | R² |
|---|---|---|---|---|
| Baseline (MA-7) | 300.622 | 359.680 | 20.67 | -0.08 |
| **Linear Regression** | **190.486** | **240.129** | **13.16** | **0.52** |
| Random Forest | 200.897 | 259.593 | 13.91 | 0.44 |
| Gradient Boosting | 212.397 | 265.282 | 14.90 | 0.41 |

**Spesifikasi Model — periode latih lama, s/d 31 Okt 2026 (riwayat):**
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