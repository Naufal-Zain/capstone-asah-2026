<?php

namespace App\Services;

use App\Models\Transaction;
use App\Models\TransactionItem;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class AiSummaryBuilder
{
    /**
     * Bangun payload RingkasanData sesuai kontrak ai-service/app/schemas.py.
     */
    public function build(Carbon $start, Carbon $end): array
    {
        $startDate = $start->toDateString();
        $endDate = $end->toDateString();

        $baseQuery = Transaction::where('payment_status', 'paid')
            ->where('tanggal_order', '>=', $startDate)
            ->where('tanggal_order', '<=', $endDate);

        $totalOmzet = (int) round((float) (clone $baseQuery)->sum('total_bayar_transaksi'));
        $jumlahTransaksi = (int) (clone $baseQuery)->count();

        return [
            'periode_mulai' => $startDate,
            'periode_selesai' => $endDate,
            'total_omzet' => $totalOmzet,
            'jumlah_transaksi' => $jumlahTransaksi,
            'rata_rata_per_transaksi' => $jumlahTransaksi > 0
                ? (int) round($totalOmzet / $jumlahTransaksi)
                : 0,
            'produk_terlaris' => $this->produkTerlaris($startDate, $endDate, $totalOmzet),
            'komposisi_kanal' => (object) $this->komposisiKanal($startDate, $endDate),
            'komposisi_pembayaran' => (object) $this->komposisiPembayaran($startDate, $endDate),
            'prediksi_7_hari' => [],
            'model_prediksi' => null,
            'estimasi_stok_7_hari' => [],
        ];
    }

    /**
     * Riwayat omzet harian berurutan untuk lag model prediksi.
     *
     * @return array<int, array{tanggal: string, omzet: int}>
     */
    public function dailyHistory(int $days = 14, ?Carbon $end = null): array
    {
        $end = ($end ?? $this->latestPaidDate() ?? Carbon::today('Asia/Jakarta'))
            ->copy()
            ->startOfDay();
        $start = $end->copy()->subDays($days - 1);

        $rows = Transaction::where('payment_status', 'paid')
            ->where('tanggal_order', '>=', $start->toDateString())
            ->where('tanggal_order', '<=', $end->toDateString())
            ->selectRaw('tanggal_order, SUM(total_bayar_transaksi) as omzet')
            ->groupBy('tanggal_order')
            ->pluck('omzet', 'tanggal_order');

        $history = [];

        for ($date = $start->copy(); $date->lte($end); $date->addDay()) {
            $key = $date->toDateString();
            $history[] = [
                'tanggal' => $key,
                'omzet' => (int) round((float) ($rows[$key] ?? 0)),
            ];
        }

        return $history;
    }

    public function latestPaidDate(): ?Carbon
    {
        $latest = Transaction::where('payment_status', 'paid')->max('tanggal_order');

        return $latest ? Carbon::parse($latest, 'Asia/Jakarta') : null;
    }

    private function produkTerlaris(string $startDate, string $endDate, int $totalOmzet): array
    {
        if ($totalOmzet <= 0) {
            return [];
        }

        $rows = TransactionItem::whereHas('transaction', function ($query) use ($startDate, $endDate) {
            $query->where('payment_status', 'paid')
                ->where('tanggal_order', '>=', $startDate)
                ->where('tanggal_order', '<=', $endDate);
        })
            ->selectRaw('nama_produk, SUM(quantity_produk) as total_qty, SUM(total_harga_item) as total_sales')
            ->groupBy('nama_produk')
            ->orderByDesc('total_qty')
            ->limit(5)
            ->get();

        $products = [];
        $accumulatedOmzet = 0;

        foreach ($rows as $row) {
            $omzet = (int) round((float) $row->total_sales);
            $remaining = $totalOmzet - $accumulatedOmzet;

            if ($remaining <= 0) {
                break;
            }

            $omzet = min($omzet, $remaining);

            $products[] = [
                'nama' => (string) $row->nama_produk,
                'jumlah_terjual' => (int) $row->total_qty,
                'omzet' => $omzet,
            ];

            $accumulatedOmzet += $omzet;
        }

        return $products;
    }

    private function komposisiKanal(string $startDate, string $endDate): array
    {
        return $this->komposisiTransaksi($startDate, $endDate, 'channel_penjualan', 'Offline');
    }

    private function komposisiPembayaran(string $startDate, string $endDate): array
    {
        $rows = Transaction::where('payment_status', 'paid')
            ->where('tanggal_order', '>=', $startDate)
            ->where('tanggal_order', '<=', $endDate)
            ->selectRaw('metode_pembayaran, COUNT(*) as jumlah')
            ->groupBy('metode_pembayaran')
            ->get();

        return $this->normalizePaymentCounts($rows);
    }

    private function komposisiTransaksi(string $startDate, string $endDate, string $column, string $fallback): array
    {
        $rows = Transaction::where('payment_status', 'paid')
            ->where('tanggal_order', '>=', $startDate)
            ->where('tanggal_order', '<=', $endDate)
            ->selectRaw("{$column}, COUNT(*) as jumlah")
            ->groupBy($column)
            ->get();

        $result = [];

        foreach ($rows as $row) {
            $key = trim((string) ($row->{$column} ?? '')) ?: $fallback;
            $result[$key] = ($result[$key] ?? 0) + (int) $row->jumlah;
        }

        return $result;
    }

    private function normalizePaymentCounts(Collection $rows): array
    {
        $result = [];

        foreach ($rows as $row) {
            $method = strtolower(trim((string) ($row->metode_pembayaran ?? '')));

            $label = match ($method) {
                'tunai', 'cash' => 'Tunai',
                'qris' => 'QRIS',
                default => $method !== '' ? ucfirst($method) : 'Lainnya',
            };

            $result[$label] = ($result[$label] ?? 0) + (int) $row->jumlah;
        }

        return $result;
    }
}
