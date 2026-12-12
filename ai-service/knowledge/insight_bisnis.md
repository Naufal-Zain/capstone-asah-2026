# Insight dan Rekomendasi Bisnis

> Sumber: `Retrain_Analisis_Data_Bacitul_CRISP_DM.ipynb`, periode 1 April–5 Desember 2026 (6.647 transaksi, omzet Rp402,99 juta).
> Data sintetis dan bersifat historis; angka terkini selalu diambil dari dashboard/POS. Validasi ulang dengan data riil.

## Menu dan topping terlaris
Paket 22K terjual 4.158 porsi dengan pendapatan Rp100,21 juta, disusul Paket 18K sebanyak 4.092 porsi (Rp81,92 juta) dan Paket 20K 3.261 porsi (Rp71,67 juta). Pelanggan menyukai rentang harga Rp18.000 sampai Rp22.000. Topping All Topping dipilih 2.067 kali, diikuti Ceker (1.131) dan Tulang (1.009). Lapisan kedua cukup rata: Sayap (797), Kikil (708), Tetelan (664), dan Tahu Bakso (613). Sebaliknya, Jamur Enoki (255) dan Indomie (118) paling jarang dipilih. Minuman terlaris adalah Es Teh Manis dengan 294 unit (Rp1,47 juta).

## Minuman masih sedikit dibeli
Hanya 13,99% transaksi (930 dari 6.647) yang menyertakan minuman. Minuman menyumbang 7,88% unit terjual, tetapi hanya 1,62% omzet (Rp6,54 juta dari 1.518 unit), dengan harga rata-rata Rp4.309 per unit dan 1,63 unit per pembeli. Ini peluang attach-rate termurah yang belum digarap.

## Kanal penjualan
Offline atau dine-in mendominasi 69,81% omzet (Rp281,32 juta dari 4.617 transaksi), diikuti GoFood 18,74% (Rp75,50 juta dari 1.245 transaksi) dan WhatsApp 11,45% (Rp46,16 juta dari 785 transaksi). Hanya tiga kanal yang tercatat; GrabFood dan ShopeeFood tidak ada dalam data.

## Metode pembayaran
QRIS dipakai pada 57,41% transaksi (3.816 penggunaan, nominal Rp232,87 juta) dan Tunai 42,59% (2.831 transaksi, Rp170,12 juta). Pembayaran nontunai sudah mayoritas, tetapi jalur tunai tetap signifikan.

## Jam puncak (jam paling ramai atau sibuk)
Ada dua puncak: siang pukul 13.00 (761 transaksi; jam 12.00 hampir sama dengan 755 transaksi) dan malam pukul 18.00 (916 transaksi). Jendela malam 17.00–19.00 menyerap 2.517 transaksi, sekitar 25% lebih padat daripada jendela siang 11.00–13.00 (2.016 transaksi). Beban malam juga lebih panjang: jam 19.00 masih 788 transaksi dan jam 20.00 sebanyak 527, lebih ramai daripada jam 11.00 (500). Dua jendela ini menyerap sekitar 68% seluruh transaksi, dan lima jam tersibuk (12, 13, 17, 18, 19) sekitar 61%.

## Nilai transaksi rata-rata
Average Order Value (AOV) usaha ini adalah Rp60.626,75 per transaksi. AOV antar kanal sangat konsisten: Offline Rp60.931,99, GoFood Rp60.644,98, dan WhatsApp Rp58.802,55; selisih kanal tertinggi dan terendah hanya sekitar 3,6%.

## Saran operasional jam sibuk
Selesaikan persiapan bahan baku sebelum pukul 11.00 dan 17.00. Alokasikan staf dapur malam lebih banyak daripada siang karena jendela malam lebih panjang dan lebih padat. Siapkan uang kembalian tunai di kedua jendela karena 42,6% transaksi masih tunai. Pastikan koneksi internet dan perangkat QRIS prima.

## Saran meningkatkan penjualan minuman
Terapkan penawaran minuman otomatis di kasir, misalnya menawarkan es teh Rp5.000 saat checkout. Target realistis menaikkan attach-rate dari 13,99% menjadi 50% transaksi, yang menambah sekitar Rp1.550 sampai Rp2.530 per transaksi (2,6%–4,2% dari AOV), tergantung jumlah unit yang dibeli. Minuman saja belum cukup untuk mencapai target AOV Rp75.000; kombinasikan dengan bundling paket dan topping yang nilai tambahnya lebih besar.

## Saran produk dan bundling
Buat bundling baru: Paket 18K atau 22K dengan topping Ceker atau Tulang sebagai alternatif harga menarik. Promosikan topping lapisan kedua seperti Sayap (797 unit), dan evaluasi topping bervolume rendah (Jamur Enoki 255 unit, Indomie 118 unit) apakah layak dipromosikan atau dikurangi demi efisiensi dapur. Validasi kombinasi topping lewat analisis co-occurrence sebelum menetapkan paket.

## Saran kanal penjualan
Hampir 70% omzet bergantung pada dine-in, sehingga gangguan di gerai berdampak besar. Dorong kanal online dengan promo jam makan di GoFood. Bangun program loyalitas WhatsApp, misalnya beli 10 kali gratis es teh, karena kanal ini bebas komisi pihak ketiga.

## Saran perencanaan stok
Gunakan proyeksi 7 hari sebagai dasar belanja bahan baku mingguan setiap Minggu sore. Tambahkan buffer stok 10-15% di atas proyeksi. Prioritaskan stok untuk Paket 22K, 18K, dan 20K (sekitar 65% porsi makanan) serta topping All Topping, Ceker, dan Tulang. Kurangi buffer pada hari Senin sampai Rabu untuk menekan bahan basah terbuang.
