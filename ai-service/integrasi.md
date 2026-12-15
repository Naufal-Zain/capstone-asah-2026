# Panduan Integrasi AI Service ke Website POS

> Dokumen ini menjelaskan cara menghubungkan **Capstone AI Service (FastAPI)** ke aplikasi POS **Laravel (backend)** + **ReactJS (frontend)**.
>
> Status: sudah diterapkan (Desember 2026). Prasyarat dan statusnya diperbarui pada 13 Desember 2026.

---

## Daftar Isi

- [Ringkasan](#-ringkasan)
- [Arsitektur](#-arsitektur)
- [Prasyarat Sebelum Integrasi](#-prasyarat-sebelum-integrasi)
- [Kontrak API](#-kontrak-api)
- [Perubahan di AI Service](#-perubahan-di-ai-service)
- [Integrasi Laravel](#-integrasi-laravel)
- [Integrasi React](#-integrasi-react)
- [Deployment](#-deployment)
- [Keamanan](#-keamanan)
- [Pengujian](#-pengujian)
- [Troubleshooting](#-troubleshooting)
- [Checklist](#-checklist)

---

## 🎯 Ringkasan

AI Service adalah layanan terpisah (Python/FastAPI) yang:

1. **Merangkum** data penjualan yang sudah diagregasi Laravel.
2. **Menjawab pertanyaan** owner berdasarkan data penjualan.
3. **Menjawab pertanyaan menu/SOP** lewat RAG dari folder `knowledge/`.

Prinsip utama:

> **Laravel menghitung angka. AI Service hanya merangkum dan menjawab.**
> Jangan pernah mengirim data transaksi mentah ke AI Service — kirim agregat yang sudah jadi.

### Pola integrasi yang dipakai

```
React  →  Laravel  →  AI Service  →  Groq / ChromaDB
```

React **tidak** memanggil AI Service langsung. Semua request lewat Laravel agar:

- API key Groq dan AI Service tidak bocor ke browser.
- Autentikasi & role memakai sistem yang sudah ada (Sanctum).
- Data penjualan diambil dari database oleh Laravel, bukan dikirim dari React.
- Rate limit, cache, logging, dan fallback terpusat di Laravel.

---

## 🏗️ Arsitektur

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser (React)                       │
│  - Halaman Dashboard / Asisten AI                            │
│  - POST /api/ai/chat  { pertanyaan }                         │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTPS + Sanctum
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                      Laravel (PHP)                           │
│  1. Validasi user & role Owner                               │
│  2. Agregasi data dari MySQL                                 │
│     (omzet, transaksi, produk, kanal, forecast, stok)        │
│  3. Cache 10 menit (opsional)                                │
│  4. HTTP client → AI Service                                 │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTP internal + X-API-Key
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                 AI Service (FastAPI :8001)                   │
│  /ai/chat       → intent classifier → RAG / LLM data         │
│  /ai/summary    → LLM ringkasan (+ cache internal)           │
│  /ai/rag/ask    → ChromaDB → LLM                             │
│  /ai/rag/reindex→ rebuild index (admin only!)                │
└───────────────────────────┬─────────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
        Groq API (LLM)              ChromaDB (lokal)
```

### Mode jaringan

| Mode | AI Service URL | Keterangan |
|---|---|---|
| Development | `http://127.0.0.1:8001` | Laravel & AI Service di mesin yang sama |
| Docker Compose | `http://ai-service:8000` | Nama service di network Docker |
| VPS tanpa Docker | `http://127.0.0.1:8001` | FastAPI hanya listen localhost |
| Produksi | **internal only** | Port AI Service jangan dibuka ke publik |

---

## ⚠️ Prasyarat Sebelum Integrasi

Integrasi sudah berjalan. Rincian prasyarat (diperbarui 13 Desember 2026):

| Prioritas | Item | Status |
|---|---|---|
| ✅ | `POST /ai/chat` 500 karena `models/*.pkl` tidak ada | **Selesai** — klasifikasi intent memakai aturan kata kunci; model prediksi dimuat terpisah dari `models/` |
| ✅ | `chromadb` belum ada di `requirements.txt` | **Selesai** — `chromadb==1.5.9` (tanpa C++) |
| ✅ | Belum ada autentikasi `X-API-Key` | **Selesai** — `app/auth.py`, semua endpoint mahal diproteksi |
| ✅ | `POST /ai/rag/reindex` terbuka | **Selesai** — butuh `X-API-Key` |
| ✅ | Threshold RAG `0.10` terlalu longgar | **Selesai** — dikalibrasi ke `0.20` |
| ✅ | Knowledge base SOP/panduan masih CONTOH | **Selesai** — 54 chunk dari menu, manajemen menu, SOP, panduan, FAQ, dan insight bisnis |
| ✅ | Belum ada Dockerfile/compose nyata | **Selesai** — `Dockerfile` + `docker-compose.yml` dengan healthcheck |
| ✅ | Belum ada logging/observability | **Sebagian** — log per request + `X-Request-ID`, belum metrics |
| ✅ | Tidak ada validasi konsistensi data | **Selesai** — payload tidak konsisten ditolak `422` (lihat §Validasi) |

**Catatan:** pastikan `AI_SERVICE_KEY` sama di `ai-service/.env` dan `backend/.env`.

### Validasi payload (`422`)

`RingkasanData` divalidasi silang sebelum diproses. Pastikan agregat dari
Laravel konsisten, jika tidak service mengembalikan `422` dengan pesan jelas:

| Aturan | Contoh pesan |
|---|---|
| `rata_rata_per_transaksi ≈ total_omzet / jumlah_transaksi` (toleransi 2%) | `rata_rata_per_transaksi tidak konsisten: ...` |
| `sum(produk_terlaris.omzet) ≤ total_omzet` | `total omzet produk_terlaris (...) melebihi total_omzet` |
| `periode_mulai ≤ periode_selesai` | `periode_mulai (...) tidak boleh setelah ...` |
| `sum(komposisi_kanal) ≤ jumlah_transaksi` | `jumlah komposisi_kanal (...) melebihi jumlah_transaksi` |

Tangani `422` di Laravel sebagai bug agregasi (bukan error pengguna), lalu
perbaiki builder data — jangan retry.

---

## 📡 Kontrak API

Base URL contoh: `http://127.0.0.1:8001`

| Method | Path | Fungsi | Butuh data penjualan |
|---|---|---|---|
| GET | `/health` | Cek service hidup | Tidak |
| POST | `/ai/summary` | Ringkasan naratif periode | Ya |
| POST | `/ai/ask` | Tanya jawab berbasis data | Ya |
| GET | `/ai/summary/sample` | Uji cepat data contoh | Tidak |
| POST | `/ai/rag/ask` | Tanya menu/SOP/panduan | Tidak |
| POST | `/ai/rag/reindex` | Rebuild indeks knowledge | Tidak |
| POST | `/ai/chat` | Chat dengan klasifikasi intent (LLM + RAG + prediksi) | Opsional |
| POST | `/ai/forecast` | Prediksi omzet harian dari model (tanpa LLM) | Tidak |
| GET | `/v1/models` | Daftar model (klien OpenAI-compatible) | Tidak |
| POST | `/v1/chat/completions` | Proxy chat ke Groq (format OpenAI) | Tidak |

### Payload data penjualan (`RingkasanData`)

Semua angka **wajib** dikirim sebagai number (bukan string).

```json
{
  "data": {
    "periode_mulai": "2026-10-25",
    "periode_selesai": "2026-10-31",
    "total_omzet": 11200000,
    "jumlah_transaksi": 185,
    "rata_rata_per_transaksi": 60541,
    "produk_terlaris": [
      { "nama": "Paket 22K", "jumlah_terjual": 70, "omzet": 1680000 }
    ],
    "komposisi_kanal": { "Offline": 129, "GoFood": 35, "WhatsApp": 21 },
    "komposisi_pembayaran": { "QRIS": 106, "Tunai": 79 },
    "prediksi_7_hari": [
      {
        "tanggal": "2026-11-01",
        "hari": "Minggu",
        "omzet": 2130250,
        "estimasi_transaksi": 35,
        "estimasi_porsi": 101
      }
    ],
    "model_prediksi": {
      "nama_model": "Linear Regression",
      "mape": 12.12,
      "mae": 207560
    },
    "estimasi_stok_7_hari": [
      { "bahan": "Paket 22K", "kebutuhan": 115, "satuan": "porsi" }
    ]
  }
}
```

### `/ai/chat`

Request:

```json
{
  "pertanyaan": "Prediksi omzet 7 hari ke depan dan menu apa yang perlu distok?",
  "peran": "admin",
  "data": { "...": "RingkasanData (opsional)" },
  "riwayat": [
    { "tanggal": "2026-10-25", "omzet": 1375000 },
    { "tanggal": "2026-10-26", "omzet": 1452000 },
    { "tanggal": "2026-10-27", "omzet": 1398000 },
    { "tanggal": "2026-10-28", "omzet": 1421000 },
    { "tanggal": "2026-10-29", "omzet": 1405000 },
    { "tanggal": "2026-10-30", "omzet": 1488000 },
    { "tanggal": "2026-10-31", "omzet": 1521000 }
  ]
}
```

`riwayat` opsional (minimal 7 hari berurutan). Kirim ini agar lag model
mengikuti transaksi terbaru; bila kosong, dipakai riwayat di artefak model.

`peran` diisi backend (`admin`/`kasir`, default `admin`). Bila `peran=kasir`
dan intent `tanya_penjualan` (termasuk prediksi), server membalas
`sumber: "ditolak"` dengan `forecast: null`; backend Laravel juga menyaring
ulang respons sebelum diteruskan ke frontend.

Response (pertanyaan prediksi memakai asisten terpadu):

```json
{
  "jawaban": "Estimasi omzet 7 hari ke depan Rp10.329.989 (MAPE 12,12%)...",
  "intent": "tanya_penjualan",
  "confidence": 0.75,
  "sumber": "llm",
  "catatan": "intent=tanya_penjualan, confidence=75%; prediksi; rag: menu.md",
  "forecast": [
    {
      "tanggal": "2026-11-01",
      "hari": "Minggu",
      "prediksi_omzet": 2130250,
      "estimasi_transaksi": 35,
      "estimasi_porsi": 101
    }
  ]
}
```

Nilai `sumber`: `llm` | `template` | `ditolak`. `forecast` hanya ada bila
model prediksi dipakai, sehingga React bisa langsung menggambar tabel.

### `/ai/forecast`

Tanpa LLM — murni model. Cocok untuk mengisi dashboard.

```json
{
  "hari": 7,
  "riwayat": [ { "tanggal": "2026-10-25", "omzet": 1375000 } ]
}
```

Response berisi `model` (nama, MAPE, MAE, R², periode latih), `forecast`
(7 item), `total_omzet`, dan `catatan` bila prediksi jauh dari periode latih.

> `/ai/chat` adalah endpoint yang direkomendasikan untuk widget POS karena sudah menangani routing intent. Endpoint ini **harus diperbaiki dulu** (lihat prasyarat).

### `/ai/rag/ask`

Request:

```json
{ "pertanyaan": "Bagaimana cara mencetak struk?" }
```

Response:

```json
{
  "jawaban": "Setelah transaksi tersimpan, tekan tombol Cetak struk pada jendela struk.",
  "sumber": "llm",
  "catatan": "sumber: sop_kasir.md"
}
```

### `/ai/intent`

Klasifikasi intent tanpa memanggil LLM (bukti model untuk rubrik).

Request:

```json
{ "pertanyaan": "Input pesanan 2 porsi Paket 22K untuk meja 4" }
```

Response:

```json
{
  "pertanyaan": "Input pesanan 2 porsi Paket 22K untuk meja 4",
  "intent": "pemesanan",
  "confidence": 0.9532,
  "all_scores": { "keluhan": 0.0107, "lainnya": 0.0105, "pemesanan": 0.9532, "tanya_penjualan": 0.0134, "tanya_produk": 0.0121 },
  "backend": "tfidf-logreg",
  "tujuan": "kasir"
}
```

Nilai `tujuan`: `rag` (produk), `data_penjualan` (penjualan), `kasir` (pemesanan),
`pemilik_usaha` (keluhan), `ditolak` (lainnya/tidak dikenali).

### `/ai/keluhan`

Daftar tiket keluhan untuk pemilik usaha (butuh `X-API-Key`; di Laravel:
`GET /api/ai/keluhan`, middleware `role:admin`).

```json
{
  "jumlah": 1,
  "keluhan": [
    {
      "tiket": "KEL-20261213-AB12",
      "waktu": "2026-12-13T10:00:00",
      "teks": "Aplikasi error saat menyimpan transaksi",
      "status": "baru",
      "kanal": "chat",
      "confidence": 0.8401,
      "diperbarui": null
    }
  ]
}
```

**Ubah status tiket (khusus admin):**

```http
PATCH /api/ai/keluhan/{tiket}
Authorization: Bearer <token-admin>

{"status": "selesai"}
```

Body `status` hanya `baru` atau `selesai` (default `selesai`). Response berisi
entri yang sudah diperbarui dan field `diperbarui`; tiket yang tidak ada → `404`,
AI Service tidak dapat dihubungi → `503`.

`/ai/chat` membuat tiket ini otomatis saat intent `keluhan`; response chat
menyertakan field `tiket` dan nomornya di teks jawaban.

---

## 🔧 Perubahan di AI Service

### 1. API key middleware — ✅ sudah tersedia

Implementasinya ada di `app/auth.py` dan sudah dipasang di endpoint mahal:

| Endpoint | Auth |
|---|---|
| `GET /health` | ❌ publik |
| `GET /ai/summary/sample` | ❌ publik (demo, hasil di-cache) |
| `POST /ai/summary` | ✅ |
| `POST /ai/ask` | ✅ |
| `POST /ai/rag/ask` | ✅ |
| `POST /ai/rag/reindex` | ✅ |
| `POST /ai/chat` | ✅ |
| `POST /ai/intent` | ✅ |
| `GET /ai/keluhan` | ✅ (admin/pemilik) |
| `PATCH /ai/keluhan/{tiket}` | ✅ (admin/pemilik) |

Jika `AI_SERVICE_KEY` kosong, auth dimatikan (mode dev) dan service mencatat
peringatan saat start. Perbandingan key memakai `hmac.compare_digest`
(constant-time).

### 2. Set environment

```env
AI_SERVICE_KEY=isi_string_panjang_acak
```

Generate:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Nilai yang sama dipakai di `.env` Laravel (`AI_SERVICE_KEY`).

### 3. CORS (hanya jika React memanggil langsung)

Cukup isi env, tidak perlu ubah kode:

```env
CORS_ORIGINS=http://localhost:5173,https://pos.example.com
```

Default kosong = CORS mati (pola yang disarankan: Laravel memanggil
server-to-server).

> Direct call berarti API key ikut terkirim ke browser — **tidak disarankan**.

### 4. `/ai/chat` — ✅ sudah diperbaiki

Classifier memakai model terlatih `models/intent_classifier.pkl` (TF-IDF kata +
karakter, Logistic Regression, 5 kelas). Metrik data uji (60 kalimat): accuracy 0,9833,
macro-F1 0,9846 (baseline aturan 0,5833/0,5684); CV 5-fold 0,8872. Bila artefak tidak ada atau
keyakinan model < `INTENT_MIN_CONFIDENCE` (default 0,40), classifier kembali ke
aturan kata kunci (word-boundary untuk kata pendek), jadi `/ai/chat` tetap
berfungsi tanpa `models/*.pkl`. Kegagalan klasifikasi ditangkap dan menghasilkan
`tidak_dikenali`, bukan 500.

Intent `keluhan` sekarang membuat tiket `KEL-YYYYMMDD-XXXX` di
`logs/keluhan.jsonl` dan bisa dibaca pemilik lewat `/ai/keluhan` atau
`/api/ai/keluhan` (khusus admin).

### 5. Konfigurasi — ✅ sudah disamakan

- `requirements.txt` memuat `chromadb==1.5.9` (wheel prebuilt, tanpa C++ Build Tools).
- `sentence-transformers==6.3.0` ada di `requirements.txt` sebagai dependensi default (embedding RAG produksi); model `paraphrase-multilingual-MiniLM-L12-v2` diunduh sekali saat pertama dipakai.
- `RAG_MIN_SCORE=0.35` hasil kalibrasi `sentence-transformers` (`python -m scripts.calibrate_rag`, 13 Des 2026, 54 chunk); nilai lama `0.20` tetap dipakai pytest dengan backend `hashing`. Kalibrasi ulang bila model atau jumlah dokumen berubah.
- `.env.example` tidak berisi key asli.
- Path `knowledge/`, `.chroma/`, `models/`, `data/` di-anchor ke root proyek, bukan CWD.

---

## 🐘 Integrasi Laravel

### 1. Environment

`.env` Laravel:

```env
AI_SERVICE_URL=http://127.0.0.1:8001
AI_SERVICE_KEY=isi_sama_dengan_AI_SERVICE_KEY
AI_SERVICE_TIMEOUT=30
```

`config/services.php`:

```php
return [
    // ...
    'ai' => [
        'url' => env('AI_SERVICE_URL', 'http://127.0.0.1:8001'),
        'key' => env('AI_SERVICE_KEY'),
        'timeout' => (int) env('AI_SERVICE_TIMEOUT', 30),
    ],
];
```

### 2. HTTP Client

`app/Services/AiServiceClient.php`:

```php
<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class AiServiceClient
{
    private string $baseUrl;
    private ?string $apiKey;
    private int $timeout;

    public function __construct()
    {
        $this->baseUrl = rtrim(config('services.ai.url'), '/');
        $this->apiKey = config('services.ai.key');
        $this->timeout = config('services.ai.timeout', 30);
    }

    public function chat(string $pertanyaan, ?array $data = null, ?array $riwayat = null): array
    {
        return $this->post('/ai/chat', array_filter([
            'pertanyaan' => $pertanyaan,
            'data' => $data,
            'riwayat' => $riwayat,
        ]));
    }

    public function forecast(int $hari = 7, ?array $riwayat = null): array
    {
        return $this->post('/ai/forecast', array_filter([
            'hari' => $hari,
            'riwayat' => $riwayat,
        ]));
    }

    public function summary(array $data): array
    {
        return $this->post('/ai/summary', ['data' => $data]);
    }

    public function ragAsk(string $pertanyaan): array
    {
        return $this->post('/ai/rag/ask', ['pertanyaan' => $pertanyaan]);
    }

    private function post(string $path, array $payload): array
    {
        try {
            $response = Http::baseUrl($this->baseUrl)
                ->withHeaders(['X-API-Key' => $this->apiKey])
                ->timeout($this->timeout)
                ->retry(2, 300, throw: false)
                ->post($path, $payload);

            if ($response->failed()) {
                throw new RuntimeException(
                    "AI Service error {$response->status()}: ".$response->body()
                );
            }

            return $response->json();
        } catch (ConnectionException $e) {
            throw new RuntimeException('AI Service tidak dapat dihubungi.', 0, $e);
        }
    }
}
```

### 3. Builder agregat data

Buat `app/Services/AiSummaryBuilder.php`. **Sesuaikan query dengan skema POS Anda** — contoh di bawah hanya kerangka.

```php
<?php

namespace App\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class AiSummaryBuilder
{
    public function build(Carbon $start, Carbon $end): array
    {
        // TODO: sesuaikan nama tabel/kolom dengan database POS.
        $totalOmzet = (int) DB::table('transactions')
            ->whereBetween('created_at', [$start, $end])
            ->sum('total');

        $jumlahTransaksi = (int) DB::table('transactions')
            ->whereBetween('created_at', [$start, $end])
            ->count();

        return [
            'periode_mulai' => $start->toDateString(),
            'periode_selesai' => $end->toDateString(),
            'total_omzet' => $totalOmzet,
            'jumlah_transaksi' => $jumlahTransaksi,
            'rata_rata_per_transaksi' => $jumlahTransaksi > 0
                ? (int) round($totalOmzet / $jumlahTransaksi)
                : 0,
            'produk_terlaris' => $this->produkTerlaris($start, $end),
            'komposisi_kanal' => $this->komposisiKanal($start, $end),
            'komposisi_pembayaran' => $this->komposisiPembayaran($start, $end),
            'prediksi_7_hari' => $this->prediksi7Hari(),
            'model_prediksi' => $this->modelInfo(),
            'estimasi_stok_7_hari' => $this->estimasiStok(),
        ];
    }

    private function produkTerlaris(Carbon $start, Carbon $end): array
    {
        // Sesuaikan: group by product, hitung qty & omzet.
        return [];
    }

    private function komposisiKanal(Carbon $start, Carbon $end): array
    {
        // Contoh hasil: ['Offline' => 129, 'GoFood' => 35, 'WhatsApp' => 21]
        return [];
    }

    private function komposisiPembayaran(Carbon $start, Carbon $end): array
    {
        // Contoh hasil: ['QRIS' => 106, 'Tunai' => 79]
        return [];
    }

    private function prediksi7Hari(): array
    {
        // Ambil dari tabel hasil forecast / model yang sudah ada.
        // Jangan menghitung prediksi di AI Service.
        return [];
    }

    private function modelInfo(): ?array
    {
        return [
            'nama_model' => 'Linear Regression',
            'mape' => 12.12,
            'mae' => 207560,
        ];
    }

    private function estimasiStok(): array
    {
        // Sesuaikan dengan data BOM / konversi resep.
        return [];
    }
}
```

Aturan mapping:

- `int` untuk rupiah, jumlah transaksi, porsi.
- `float` untuk `mape`/`kebutuhan` bila pecahan.
- Tanggal `YYYY-MM-DD`.
- Field opsional boleh `null`, tetapi jangan kirim string kosong untuk angka.
- Pastikan `sum(produk_terlaris.omzet) <= total_omzet`.

### 4. Controller

`app/Http/Controllers/Api/AiController.php`:

```php
<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AiServiceClient;
use App\Services\AiSummaryBuilder;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class AiController extends Controller
{
    public function __construct(
        private AiServiceClient $ai,
        private AiSummaryBuilder $summaryBuilder,
    ) {}

    public function chat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pertanyaan' => ['required', 'string', 'max:500'],
            'periode_mulai' => ['nullable', 'date'],
            'periode_selesai' => ['nullable', 'date', 'after_or_equal:periode_mulai'],
        ]);

        $start = isset($validated['periode_mulai'])
            ? Carbon::parse($validated['periode_mulai'])
            : now()->subDays(6)->startOfDay();

        $end = isset($validated['periode_selesai'])
            ? Carbon::parse($validated['periode_selesai'])->endOfDay()
            : now()->endOfDay();

        $data = $this->summaryBuilder->build($start, $end);

        try {
            $result = $this->ai->chat($validated['pertanyaan'], $data);
        } catch (RuntimeException $e) {
            Log::warning('AI chat gagal', ['error' => $e->getMessage()]);

            return response()->json([
                'jawaban' => 'Asisten AI sedang tidak tersedia. Silakan coba beberapa saat lagi.',
                'sumber' => 'template',
                'catatan' => null,
            ], 200);
        }

        return response()->json($result);
    }

    public function summary(Request $request): JsonResponse
    {
        $start = $request->date('periode_mulai') ?? now()->subDays(6)->startOfDay();
        $end = $request->date('periode_selesai')?->endOfDay() ?? now()->endOfDay();

        $data = $this->summaryBuilder->build($start, $end);
        $cacheKey = 'ai:summary:'.md5(json_encode($data));

        $result = Cache::remember($cacheKey, now()->addMinutes(10), function () use ($data) {
            return $this->ai->summary($data);
        });

        return response()->json($result);
    }
}
```

### 5. Route

`routes/api.php`:

```php
use App\Http\Controllers\Api\AiController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:owner'])->prefix('ai')->group(function () {
    Route::post('/chat', [AiController::class, 'chat']);
    Route::post('/summary', [AiController::class, 'summary']);
});
```

Catatan:

- Ganti `role:owner` dengan middleware role yang sudah ada di project.
- Jangan membuat route publik untuk `/ai/rag/reindex`.
- Data penjualan **tidak** diterima dari React; Laravel membangunnya sendiri.

### 6. Rate limit

`app/Providers/RouteServiceProvider.php` atau `bootstrap/app.php` (sesuai versi Laravel):

```php
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Support\Facades\RateLimiter;

RateLimiter::for('ai', function ($request) {
    return Limit::perMinute(30)->by($request->user()?->id ?: $request->ip());
});

// Baca/ubah tiket keluhan tidak memanggil LLM, jadi kuotanya dipisah.
RateLimiter::for('ai-read', function ($request) {
    return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
});
```

Lalu:

```php
Route::middleware(['auth:sanctum', 'role:owner'])->prefix('ai')->group(function () {
    Route::post('/chat', ...)->middleware('throttle:ai');
    Route::post('/summary', ...)->middleware('throttle:ai');
    Route::get('/keluhan', ...)->middleware('throttle:ai-read');
});
```

### 7. Penanganan error

| Kondisi | Tindakan Laravel |
|---|---|
| AI Service mati / timeout | Return pesan ramah, `sumber: template`, log warning |
| HTTP 401 | Cek `AI_SERVICE_KEY` di kedua sisi |
| HTTP 422 | Payload tidak sesuai kontrak → log body, perbaiki builder |
| HTTP 500 | Bug di AI Service → log + alert |
| `sumber: ditolak` | Tampilkan jawaban penolakan apa adanya |

---

## ⚛️ Integrasi React

### 1. API helper

`src/api/ai.js`:

```js
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  withCredentials: true,
  headers: { Accept: 'application/json' },
});

export async function tanyaAi(pertanyaan) {
  const { data } = await api.post('/ai/chat', { pertanyaan });
  return data; // { jawaban, intent, confidence, sumber, catatan }
}

export async function ringkasanAi(periodeMulai, periodeSelesai) {
  const { data } = await api.post('/ai/summary', {
    periode_mulai: periodeMulai,
    periode_selesai: periodeSelesai,
  });
  return data;
}
```

### 2. Komponen chat

```jsx
import { useState } from 'react';
import { tanyaAi } from '../api/ai';

export default function AiChat() {
  const [pertanyaan, setPertanyaan] = useState('');
  const [pesan, setPesan] = useState([]);
  const [loading, setLoading] = useState(false);

  async function kirim(e) {
    e.preventDefault();
    const teks = pertanyaan.trim();
    if (!teks || loading) return;

    setPesan((prev) => [...prev, { role: 'user', teks }]);
    setPertanyaan('');
    setLoading(true);

    try {
      const hasil = await tanyaAi(teks);
      setPesan((prev) => [
        ...prev,
        { role: 'ai', teks: hasil.jawaban, sumber: hasil.sumber },
      ]);
    } catch (err) {
      setPesan((prev) => [
        ...prev,
        { role: 'ai', teks: 'Gagal menghubungi asisten. Coba lagi.', sumber: 'error' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="space-y-2">
        {pesan.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'text-right' : 'text-left'}>
            <span className="inline-block rounded-lg bg-slate-100 px-3 py-2">
              {m.teks}
            </span>
            {m.sumber && (
              <div className="text-xs text-slate-400">sumber: {m.sumber}</div>
            )}
          </div>
        ))}
        {loading && <div className="text-sm text-slate-500">Asisten sedang mengetik…</div>}
      </div>

      <form onSubmit={kirim} className="flex gap-2">
        <input
          value={pertanyaan}
          onChange={(e) => setPertanyaan(e.target.value)}
          maxLength={500}
          placeholder="Tanya omzet, produk terlaris, stok…"
          className="flex-1 rounded-lg border px-3 py-2"
        />
        <button disabled={loading} className="rounded-lg bg-slate-900 px-4 py-2 text-white">
          Kirim
        </button>
      </form>
    </div>
  );
}
```

### 3. Panel insight di dashboard

```jsx
import { useEffect, useState } from 'react';
import { ringkasanAi } from '../api/ai';

export default function AiInsight({ mulai, selesai }) {
  const [insight, setInsight] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let aktif = true;
    setLoading(true);

    ringkasanAi(mulai, selesai)
      .then((data) => aktif && setInsight(data))
      .catch(() => aktif && setInsight(null))
      .finally(() => aktif && setLoading(false));

    return () => { aktif = false; };
  }, [mulai, selesai]);

  if (loading) return <div className="animate-pulse">Menyusun insight…</div>;
  if (!insight) return <div className="text-sm text-slate-500">Insight tidak tersedia.</div>;

  return (
    <section className="rounded-xl border p-4">
      <h3 className="mb-2 font-semibold">Insight AI</h3>
      <p className="whitespace-pre-line text-sm">{insight.jawaban}</p>
      <span className="text-xs text-slate-400">sumber: {insight.sumber}</span>
    </section>
  );
}
```

### 4. UX yang disarankan

- Tampilkan loading 2–10 detik; jangan biarkan tombol bisa diklik berulang.
- Tampilkan badge `llm` / `template` agar transparan.
- Simpan riwayat chat di state; jangan kirim seluruh riwayat ke server (kontrak saat ini single-turn).
- Batasi input 500 karakter (sesuai validasi FastAPI & Laravel).
- Tampilkan disclaimer: prediksi adalah estimasi, bukan kepastian.

---

## 🐳 Deployment

### Docker Compose (gambaran)

```yaml
services:
  app:
    build: ./laravel
    depends_on: [db, ai-service]
    environment:
      AI_SERVICE_URL: http://ai-service:8000
      AI_SERVICE_KEY: ${AI_SERVICE_KEY}
    # ...

  db:
    image: mysql:8
    # ...

  ai-service:
    build: ./ai-service
    environment:
      GROQ_API_KEY: ${GROQ_API_KEY}
      AI_SERVICE_KEY: ${AI_SERVICE_KEY}
      EMBEDDING_BACKEND: sentence-transformers
      EMBEDDING_MODEL: paraphrase-multilingual-MiniLM-L12-v2
      RAG_MIN_SCORE: "0.35"
    volumes:
      - chroma_data:/app/.chroma
      - ./ai-service/knowledge:/app/knowledge:ro
    # TIDAK ada "ports" → hanya bisa diakses network internal
    restart: unless-stopped

volumes:
  chroma_data:
```

### Dockerfile AI Service (ringkas)

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ ./app/
COPY knowledge/ ./knowledge/
COPY scripts/ ./scripts/
# Jangan COPY .env — gunakan environment variable
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

> Build indeks bisa dilakukan saat container start (entrypoint) atau saat build. Jika memakai volume `.chroma`, indeks di image akan tertutup volume — pastikan reindex dijalankan sekali setelah deploy.

### Nginx (VPS tanpa Docker)

```nginx
server {
    listen 80;
    server_name pos.example.com;
    root /var/www/pos/public;

    location / {
        try_files $uri /index.php?$query_string;
    }

    location ~ \.php$ {
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
    }

    # AI Service TIDAK di-proxy ke publik.
}
```

FastAPI:

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8001 --workers 1
```

Gunakan 1 worker untuk capstone agar cache & rate limiter konsisten. Jika multi-worker, cache/rate limit menjadi per-proses.

---

## 🔒 Keamanan

- [x] `GROQ_API_KEY` hanya ada di environment server, tidak di repo/browser.
- [x] `AI_SERVICE_KEY` panjang & acak; beda dari key Groq.
- [x] Di lokal AI Service hanya listen `127.0.0.1:8001`; artefak deployment sudah tersedia tetapi belum diekspos ke publik.
- [x] `/ai/rag/reindex` hanya bisa dipanggil dengan `X-API-Key`; Laravel tidak menyediakan route yang meneruskannya.
- [x] Endpoint Laravel memakai `auth:api` + `role:admin` untuk summary/forecast/keluhan; chat terbuka untuk admin & kasir.
- [x] Rate limit per user di Laravel (30/menit LLM, 60/menit tiket) sebagai lapis pertama.
- [x] Validasi panjang pertanyaan (≤500) dan payload.
- [x] Log tidak memuat API key; hanya method, path, status, dan `X-Request-ID`.
- [ ] Privacy policy: data agregat dikirim ke Groq (pihak ketiga) — belum ada halaman kebijakan privasi.
- [ ] HTTPS di domain publik — menunggu deployment.
- [ ] Rotasi key Groq bila pernah terekspos (mis. di history Git).

---

## 🧪 Pengujian

### 1. Uji AI Service langsung

```bash
curl http://127.0.0.1:8001/health

curl -X POST http://127.0.0.1:8001/ai/rag/ask \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $AI_SERVICE_KEY" \
  -d '{"pertanyaan":"Bagaimana cara mencetak struk?"}'

curl -X POST http://127.0.0.1:8001/ai/summary \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $AI_SERVICE_KEY" \
  -d @summary.json
```

### 2. Uji kontrak dari Laravel

```bash
php artisan tinker
```

```php
$data = app(App\Services\AiSummaryBuilder::class)->build(now()->subDays(6), now());
app(App\Services\AiServiceClient::class)->summary($data);
```

Jika 422, berarti mapping payload belum sesuai `app/schemas.py`.

### 3. Feature test Laravel dengan fake

```php
use Illuminate\Support\Facades\Http;

it('meneruskan pertanyaan ke ai service', function () {
    Http::fake([
        '*/ai/chat' => Http::response([
            'jawaban' => 'Paket 22K terlaris.',
            'intent' => 'tanya_penjualan',
            'confidence' => 0.9,
            'sumber' => 'llm',
            'catatan' => null,
        ], 200),
    ]);

    $this->actingAs($owner)
        ->postJson('/api/ai/chat', ['pertanyaan' => 'Produk terlaris?'])
        ->assertOk()
        ->assertJsonPath('sumber', 'llm');
});
```

### 4. Uji jalur gagal

- Matikan AI Service → Laravel harus mengembalikan pesan ramah (bukan 500).
- Hapus `GROQ_API_KEY` di AI Service → harus jatuh ke `sumber: template`.
- Kirim pertanyaan OOD → harus `sumber: ditolak` (uji juga threshold RAG).
- Kirim payload dengan angka string → FastAPI 422; pastikan builder meng-cast.

---

## 🐛 Troubleshooting

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| Laravel `Connection refused` | AI Service mati / URL salah | Cek `AI_SERVICE_URL`, container health |
| HTTP 401 | `AI_SERVICE_KEY` beda | Samakan env di kedua sisi |
| HTTP 422 | Tipe data/field tidak cocok | Bandingkan payload dengan `schemas.py` |
| HTTP 500 di `/ai/chat` | Model intent tidak ada | Perbaiki classifier / fallback |
| Jawaban selalu `template` | Groq key kosong/limit/timeout | Cek key, kuota, `LLM_TIMEOUT_SECONDS` |
| RAG selalu `ditolak` | Threshold terlalu tinggi | Turunkan `RAG_MIN_SCORE`, reindex |
| RAG menjawab OOD | Threshold terlalu rendah | Naikkan threshold, kalibrasi ulang |
| Jawaban tidak relevan | Embedding backend tidak cocok dengan indeks | Reindex setelah ganti `EMBEDDING_BACKEND` |
| Request lambat | Cold start model / LLM lambat | Warm-up startup, loading state, cache |
| Data angka aneh | Mapping agregasi salah | Validasi `total ≈ rata_rata × transaksi` |

---

## ✅ Checklist

### AI Service

- [x] Key Groq hanya di environment; tidak masuk repo
- [x] `chromadb` + `sentence-transformers` masuk `requirements.txt`
- [x] `/ai/chat` tidak 500 (model tersedia atau fallback rules)
- [x] `X-API-Key` diterapkan pada endpoint mahal
- [x] `/ai/rag/reindex` terlindungi API key
- [x] Threshold RAG dikalibrasi (`0.35`, 54 chunk)
- [x] Knowledge base berisi dokumen internal asli (bukan CONTOH)
- [x] `pytest` + mock Groq (58 test lulus)
- [x] Logging terstruktur + `X-Request-ID`
- [x] Dockerfile + `docker-compose.yml` + healthcheck (non-root)
- [x] Model intent 5 kelas + artefak `.pkl` + notebook pelatihan
- [x] Tiket keluhan `GET/PATCH` + lock lintas proses
- [ ] Model sentimen ulasan pelanggan (opsional; dataset berlabel belum tersedia)
- [ ] CI GitHub Actions (pytest + docker build)

### Laravel

- [x] `config/services.php` + `.env`
- [x] `AiServiceClient` (timeout 30 detik, retry 2×, log URL saat koneksi gagal)
- [x] `AiSummaryBuilder` sesuai skema DB
- [x] Route `auth:api`; summary/forecast/keluhan memakai `role:admin`
- [x] Rate limit per user (30/menit LLM, 60/menit tiket)
- [x] Cache ringkasan 10 menit per user
- [x] Error handling & logging + fallback template
- [x] Feature test dengan `Http::fake` (18 test, 9 khusus AI)
- [x] Proxy tiket keluhan untuk admin

### React

- [x] Halaman/widget Asisten AI
- [x] Loading & error state (termasuk tombol coba lagi)
- [x] Batas 500 karakter
- [x] Badge sumber (`AI`/`Template`/`Gagal`) + intent + confidence
- [x] Tidak mengirim data penjualan dari browser
- [x] Uji end-to-end dengan role admin & kasir
- [x] Halaman Keluhan: filter Baru/Selesai/Semua + ubah status
- [x] GET dedup + pesan 429 ramah di `src/api/client.js`

### Deployment

- [x] Dockerfile AI Service + backend, healthcheck, restart policy
- [ ] AI Service tidak terekspos publik (saat ini masih `127.0.0.1:8001`)
- [ ] HTTPS
- [ ] Backup `.chroma` / knowledge
- [ ] Monitoring error rate & latency

---

## 📌 Ringkasan Alur End-to-End

1. Owner membuka dashboard React.
2. React memanggil `POST /api/ai/chat` ke Laravel.
3. Laravel memvalidasi role, membangun `RingkasanData` dari database.
4. Laravel memanggil `POST /ai/chat` ke AI Service dengan `X-API-Key`.
5. AI Service mengklasifikasi intent dengan model terlatih (TF-IDF + Logistic Regression):
   - `tanya_produk` → RAG (`knowledge/`).
   - `tanya_penjualan` → LLM dengan data agregat.
   - `pemesanan` → arahan ke menu Kasir > Transaksi Baru (asisten internal, tanpa akun pelanggan).
   - `keluhan` → tiket `KEL-YYYYMMDD-XXXX` untuk pemilik usaha.
   - `lainnya` → ditolak sopan.
6. AI Service mengembalikan `{ jawaban, intent, confidence, sumber, catatan, tiket }`.
7. Laravel meneruskan response (atau fallback) ke React.
8. React menampilkan jawaban + badge sumber, intent, dan nomor tiket keluhan.

---

*Dokumen ini dapat diperbarui seiring perubahan kontrak API. Sumber kebenaran kontrak: `app/schemas.py`.*
