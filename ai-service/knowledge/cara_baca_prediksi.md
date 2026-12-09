# Cara Membaca Prediksi Penjualan

## Seberapa akurat prediksi omzet
Model terbaik adalah Linear Regression dengan MAPE 12,12%, MAE Rp207.560, dan R kuadrat 0,57. Baseline rata-rata bergerak 7 hari memiliki MAPE 24,13% dan MAE Rp377.729, sehingga model lebih baik daripada baseline. Artinya prediksi harian rata-rata meleset sekitar 12% dari omzet sebenarnya.

## Cara memakai prediksi
Prediksi adalah estimasi, bukan kepastian. Gunakan sebagai dasar belanja bahan baku mingguan dan tambahkan buffer stok 10-15%. Horizon prediksi dibatasi 7 hari karena kesalahan menumpuk pada peramalan beruntun: prediksi hari ke-7 bergantung pada prediksi hari sebelumnya.

## Keterbatasan prediksi
Data historis mencakup 8 bulan (April–Desember 2026), sehingga siklus tahunan seperti Ramadan dan Lebaran belum terwakili penuh. Hari libur, cuaca, dan promo belum dimasukkan sebagai fitur. Model memprediksi omzet, bukan kebutuhan per bahan baku; konversi ke gram atau liter butuh data resep per menu. Estimasi porsi memakai rasio historis tetap sehingga bisa meleset bila komposisi menu berubah.

## Rencana pembaruan model
Rencananya model dilatih ulang setiap minggu. Retraining darurat dilakukan bila MAPE melebihi 20% selama dua minggu berturut-turut, misalnya karena menu baru atau perubahan harga.
