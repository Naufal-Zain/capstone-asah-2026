<?php

namespace App\Http\Controllers\Api;

use App\Exports\SalesReportExport;
use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Maatwebsite\Excel\Facades\Excel;

class ReportController extends Controller
{
    private function resolveDateRange(Request $request): array
    {
        $period = $request->input('period', 'all');
        $now = Carbon::now('Asia/Jakarta');

        switch ($period) {
            case 'today':
                $startDate = $now->format('Y-m-d');
                $endDate = $now->format('Y-m-d');
                break;
            case 'this_week':
                $startDate = $now->copy()->startOfWeek()->format('Y-m-d');
                $endDate = $now->copy()->endOfWeek()->format('Y-m-d');
                break;
            case 'this_month':
                $startDate = $now->copy()->startOfMonth()->format('Y-m-d');
                $endDate = $now->copy()->endOfMonth()->format('Y-m-d');
                break;
            case 'custom':
                $startDate = $request->input('start_date', $now->format('Y-m-d'));
                $endDate = $request->input('end_date', $now->format('Y-m-d'));
                break;
            case 'all':
            default:
                $minDate = Transaction::min('tanggal_order');
                $maxDate = Transaction::max('tanggal_order');
                $startDate = $minDate ? Carbon::parse($minDate)->format('Y-m-d') : '2026-01-01';
                $endDate = $maxDate ? Carbon::parse($maxDate)->format('Y-m-d') : $now->format('Y-m-d');
                break;
        }

        return [$startDate, $endDate];
    }

    public function sales(Request $request)
    {
        [$startDate, $endDate] = $this->resolveDateRange($request);

        $query = Transaction::where('payment_status', 'paid')
            ->where('tanggal_order', '>=', $startDate)
            ->where('tanggal_order', '<=', $endDate);

        $totalOmzet = (clone $query)->sum('total_bayar_transaksi');
        $totalTransactions = (clone $query)->count();

        $cashOmzet = (clone $query)->whereIn('metode_pembayaran', ['Tunai', 'cash'])->sum('total_bayar_transaksi');
        $cashCount = (clone $query)->whereIn('metode_pembayaran', ['Tunai', 'cash'])->count();

        $qrisOmzet = (clone $query)->whereIn('metode_pembayaran', ['QRIS', 'qris'])->sum('total_bayar_transaksi');
        $qrisCount = (clone $query)->whereIn('metode_pembayaran', ['QRIS', 'qris'])->count();

        // Channel breakdown
        $channelsBreakdown = (clone $query)
            ->selectRaw('channel_penjualan, COUNT(*) as count, SUM(total_bayar_transaksi) as total')
            ->groupBy('channel_penjualan')
            ->get();

        // Top selling products in this period
        $topProducts = TransactionItem::whereHas('transaction', function ($q) use ($startDate, $endDate) {
            $q->where('payment_status', 'paid')
                ->where('tanggal_order', '>=', $startDate)
                ->where('tanggal_order', '<=', $endDate);
        })
            ->selectRaw('nama_produk as product_name, SUM(quantity_produk) as total_qty, SUM(total_harga_item) as total_sales')
            ->groupBy('nama_produk')
            ->orderByDesc('total_qty')
            ->limit(10)
            ->get();

        // Daily breakdown
        $dailyBreakdown = (clone $query)
            ->selectRaw('tanggal_order as sale_date, COUNT(*) as count, SUM(total_bayar_transaksi) as total')
            ->groupBy('tanggal_order')
            ->orderBy('tanggal_order', 'asc')
            ->get();

        return response()->json([
            'period' => $request->input('period', 'all'),
            'start_date' => $startDate,
            'end_date' => $endDate,
            'total_omzet' => (float) $totalOmzet,
            'total_transactions' => (int) $totalTransactions,
            'recap_cash' => [
                'omzet' => (float) $cashOmzet,
                'count' => (int) $cashCount,
            ],
            'recap_qris' => [
                'omzet' => (float) $qrisOmzet,
                'count' => (int) $qrisCount,
            ],
            'channel_breakdown' => $channelsBreakdown,
            'top_products' => $topProducts,
            'daily_breakdown' => $dailyBreakdown,
        ]);
    }

    public function exportExcel(Request $request)
    {
        [$startDate, $endDate] = $this->resolveDateRange($request);

        $filename = "laporan-penjualan-{$startDate}-sd-{$endDate}.xlsx";

        return Excel::download(new SalesReportExport($startDate, $endDate), $filename);
    }
}
