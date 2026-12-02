# Cara Membaca Prediksi Penjualan

> HASIL PERCOBAAN (belum final). Perbarui angka metrik setelah model final ditetapkan.

## Seberapa akurat prediksi omzet
Pada percobaan, model terbaik adalah Linear Regression dengan MAPE 13,16%, MAE Rp190.486, dan R kuadrat 0,52. Baseline rata-rata bergerak 7 hari memiliki MAPE 20,67% dan MAE Rp300.622, sehingga model lebih baik daripada baseline. Artinya prediksi harian rata-rata meleset sekitar 13% dari omzet sebenarnya.

## Cara memakai prediksi
Prediksi adalah estimasi, bukan kepastian. Gunakan sebagai dasar belanja bahan baku mingguan dan tambahkan buffer stok 10-15%. Horizon prediksi dibatasi 7 hari karena kesalahan menumpuk pada peramalan beruntun: prediksi hari ke-7 bergantung pada prediksi hari sebelumnya.

## Keterbatasan prediksi
Data masih sintetis dan baru mencakup 7 bulan, sehingga siklus tahunan seperti Ramadan dan Lebaran belum terwakili. Hari libur, cuaca, dan promo belum dimasukkan sebagai fitur. Model memprediksi omzet, bukan kebutuhan per bahan baku; konversi ke gram atau liter butuh data resep per menu. Estimasi porsi memakai rasio historis tetap sehingga bisa meleset bila komposisi menu berubah.

## Rencana pembaruan model
Rencananya model dilatih ulang setiap minggu. Retraining darurat dilakukan bila MAPE melebihi 20% selama dua minggu berturut-turut, misalnya karena menu baru atau perubahan harga.
