<?php

namespace App\Exports;

use App\Models\Transaction;
use App\Models\TransactionItem;
use Carbon\Carbon;
use Illuminate\Support\Enumerable;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class SalesSummarySheet implements FromCollection, WithHeadings, WithTitle, ShouldAutoSize, WithStyles
{
    protected string $startDate;
    protected string $endDate;

    public function __construct(string $startDate, string $endDate)
    {
        $this->startDate = $startDate;
        $this->endDate = $endDate;
    }

    public function title(): string
    {
        return 'Rekap Penjualan';
    }

    public function headings(): array
    {
        return [
            ['REKAP LAPORAN PENJUALAN BASO ACI & MINUMAN ES'],
            ['Periode: ' . Carbon::parse($this->startDate)->translatedFormat('d F Y') . ' s/d ' . Carbon::parse($this->endDate)->translatedFormat('d F Y')],
            [''],
            ['Indikator', 'Nilai'],
        ];
    }

    public function collection(): Enumerable
    {
        $transactionsQuery = Transaction::where('payment_status', 'paid')
            ->where('tanggal_order', '>=', $this->startDate)
            ->where('tanggal_order', '<=', $this->endDate);

        $totalOmzet = (clone $transactionsQuery)->sum('total_bayar_transaksi');
        $totalCount = (clone $transactionsQuery)->count();

        $cashOmzet = (clone $transactionsQuery)->whereIn('metode_pembayaran', ['Tunai', 'cash'])->sum('total_bayar_transaksi');
        $cashCount = (clone $transactionsQuery)->whereIn('metode_pembayaran', ['Tunai', 'cash'])->count();

        $qrisOmzet = (clone $transactionsQuery)->whereIn('metode_pembayaran', ['QRIS', 'qris'])->sum('total_bayar_transaksi');
        $qrisCount = (clone $transactionsQuery)->whereIn('metode_pembayaran', ['QRIS', 'qris'])->count();

        // Channels
        $offlineOmzet = (clone $transactionsQuery)->where('channel_penjualan', 'Offline')->sum('total_bayar_transaksi');
        $offlineCount = (clone $transactionsQuery)->where('channel_penjualan', 'Offline')->count();

        $gofoodOmzet = (clone $transactionsQuery)->where('channel_penjualan', 'GoFood')->sum('total_bayar_transaksi');
        $gofoodCount = (clone $transactionsQuery)->where('channel_penjualan', 'GoFood')->count();

        $waOmzet = (clone $transactionsQuery)->where('channel_penjualan', 'WhatsApp')->sum('total_bayar_transaksi');
        $waCount = (clone $transactionsQuery)->where('channel_penjualan', 'WhatsApp')->count();

        // Top 5 Products
        $topProducts = TransactionItem::whereHas('transaction', function ($q) {
            $q->where('payment_status', 'paid')
                ->where('tanggal_order', '>=', $this->startDate)
                ->where('tanggal_order', '<=', $this->endDate);
        })
            ->selectRaw('nama_produk as product_name, SUM(quantity_produk) as total_qty, SUM(total_harga_item) as total_sales')
            ->groupBy('nama_produk')
            ->orderByDesc('total_qty')
            ->limit(5)
            ->get();

        $rows = collect([
            ['Total Omzet (Lunas)', 'Rp ' . number_format($totalOmzet, 0, ',', '.')],
            ['Total Transaksi Lunas', $totalCount . ' Transaksi'],
            ['Pembayaran Tunai (Cash)', 'Rp ' . number_format($cashOmzet, 0, ',', '.') . " ({$cashCount} Transaksi)"],
            ['Pembayaran QRIS', 'Rp ' . number_format($qrisOmzet, 0, ',', '.') . " ({$qrisCount} Transaksi)"],
            ['Channel Offline', 'Rp ' . number_format($offlineOmzet, 0, ',', '.') . " ({$offlineCount} Transaksi)"],
            ['Channel GoFood', 'Rp ' . number_format($gofoodOmzet, 0, ',', '.') . " ({$gofoodCount} Transaksi)"],
            ['Channel WhatsApp', 'Rp ' . number_format($waOmzet, 0, ',', '.') . " ({$waCount} Transaksi)"],
            [''],
            ['TOP 5 MENU TERLARIS', ''],
            ['Nama Menu', 'Jumlah Terjual & Total'],
        ]);

        foreach ($topProducts as $idx => $prod) {
            $rows->push([
                ($idx + 1) . '. ' . $prod->product_name,
                $prod->total_qty . ' porsi (Rp ' . number_format($prod->total_sales, 0, ',', '.') . ')',
            ]);
        }

        return $rows;
    }

    public function styles(Worksheet $sheet): ?array
    {
        return [
            1 => ['font' => ['bold' => true, 'size' => 14]],
            2 => ['font' => ['italic' => true]],
            4 => ['font' => ['bold' => true]],
        ];
    }
}
