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
        $today = Carbon::today('Asia/Jakarta');

        $baseQuery = Transaction::where('payment_status', 'paid')
            ->whereDate('created_at', $today);

        // 1. Omzet hari ini & Jumlah Transaksi Lunas
        $todayOmzet = (clone $baseQuery)->sum('total_amount');
        $todayPaidCount = (clone $baseQuery)->count();

        // 2. Rekap Tunai vs QRIS
        $cashOmzet = (clone $baseQuery)->where('payment_method', 'cash')->sum('total_amount');
        $cashCount = (clone $baseQuery)->where('payment_method', 'cash')->count();

        $qrisOmzet = (clone $baseQuery)->where('payment_method', 'qris')->sum('total_amount');
        $qrisCount = (clone $baseQuery)->where('payment_method', 'qris')->count();

        // 3. Menu Terlaris (Hari ini atau 7 hari jika hari ini masih sedikit)
        $topProductsToday = TransactionItem::whereHas('transaction', function ($q) use ($today) {
            $q->where('payment_status', 'paid')
                ->whereDate('created_at', $today);
        })
            ->selectRaw('product_name, SUM(quantity) as total_qty, SUM(subtotal) as total_sales')
            ->groupBy('product_name')
            ->orderByDesc('total_qty')
            ->limit(5)
            ->get();

        // If today is empty, fallback to overall top items so dashboard looks informative
        if ($topProductsToday->isEmpty()) {
            $topProductsToday = TransactionItem::whereHas('transaction', function ($q) {
                $q->where('payment_status', 'paid');
            })
                ->selectRaw('product_name, SUM(quantity) as total_qty, SUM(subtotal) as total_sales')
                ->groupBy('product_name')
                ->orderByDesc('total_qty')
                ->limit(5)
                ->get();
        }

        // 4. Transaksi Terakhir Hari Ini
        $recentTransactions = Transaction::with(['user:id,name', 'items'])
            ->latest('created_at')
            ->limit(5)
            ->get();

        return response()->json([
            'date' => $today->format('Y-m-d'),
            'date_formatted' => $today->translatedFormat('l, d F Y'),
            'today_omzet' => (float) $todayOmzet,
            'today_paid_count' => (int) $todayPaidCount,
            'recap_cash' => [
                'omzet' => (float) $cashOmzet,
                'count' => (int) $cashCount,
            ],
            'recap_qris' => [
                'omzet' => (float) $qrisOmzet,
                'count' => (int) $qrisCount,
            ],
            'top_products' => $topProductsToday,
            'recent_transactions' => $recentTransactions,
        ]);
    }
}
