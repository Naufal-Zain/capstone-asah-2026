# Laporan Uji Kontrak AI Service dengan Data Asli

**Tanggal:** 2 Desember 2026
**Tujuan:** membuktikan payload `RingkasanData` yang dibangun dari database POS
Laravel benar-benar diterima AI Service, lolos validasi silang, dan menghasilkan
ringkasan yang akurat (gate G6 sebelum pindah ke monorepo).

---

## Lingkungan

| Komponen | Nilai |
|---|---|
| Database | MySQL/MariaDB `127.0.0.1:3306`, DB `pos_baso_aci` |
| Laravel | `C:\laragon\www\capstone-asah-2026\backend` |
| AI Service | repo ini, endpoint `/ai/summary` & `/ai/chat` (in-process TestClient) |
| Periode uji | 2026-10-01 s.d. 2026-10-31 |
| LLM | Groq (mode nyata, bukan mock) |

Sebelum uji, DB `pos_baso_aci` **belum ada**. Dibuat lalu diisi memakai
seeder resmi Laravel:

```powershell
mysql -u root -e "CREATE DATABASE pos_baso_aci CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
cd C:\laragon\www\capstone-asah-2026\backend
php artisan migrate --seed --force
```

Hasil seeding: **5.707 transaksi** (`tbl_transaksi_header.csv`) dan
**8.534 item** (`tbl_transaksi_detail.csv`), rentang 2026-04-01 s.d. 2026-10-31.

> Catatan: DB lama `bacitul_db` rusak (`Table ... doesn't exist in engine`)
> sehingga tidak dipakai. `pos_baso_aci` adalah DB yang dirujuk `.env` Laravel.

---

## Payload yang diuji (dari SQL, bukan hardcode)

```json
{
  "data": {
    "periode_mulai": "2026-10-01",
    "periode_selesai": "2026-10-31",
    "total_omzet": 47663000,
    "jumlah_transaksi": 796,
    "rata_rata_per_transaksi": 59878,
    "produk_terlaris": [
      {"nama": "Paket 22K", "jumlah_terjual": 481, "omzet": 11623000},
      {"nama": "Paket 18K", "jumlah_terjual": 484, "omzet": 9781000},
      {"nama": "Paket 20K", "jumlah_terjual": 349, "omzet": 7707000},
      {"nama": "Paket 25K", "jumlah_terjual": 280, "omzet": 7547000},
      {"nama": "Paket 15K", "jumlah_terjual": 352, "omzet": 5893000}
    ],
    "komposisi_kanal": {"GoFood": 150, "Offline": 555, "WhatsApp": 91},
    "komposisi_pembayaran": {"QRIS": 474, "Tunai": 322},
    "prediksi_7_hari": [],
    "model_prediksi": null,
    "estimasi_stok_7_hari": []
  }
}
```

**Konsistensi internal:**

| Cek | Hasil |
|---|---|
| Omzet dari tabel `transactions` | 47.663.000 |
| Omzet dari tabel `transaction_items` | 47.663.000 (sama persis) |
| Rata-rata | 59.878 (sesuai `47663000 / 796`) |
| Omzet top-5 produk | 42.551.000 (89,3% dari total) |

---

## Hasil

| Uji | Status | Sumber |
|---|---|---|
| `POST /ai/summary` (data asli) | **200** | `llm` |
| `POST /ai/chat` — "Produk apa yang paling laris bulan ini?" | **200**, intent `tanya_penjualan` (0.65) | `llm` |
| `POST /ai/chat` — "Berapa harga Paket 22K?" | **200**, intent `tanya_produk` (0.75) | `llm`, `menu.md` |
| `POST /ai/chat` — "Topping apa saja yang tersedia?" | **200**, intent `tanya_produk` (0.55) | `llm`, `menu.md` |
| `POST /ai/chat` — "Siapa presiden Indonesia sekarang?" | **200**, `tidak_dikenali` | `ditolak` |

> **Catatan (13 Des 2026):** baris contoh intent di atas direkam pada 2 Des 2026,
> sebelum dataset intent ditulis ulang menjadi percakapan staf internal. Pertanyaan
> menu/harga gaya pelanggan tidak lagi ada di dataset; contoh terbaru ada di
> `README.md` §Klasifikasi Intent.

Contoh jawaban `/ai/summary`:

> Total omzet periode Oktober 2026 sebesar Rp47.663.000 dari 796 transaksi,
> dengan rata-rata Rp59.878 per transaksi. Produk terlaris adalah Paket 22K
> dengan 481 unit terjual dan menyumbang omzet Rp11.623.000.

Angka yang disebut LLM **sama persis** dengan payload — tidak ada halusinasi
angka.

---

## Temuan & tindak lanjut

| # | Temuan | Dampak | Tindakan |
|---|---|---|---|
| 1 | DB `pos_baso_aci` belum ada; `bacitul_db` korup | Backend Laravel tidak bisa jalan | Sudah dibuat + `migrate --seed`. `bacitul_db` boleh dihapus |
| 2 | `prediksi_7_hari` & `estimasi_stok_7_hari` kosong | Ringkasan menyebut "prediksi belum tersedia" | Sambungkan output model/forecast Laravel ke builder payload |
| 3 | Nama produk di tabel `products` ("Baso Aci Komplit Juara") berbeda dengan `transaction_items.nama_produk` ("Paket 15K".."Paket 27K") | Laporan "produk terlaris" bisa bercampur dua penamaan setelah POS baru dipakai | **Selesai 16 Des 2026** — `DatabaseSeeder` disamakan dengan DB `pos_baso_aci`: 3 kategori, 36 produk (Paket 15K–27K), harga/kode/foto mengikuti baris asli |
| 4 | `AI_SERVICE_KEY` kosong saat uji | Auth mati (mode dev) | Isi key di `.env` AI Service + Laravel |
| 5 | Knowledge base hanya mengenal nama paket, bukan nama produk master baru | Pertanyaan tentang nama produk master dijawab "belum tersedia" | **Selesai 16 Des 2026** — `knowledge/menu.md` dan `faq.md` disamakan dengan master produk: 13 topping (termasuk Turing) dan 17 minuman, harga Tetelan dikoreksi |

> Catatan 16 Des 2026: indeks RAG tidak rebuild otomatis saat isi knowledge berubah.
> Setelah deploy, bangun ulang indeks (`python scripts/build_index.py`) agar menu
> terbaru ikut terindeks.

---

## Cara mengulang

```powershell
# 1. Pastikan Laravel sudah migrate + seed
cd C:\laragon\www\capstone-asah-2026\backend
php artisan migrate --seed --force

# 2. Jalankan AI Service (terminal lain)
cd C:\Users\Asus\Downloads\ai-service
.venv\Scripts\activate
uvicorn app.main:app --port 8000

# 3. Uji kontrak
python -m scripts.check_contract --bulan 2026-10 `
  --url http://127.0.0.1:8000 --api-key <AI_SERVICE_KEY>
```

Tanpa server (in-process):

```powershell
python -m scripts.check_contract --bulan 2026-10 --in-process `
  --pertanyaan "Produk apa yang paling laris bulan ini?"
```
