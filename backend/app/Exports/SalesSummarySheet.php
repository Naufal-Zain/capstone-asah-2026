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
            ->whereDate('created_at', '>=', $this->startDate)
            ->whereDate('created_at', '<=', $this->endDate);

        $totalOmzet = (clone $transactionsQuery)->sum('total_amount');
        $totalCount = (clone $transactionsQuery)->count();

        $cashOmzet = (clone $transactionsQuery)->where('payment_method', 'cash')->sum('total_amount');
        $cashCount = (clone $transactionsQuery)->where('payment_method', 'cash')->count();

        $qrisOmzet = (clone $transactionsQuery)->where('payment_method', 'qris')->sum('total_amount');
        $qrisCount = (clone $transactionsQuery)->where('payment_method', 'qris')->count();

        // Top 5 Products
        $topProducts = TransactionItem::whereHas('transaction', function ($q) {
            $q->where('payment_status', 'paid')
                ->whereDate('created_at', '>=', $this->startDate)
                ->whereDate('created_at', '<=', $this->endDate);
        })
            ->selectRaw('product_name, SUM(quantity) as total_qty, SUM(subtotal) as total_sales')
            ->groupBy('product_name')
            ->orderByDesc('total_qty')
            ->limit(5)
            ->get();

        $rows = collect([
            ['Total Omzet (Lunas)', 'Rp ' . number_format($totalOmzet, 0, ',', '.')],
            ['Total Transaksi Lunas', $totalCount . ' Transaksi'],
            ['Pembayaran Tunai (Cash)', 'Rp ' . number_format($cashOmzet, 0, ',', '.') . " ({$cashCount} Transaksi)"],
            ['Pembayaran QRIS', 'Rp ' . number_format($qrisOmzet, 0, ',', '.') . " ({$qrisCount} Transaksi)"],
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
            10 => ['font' => ['bold' => true]],
        ];
    }
}
