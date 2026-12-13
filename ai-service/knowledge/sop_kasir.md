# SOP Kasir

> Panduan operasional halaman **Kasir** dan **Riwayat Transaksi** di aplikasi.

## Login dan akses
1. Buka aplikasi dan masuk dengan akun kasir.
2. Halaman awal kasir adalah **Kasir**. Halaman **Laporan** dan **Pengaturan**
   hanya dapat dibuka akun Owner.
3. Bila login gagal terus, laporkan lewat asisten AI sebagai keluhan aplikasi.

## Mencari dan memilih menu
1. Pada halaman Kasir, gunakan kolom pencarian untuk mencari menu berdasarkan
   **nama atau kode menu**.
2. Gunakan filter kategori untuk menampilkan Makanan, Minuman, atau Topping.
3. Menu berstatus **Stok habis** tampil dengan label "Habis" dan tidak bisa
   ditambahkan ke keranjang.

## Menyusun pesanan
1. Tekan tombol **+** pada kartu menu untuk menambahkan ke keranjang.
2. Buka **Keranjang pesanan** untuk menambah atau mengurangi jumlah item.
3. Isi **catatan item** bila perlu, misalnya "level 3 pedas".
4. Isi **catatan pesanan** untuk keterangan umum, misalnya "meja 4" atau
   "kuah dipisah".
5. Untuk membuang satu item, tekan tombol hapus pada item. Untuk membatalkan
   seluruh pesanan, tekan **Kosongkan keranjang** lalu konfirmasi.

## Kanal penjualan
1. Pilih kanal penjualan: **Offline**, **GoFood**, atau **WhatsApp**.
2. Pesanan GoFood dan WhatsApp dicatat manual oleh kasir; tidak ada integrasi
   otomatis ke aplikasi.

## Pembayaran tunai
1. Pilih metode **Uang tunai**, lalu masukkan uang yang diterima.
2. Aplikasi menghitung kembalian otomatis berdasarkan total transaksi.
3. Pastikan nominal yang dimasukkan sudah benar sebelum menyimpan transaksi.

## Pembayaran QRIS
1. Pilih metode **QRIS statis**.
2. Arahkan pembeli memindai QRIS fisik toko, pastikan dana benar-benar masuk,
   lalu konfirmasi. Aplikasi tidak memverifikasi pembayaran QRIS otomatis.
3. Bila QRIS timeout padahal dana sudah terpotong, jangan input ulang; laporkan
   sebagai keluhan agar owner memeriksa mutasi.

## Menyimpan transaksi
1. Periksa kembali item, jumlah, catatan, kanal, dan metode pembayaran.
2. Tekan tombol konfirmasi pembayaran untuk menyimpan transaksi.
3. Pastikan transaksi muncul di **Riwayat Transaksi** sebelum menutup jendela struk.

## Mencetak struk
1. Setelah transaksi tersimpan, jendela struk muncul. Tekan **Cetak struk** untuk
   mencetak atau **Share** untuk membagikan struk.
2. Untuk mencetak struk transaksi lama, buka **Riwayat Transaksi**, cari transaksi,
   buka detailnya, lalu tekan tombol cetak struk.
3. Bila printer macet, jangan input ulang transaksi; perbaiki printer lalu cetak
   ulang dari riwayat.

## Membatalkan transaksi
1. Buka **Riwayat Transaksi**, cari transaksi berdasarkan nomor atau tanggal.
2. Buka detail transaksi, tekan **Batalkan transaksi**, lalu isi alasan.
3. Transaksi batal tetap tercatat di riwayat dengan status dibatalkan dan tidak
   dihitung sebagai penjualan pada laporan.

## Menangani kendala
- Bila transaksi sudah tersimpan tetapi struk gagal tercetak, jangan input ulang
  transaksi; cetak ulang dari Riwayat Transaksi.
- Bila terjadi salah input nominal, metode pembayaran, atau kanal, batalkan
  transaksi lalu input ulang, atau laporkan ke Owner.
- Laporkan kendala aplikasi lewat asisten AI; keluhan dicatat sebagai tiket
  `KEL-YYYYMMDD-XXXX` dan diteruskan ke Owner.
