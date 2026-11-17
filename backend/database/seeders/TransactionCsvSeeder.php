<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class TransactionCsvSeeder extends Seeder
{
    public function run(): void
    {
        $csvPath = database_path('data/tbl_transaksi_header.csv');
        if (!file_exists($csvPath)) {
            $this->command->warn("CSV file not found at: {$csvPath}");
            return;
        }

        $handle = fopen($csvPath, 'r');
        if ($handle === false) {
            $this->command->error("Unable to open CSV file at: {$csvPath}");
            return;
        }

        $header = fgetcsv($handle);
        // Expecting: id_transaksi,tanggal_order,jam_order,metode_pembayaran,channel_penjualan,total_bayar_transaksi

        $batch = [];
        $batchSize = 500;
        $totalInserted = 0;

        while (($row = fgetcsv($handle)) !== false) {
            if (empty($row) || count($row) < 6) {
                continue;
            }

            $idTransaksi = trim($row[0]);
            $tanggalOrder = trim($row[1]);
            $jamOrder = trim($row[2]);
            $metodePembayaran = trim($row[3]);
            $channelPenjualan = trim($row[4]);
            $totalBayar = (float) trim($row[5]);

            $createdAt = $tanggalOrder . ' ' . $jamOrder;
            $isTunai = strtolower($metodePembayaran) === 'tunai';

            $batch[] = [
                'id_transaksi' => $idTransaksi,
                'tanggal_order' => $tanggalOrder,
                'jam_order' => $jamOrder,
                'metode_pembayaran' => $metodePembayaran,
                'channel_penjualan' => $channelPenjualan,
                'total_bayar_transaksi' => $totalBayar,
                'user_id' => 2, // Default Kasir
                'subtotal' => $totalBayar,
                'cash_amount' => $isTunai ? $totalBayar : 0,
                'change_amount' => 0,
                'payment_status' => 'paid',
                'qris_confirmed_at' => $isTunai ? null : $createdAt,
                'qris_confirmed_by' => $isTunai ? null : 2,
                'cancel_reason' => null,
                'cancelled_at' => null,
                'cancelled_by' => null,
                'notes' => 'Import CSV - ' . $channelPenjualan,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ];

            if (count($batch) >= $batchSize) {
                DB::table('transactions')->insert($batch);
                $totalInserted += count($batch);
                $batch = [];
            }
        }

        if (!empty($batch)) {
            DB::table('transactions')->insert($batch);
            $totalInserted += count($batch);
        }

        fclose($handle);

        $this->command->info("Successfully seeded {$totalInserted} transactions from CSV.");
    }
}
