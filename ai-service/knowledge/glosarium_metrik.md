# Glosarium Istilah dan Metrik

> Untuk menjelaskan istilah yang muncul di dashboard dan laporan kepada Owner.

## MAPE
MAPE adalah Mean Absolute Percentage Error, rata-rata persentase kesalahan prediksi terhadap nilai aktual. Semakin kecil semakin baik. Target proyek ini MAPE di bawah 20%, yang masih dapat diserap dengan buffer stok wajar untuk UMKM.

## MAE
MAE adalah Mean Absolute Error, rata-rata selisih mutlak antara prediksi dan omzet aktual dalam Rupiah. Semakin kecil semakin baik, dan harus lebih rendah daripada baseline.

## R kuadrat
R kuadrat (R2) menunjukkan seberapa baik model menjelaskan variasi omzet. Nilai di atas 0 berarti model lebih baik daripada sekadar menebak rata-rata; nilai negatif berarti lebih buruk.

## Baseline Moving Average 7 hari
Baseline adalah pembanding sederhana: prediksi omzet hari ini sama dengan rata-rata omzet 7 hari sebelumnya. Model hanya layak dipakai jika mengalahkan baseline ini.

## AOV
AOV adalah Average Order Value, yaitu rata-rata nilai belanja per transaksi. Rumusnya total omzet dibagi jumlah transaksi.

## Attach-rate minuman
Attach-rate minuman adalah persentase transaksi yang menyertakan minuman. Semakin tinggi, semakin besar tambahan omzet dari minuman.

## Buffer stok
Buffer stok adalah tambahan bahan baku di atas proyeksi kebutuhan untuk mengantisipasi kesalahan prediksi. Dianjurkan 10-15% di atas proyeksi.

## Cara menghitung estimasi porsi
Estimasi jumlah transaksi didapat dari prediksi omzet dibagi AOV. Estimasi total porsi didapat dari estimasi transaksi dikali rata-rata porsi per transaksi (sekitar 2,89 porsi). Estimasi ini memakai rasio historis yang dianggap tetap.
