# Manajemen Menu untuk Owner/Admin

> Panduan halaman **Manajemen Menu** di aplikasi. Data menu dipakai halaman Kasir
> saat kasir mencatat transaksi.

## Menambah menu
Buka halaman **Manajemen Menu**, tekan tombol **Tambah**, lalu isi:
- **Nama menu** (wajib), misalnya "Paket 22K".
- **Kategori** (wajib), misalnya Makanan, Minuman, atau Topping.
- **Kode menu** (wajib), misalnya `BAC-05`.
- **Harga jual (Rp)** dan **Harga modal (Rp)**.
- **Deskripsi** (opsional), misalnya isi paket atau catatan topping.
- **Foto menu** (opsional, maksimal 2 MB).

Tekan **Simpan**; menu langsung muncul di daftar dan bisa dipilih kasir bila
statusnya **Tersedia**.

## Mengubah dan menghapus menu
- Tekan tombol **Edit** pada kartu menu untuk mengubah nama, kategori, kode,
  harga, deskripsi, atau foto. Perubahan harga langsung dipakai halaman Kasir.
- Tekan tombol **Hapus** untuk menghapus menu. Riwayat transaksi lama tetap
  tersimpan, tetapi menu tidak bisa dipilih lagi.

## Status ketersediaan
- Tombol **Ubah status ketersediaan** mengubah menu antara **Tersedia** dan
  **Stok habis**.
- Menu **Stok habis** tetap tampil di halaman Kasir dengan label "Habis" dan
  tidak bisa ditambahkan ke keranjang. Aplikasi tidak menghitung jumlah stok
  otomatis; status ini diubah manual oleh staf.

## Kategori menu
- Tombol **Kategori** dipakai untuk menambah, mengubah, dan menghapus kategori.
- Kategori yang masih memiliki menu **tidak bisa dihapus**. Pindahkan atau hapus
  menunya terlebih dahulu.

## Mencari dan memfilter menu
- Kolom pencarian mencari menu berdasarkan **nama atau kode menu**.
- Tombol filter kategori menampilkan menu pada kategori tertentu saja.
- Halaman Kasir memakai pencarian dan filter yang sama.

## Data yang perlu dilengkapi
- **Kode menu** harus unik agar mudah dicari saat transaksi.
- **Harga jual** dipakai di halaman Kasir dan laporan; **harga modal** dipakai
  untuk menghitung margin.
- **Deskripsi** membantu kasir memastikan isi paket atau topping yang dipilih.
- Menu baru tidak muncul di Kasir bila belum tersimpan, statusnya **Stok habis**,
  atau kategorinya tidak sesuai filter yang dipilih.
