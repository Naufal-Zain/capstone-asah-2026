<?php

namespace App\Exports;

use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Support\Enumerable;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class TransactionDetailsSheet implements FromCollection, WithHeadings, WithTitle, ShouldAutoSize, WithStyles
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
        return 'Detail Transaksi';
    }

    public function headings(): array
    {
        return [
            ['DETAIL TRANSAKSI PENJUALAN'],
            ['Periode: ' . Carbon::parse($this->startDate)->translatedFormat('d F Y') . ' s/d ' . Carbon::parse($this->endDate)->translatedFormat('d F Y')],
            [''],
            [
                'No.',
                'No. Invoice',
                'Waktu Transaksi',
                'Kasir',
                'Metode Pembayaran',
                'Status',
                'Item Pesanan (Menu x Qty @ Harga)',
                'Subtotal (Rp)',
                'Total (Rp)',
                'Uang Diterima (Rp)',
                'Kembalian (Rp)',
                'Catatan',
            ],
        ];
    }

    public function collection(): Enumerable
    {
        $transactions = Transaction::with(['user', 'items'])
            ->whereDate('created_at', '>=', $this->startDate)
            ->whereDate('created_at', '<=', $this->endDate)
            ->orderBy('created_at', 'asc')
            ->get();

        $rows = collect();

        foreach ($transactions as $index => $t) {
            $itemList = $t->items->map(function ($item) {
                return "{$item->product_name} ({$item->quantity}x @Rp" . number_format($item->price, 0, ',', '.') . ")";
            })->implode('; ');

            $statusLabel = match ($t->payment_status) {
                'paid' => 'Lunas',
                'cancelled' => 'Dibatalkan',
                'unpaid' => 'Belum Lunas',
                default => $t->payment_status,
            };

            $methodLabel = match ($t->payment_method) {
                'cash' => 'Tunai',
                'qris' => 'QRIS',
                default => $t->payment_method,
            };

            $rows->push([
                $index + 1,
                $t->invoice_number,
                Carbon::parse($t->created_at)->timezone('Asia/Jakarta')->format('d/m/Y H:i:s'),
                $t->user?->name ?? 'Kasir',
                $methodLabel,
                $statusLabel,
                $itemList,
                $t->subtotal,
                $t->total_amount,
                $t->cash_amount,
                $t->change_amount,
                $t->notes ?? ($t->cancel_reason ? 'Batal: ' . $t->cancel_reason : '-'),
            ]);
        }

        return $rows;
    }

    public function styles(Worksheet $sheet): ?array
    {
        return [
            1 => ['font' => ['bold' => true, 'size' => 14]],
            2 => ['font' => ['italic' => true]],
            4 => ['font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']], 'fill' => ['fillType' => 'solid', 'startColor' => ['rgb' => 'D97706']]],
        ];
    }
}
