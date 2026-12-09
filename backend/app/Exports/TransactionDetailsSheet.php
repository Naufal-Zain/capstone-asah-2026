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
            ['DETAIL SEMUA TRANSAKSI PENJUALAN'],
            ['Periode: ' . Carbon::parse($this->startDate)->translatedFormat('d F Y') . ' s/d ' . Carbon::parse($this->endDate)->translatedFormat('d F Y')],
            [''],
            [
                'No',
                'ID Transaksi',
                'Tanggal Order',
                'Jam Order',
                'Channel Penjualan',
                'Kasir',
                'Metode Pembayaran',
                'Status',
                'Detail Menu',
                'Subtotal',
                'Total Bayar',
                'Uang Diterima',
                'Kembalian',
                'Catatan',
            ],
        ];
    }

    public function collection(): Enumerable
    {
        $transactions = Transaction::with(['user', 'items'])
            ->where('tanggal_order', '>=', $this->startDate)
            ->where('tanggal_order', '<=', $this->endDate)
            ->orderByDesc('tanggal_order')
            ->orderByDesc('jam_order')
            ->orderByDesc('id_transaksi')
            ->get();

        $rows = collect();

        foreach ($transactions as $index => $t) {
            $itemList = $t->items->map(function ($item) {
                $topping = ($item->nama_topping && $item->nama_topping !== 'Tidak Ada')
                    ? " + {$item->nama_topping}"
                    : '';
                $name = $item->nama_produk ?? $item->product_name;
                $qty = $item->quantity_produk ?? $item->quantity;
                $price = $item->harga_satuan_produk ?? $item->price;
                return "{$name}{$topping} ({$qty}x @Rp" . number_format($price, 0, ',', '.') . ")";
            })->implode('; ');

            if (empty($itemList)) {
                $itemList = '-';
            }

            $statusLabel = match ($t->payment_status) {
                'paid' => 'Lunas',
                'cancelled' => 'Dibatalkan',
                'unpaid' => 'Belum Lunas',
                default => $t->payment_status,
            };

            $rows->push([
                $index + 1,
                $t->id_transaksi,
                $t->tanggal_order ? Carbon::parse($t->tanggal_order)->format('Y-m-d') : '-',
                $t->jam_order ?? '-',
                $t->channel_penjualan ?? 'Offline',
                $t->user?->name ?? 'Kasir',
                $t->metode_pembayaran,
                $statusLabel,
                $itemList,
                $t->subtotal,
                $t->total_bayar_transaksi,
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
