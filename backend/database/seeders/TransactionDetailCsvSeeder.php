<?php

namespace Database\Seeders;

use App\Models\Transaction;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class TransactionDetailCsvSeeder extends Seeder
{
    public function run(): void
    {
        // Seeder dijalankan setiap container start, jadi lewati bila data sudah ada.
        if (DB::table('transaction_items')->exists()) {
            $this->command->info('Item transaksi sudah ada; import CSV detail dilewati.');
            return;
        }

        // Dataset dipecah dua file: Jan–Okt (detail) dan Nov–Des (detail_v2).
        $files = ['tbl_transaksi_detail.csv', 'tbl_transaksi_detail_v2.csv'];

        // Preload transaction map id_transaksi => created_at
        $txDateMap = DB::table('transactions')->pluck('created_at', 'id_transaksi')->all();

        $batch = [];
        $batchSize = 500;
        $totalInserted = 0;

        foreach ($files as $file) {
            $csvPath = database_path('data/' . $file);
            if (!file_exists($csvPath)) {
                $this->command->warn("CSV detail file not found at: {$csvPath}");
                continue;
            }

            $handle = fopen($csvPath, 'r');
            if ($handle === false) {
                $this->command->error("Unable to open CSV file at: {$csvPath}");
                continue;
            }

            // Header: id_transaksi,kategori,nama_produk,quantity_produk,harga_satuan_produk,nama_topping,quantity_topping,harga_satuan_topping,total_harga_item
            $header = fgetcsv($handle);

            while (($row = fgetcsv($handle)) !== false) {
                if (empty($row) || count($row) < 9) {
                    continue;
                }

                $idTransaksi = trim($row[0]);
                $kategori = trim($row[1]);
                $namaProduk = trim($row[2]);
                $quantityProduk = (int) trim($row[3]);
                $hargaSatuanProduk = (float) trim($row[4]);
                $namaTopping = trim($row[5]);
                $quantityTopping = (int) trim($row[6]);
                $hargaSatuanTopping = (float) trim($row[7]);
                $totalHargaItem = (float) trim($row[8]);

                $createdAt = $txDateMap[$idTransaksi] ?? now()->toDateTimeString();

                $batch[] = [
                    'id_transaksi' => $idTransaksi,
                    'kategori' => $kategori,
                    'nama_produk' => $namaProduk,
                    'quantity_produk' => $quantityProduk,
                    'harga_satuan_produk' => $hargaSatuanProduk,
                    'nama_topping' => $namaTopping,
                    'quantity_topping' => $quantityTopping,
                    'harga_satuan_topping' => $hargaSatuanTopping,
                    'total_harga_item' => $totalHargaItem,
                    'product_id' => null,
                    'cost_price' => null,
                    'notes' => $namaTopping !== 'Tidak Ada' ? "Topping: {$namaTopping} ({$quantityTopping}x)" : null,
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                ];

                if (count($batch) >= $batchSize) {
                    DB::table('transaction_items')->insert($batch);
                    $totalInserted += count($batch);
                    $batch = [];
                }
            }

            if (!empty($batch)) {
                DB::table('transaction_items')->insert($batch);
                $totalInserted += count($batch);
                $batch = [];
            }

            fclose($handle);
        }

        $this->command->info("Successfully seeded {$totalInserted} transaction items from CSV.");
    }
}
