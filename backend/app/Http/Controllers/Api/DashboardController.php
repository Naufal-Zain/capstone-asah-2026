<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Carbon\Carbon;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function stats(Request $request)
    {
        $todayStr = Carbon::today('Asia/Jakarta')->format('Y-m-d');
        $targetDate = $request->input('date', $todayStr);
        $dateCarbon = Carbon::parse($targetDate);

        $baseQuery = Transaction::where('payment_status', 'paid')
            ->where('tanggal_order', $targetDate);

        // 1. Omzet hari ini & Jumlah Transaksi Lunas
        $todayOmzet = (clone $baseQuery)->sum('total_bayar_transaksi');
        $todayPaidCount = (clone $baseQuery)->count();

        // 2. Rekap Tunai vs QRIS
        $cashOmzet = (clone $baseQuery)->whereIn('metode_pembayaran', ['Tunai', 'cash'])->sum('total_bayar_transaksi');
        $cashCount = (clone $baseQuery)->whereIn('metode_pembayaran', ['Tunai', 'cash'])->count();

        $qrisOmzet = (clone $baseQuery)->whereIn('metode_pembayaran', ['QRIS', 'qris'])->sum('total_bayar_transaksi');
        $qrisCount = (clone $baseQuery)->whereIn('metode_pembayaran', ['QRIS', 'qris'])->count();

        // 3. Rekap Per Channel Penjualan (Offline, GoFood, WhatsApp)
        $channelStats = (clone $baseQuery)
            ->selectRaw('channel_penjualan, COUNT(*) as count, SUM(total_bayar_transaksi) as omzet')
            ->groupBy('channel_penjualan')
            ->get();

        // 4. Menu Terlaris (Hari target atau fallback ke all-time)
        $topProducts = TransactionItem::whereHas('transaction', function ($q) use ($targetDate) {
            $q->where('payment_status', 'paid')
                ->where('tanggal_order', $targetDate);
        })
            ->selectRaw('nama_produk as product_name, SUM(quantity_produk) as total_qty, SUM(total_harga_item) as total_sales')
            ->groupBy('nama_produk')
            ->orderByDesc('total_qty')
            ->limit(5)
            ->get();

        if ($topProducts->isEmpty()) {
            $topProducts = TransactionItem::whereHas('transaction', function ($q) {
                $q->where('payment_status', 'paid');
            })
                ->selectRaw('nama_produk as product_name, SUM(quantity_produk) as total_qty, SUM(total_harga_item) as total_sales')
                ->groupBy('nama_produk')
                ->orderByDesc('total_qty')
                ->limit(5)
                ->get();
        }

        // 5. Komposisi omzet per kategori menu (Makanan, Minuman, Topping, dll.)
        //    Sama seperti menu terlaris: bila tanggal target belum ada penjualan,
        //    tampilkan agregat semua waktu agar kartu tidak kosong tanpa konteks.
        $categoryStatsAllTime = false;
        $categoryStatsRaw = TransactionItem::whereHas('transaction', function ($q) use ($targetDate) {
            $q->where('payment_status', 'paid')
                ->where('tanggal_order', $targetDate);
        })
            ->selectRaw('kategori, COUNT(*) as jumlah_item, SUM(quantity_produk) as total_qty, SUM(total_harga_item) as omzet')
            ->groupBy('kategori')
            ->orderByRaw('SUM(total_harga_item) DESC')
            ->get();

        if ($categoryStatsRaw->isEmpty()) {
            $categoryStatsAllTime = true;
            $categoryStatsRaw = TransactionItem::whereHas('transaction', function ($q) {
                $q->where('payment_status', 'paid');
            })
                ->selectRaw('kategori, COUNT(*) as jumlah_item, SUM(quantity_produk) as total_qty, SUM(total_harga_item) as omzet')
                ->groupBy('kategori')
                ->orderByRaw('SUM(total_harga_item) DESC')
                ->get();
        }

        $totalCategoryOmzet = (float) $categoryStatsRaw->sum('omzet');
        $categoryStats = $categoryStatsRaw->map(function ($row) use ($totalCategoryOmzet) {
            $omzet = (float) $row->omzet;

            return [
                'kategori' => $row->kategori,
                'jumlah_item' => (int) $row->jumlah_item,
                'total_qty' => (int) $row->total_qty,
                'omzet' => $omzet,
                'persentase' => $totalCategoryOmzet > 0
                    ? round(($omzet / $totalCategoryOmzet) * 100, 1)
                    : 0.0,
            ];
        })->values();

        // 6. Transaksi Terkini
        $recentTransactions = Transaction::with(['user:id,name', 'items'])
            ->orderByDesc('tanggal_order')
            ->orderByDesc('jam_order')
            ->orderByDesc('id_transaksi')
            ->limit(10)
            ->get();

        // 6. Ringkasan All-Time & Tanggal Terakhir
        $allTimeOmzet = Transaction::where('payment_status', 'paid')->sum('total_bayar_transaksi');
        $allTimeCount = Transaction::where('payment_status', 'paid')->count();
        $latestTrxDate = Transaction::where('payment_status', 'paid')->orderByDesc('tanggal_order')->value('tanggal_order');

        return response()->json([
            'date' => $targetDate,
            'is_today' => ($targetDate === $todayStr),
            'date_formatted' => $dateCarbon->translatedFormat('l, d F Y'),
            'today_omzet' => (float) $todayOmzet,
            'today_paid_count' => (int) $todayPaidCount,
            'all_time_omzet' => (float) $allTimeOmzet,
            'all_time_count' => (int) $allTimeCount,
            'latest_transaction_date' => $latestTrxDate ? Carbon::parse($latestTrxDate)->format('Y-m-d') : null,
            'recap_cash' => [
                'omzet' => (float) $cashOmzet,
                'count' => (int) $cashCount,
            ],
            'recap_qris' => [
                'omzet' => (float) $qrisOmzet,
                'count' => (int) $qrisCount,
            ],
            'channel_stats' => $channelStats,
            'category_stats' => $categoryStats,
            'category_stats_all_time' => $categoryStatsAllTime,
            'top_products' => $topProducts,
            'recent_transactions' => $recentTransactions,
        ]);
    }
}
