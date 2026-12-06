# Panduan Tester - Capstone AI Service

Panduan singkat untuk mencoba asisten AI (RAG + prediksi omzet) tanpa perlu
menyentuh kode.

## 1. Prasyarat

1. AI Service sudah berjalan:
   ```powershell
   .venv\Scripts\uvicorn app.main:app --reload
   ```
2. `AI_SERVICE_KEY` sudah diisi di `.env` (minta ke developer).
3. Untuk pertanyaan penjualan, siapkan `data` ringkasan (contoh ada di bawah).

Cek service hidup:

```powershell
curl.exe http://127.0.0.1:8001/health
```

## 2. Cara paling mudah: CLI

Dari folder `ai-service` (root proyek AI Service):

```powershell
# Tanya menu / SOP (RAG)
.venv\Scripts\python -m scripts.tanya "Berapa harga Paket 22K?"
.venv\Scripts\python -m scripts.tanya "Bagaimana prosedur tutup kasir?"

# Tanya prediksi (model + RAG)
.venv\Scripts\python -m scripts.tanya "Prediksi omzet 7 hari ke depan dan menu apa yang perlu distok?"

# Tanya data penjualan (pakai data contoh)
.venv\Scripts\python -m scripts.tanya --contoh "Berapa total omzet periode ini?"

# Prediksi langsung dari model (tanpa LLM)
.venv\Scripts\python -m scripts.tanya --forecast

# Mode interaktif
.venv\Scripts\python -m scripts.tanya
```

Key dibaca otomatis dari `.env`. Kalau perlu manual: `--key <AI_SERVICE_KEY>`.

## 3. Lewat Swagger UI

Buka **http://127.0.0.1:8001/docs**:

1. Pilih `POST /ai/chat` → **Try it out**.
2. Isi field header `X-API-Key` dengan key dari `.env`.
3. Isi body, misalnya:
   ```json
   { "pertanyaan": "Berapa harga Paket 22K?" }
   ```
4. Klik **Execute**.

Endpoint lain yang bisa dicoba: `POST /ai/forecast`, `GET /v1/models`,
`POST /ai/rag/ask`.

## 4. Lewat PowerShell (tanpa CLI)

```powershell
$key  = "isi-AI_SERVICE_KEY"
$body = @{ pertanyaan = "Prediksi omzet 7 hari ke depan?" } | ConvertTo-Json

Invoke-RestMethod `
  -Uri http://127.0.0.1:8001/ai/chat `
  -Method Post `
  -Headers @{ "X-API-Key" = $key; "Content-Type" = "application/json" } `
  -Body $body | ConvertTo-Json -Depth 6
```

Untuk pertanyaan penjualan, tambahkan `data`:

```powershell
$data = @{
  periode_mulai            = "2026-10-25"
  periode_selesai          = "2026-10-31"
  total_omzet              = 11200000
  jumlah_transaksi         = 185
  rata_rata_per_transaksi  = 60541
  produk_terlaris          = @(
    @{ nama = "Paket 22K"; jumlah_terjual = 70; omzet = 1680000 }
  )
  komposisi_kanal          = @{ Offline = 129; GoFood = 35; WhatsApp = 21 }
  komposisi_pembayaran     = @{ QRIS = 106; Tunai = 79 }
}

$body = @{
  pertanyaan = "Berapa total omzet dan produk terlaris periode ini?"
  data       = $data
} | ConvertTo-Json -Depth 6
```

## 5. Contoh pertanyaan & hasil yang diharapkan

| Pertanyaan | Intent | Sumber | Yang diuji |
|---|---|---|---|
| "Berapa harga Paket 22K?" | `tanya_produk` | `llm` (RAG) | RAG menu |
| "Topping apa saja yang tersedia?" | `tanya_produk` | `llm` (RAG) | RAG menu |
| "Bagaimana prosedur tutup kasir?" | `tanya_produk` | `llm` (RAG) | RAG SOP |
| "Prediksi omzet 7 hari ke depan?" | `tanya_penjualan` | `llm` | model prediksi |
| "Menu apa yang perlu distok minggu depan?" | `tanya_penjualan` | `llm` | prediksi + RAG |
| "Berapa omzet periode ini?" + `data` | `tanya_penjualan` | `llm` | LLM + data |
| "Saya mau pesan 2 porsi Paket 22K" | `pemesanan` | `template` | routing |
| "Pesanan saya telat dan dingin" | `keluhan` | `template` | routing |
| "Siapa presiden Indonesia?" | `tidak_dikenali` | `ditolak` | penolakan OOD |

Pertanyaan prediksi/stok akan mengembalikan field `forecast` berisi 7 item.
Nilai total 7 hari saat ini **Rp10.329.989** (model Linear Regression,
MAPE 12,12%).

## 6. Uji prediksi langsung

```powershell
$key  = "isi-AI_SERVICE_KEY"
$body = @{ hari = 7 } | ConvertTo-Json

Invoke-RestMethod `
  -Uri http://127.0.0.1:8001/ai/forecast `
  -Method Post `
  -Headers @{ "X-API-Key" = $key; "Content-Type" = "application/json" } `
  -Body $body | ConvertTo-Json -Depth 6
```

Response berisi `model`, `mulai`, 7 item `forecast`, `total_omzet`, dan
`catatan` (bila prediksi jauh dari periode latih).

Untuk memakai 7 hari transaksi terbaru, kirim `riwayat`:

```json
{
  "hari": 7,
  "riwayat": [
    {"tanggal": "2026-11-29", "omzet": 1788000},
    {"tanggal": "2026-11-30", "omzet": 1249000},
    {"tanggal": "2026-12-01", "omzet": 1129000},
    {"tanggal": "2026-12-02", "omzet": 1989000},
    {"tanggal": "2026-12-03", "omzet": 1657000},
    {"tanggal": "2026-12-04", "omzet": 1313000},
    {"tanggal": "2026-12-05", "omzet": 1943000}
  ]
}
```

## 7. Kalau hasilnya tidak sesuai

| Gejala | Arti | Solusi |
|---|---|---|
| `401` | Key salah/kosong | Samakan `AI_SERVICE_KEY` di `.env` dan header |
| `422` | Payload tidak valid | Cek format tanggal `YYYY-MM-DD`, angka harus number, `riwayat` minimal 7 hari berurutan |
| `503` + "train_model" | Artefak model belum ada | Jalankan `python -m scripts.train_model --source db` |
| `sumber: ditolak` untuk pertanyaan menu | Skor RAG di bawah `RAG_MIN_SCORE` | Pastikan knowledge base berisi topik itu; lihat `knowledge/` |
| Jawaban "butuh data penjualan" | Intent `tanya_penjualan` tanpa `data` | Kirim field `data` (contoh di atas) |
| Request pertama lambat | Indeks RAG sedang dibangun | Tunggu; request berikutnya cepat dan ter-cache |

Catatan: `/ai/chat` memakai Groq, jadi butuh koneksi internet dan
`GROQ_API_KEY` yang valid. `/ai/forecast` tidak memakai LLM dan tetap jalan
tanpa internet.
