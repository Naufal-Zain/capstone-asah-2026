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
        $period = $request->input('period', 'today'); // 'today', 'this_week', 'this_month', 'custom'
        $now = Carbon::now('Asia/Jakarta');

        switch ($period) {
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
            case 'today':
            default:
                $startDate = $now->format('Y-m-d');
                $endDate = $now->format('Y-m-d');
                break;
        }

        return [$startDate, $endDate];
    }

    public function sales(Request $request)
    {
        [$startDate, $endDate] = $this->resolveDateRange($request);

        $query = Transaction::where('payment_status', 'paid')
            ->whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate);

        $totalOmzet = (clone $query)->sum('total_amount');
        $totalTransactions = (clone $query)->count();

        $cashOmzet = (clone $query)->where('payment_method', 'cash')->sum('total_amount');
        $cashCount = (clone $query)->where('payment_method', 'cash')->count();

        $qrisOmzet = (clone $query)->where('payment_method', 'qris')->sum('total_amount');
        $qrisCount = (clone $query)->where('payment_method', 'qris')->count();

        // Top selling products in this period
        $topProducts = TransactionItem::whereHas('transaction', function ($q) use ($startDate, $endDate) {
            $q->where('payment_status', 'paid')
                ->whereDate('created_at', '>=', $startDate)
                ->whereDate('created_at', '<=', $endDate);
        })
            ->selectRaw('product_name, SUM(quantity) as total_qty, SUM(subtotal) as total_sales')
            ->groupBy('product_name')
            ->orderByDesc('total_qty')
            ->limit(10)
            ->get();

        // Daily breakdown for chart/table
        $dailyBreakdown = Transaction::where('payment_status', 'paid')
            ->whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->selectRaw('DATE(created_at) as sale_date, COUNT(*) as count, SUM(total_amount) as total')
            ->groupBy('sale_date')
            ->orderBy('sale_date', 'asc')
            ->get();

        return response()->json([
            'period' => $request->input('period', 'today'),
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
            'top_products' => $topProducts,
            'daily_breakdown' => $dailyBreakdown,
        ]);
    }

    public function exportExcel(Request $request)
    {
        [$startDate, $endDate] = $this->resolveDateRange($request);

        $fileName = "Laporan-Penjualan-BasoAci_{$startDate}_sd_{$endDate}.xlsx";

        return Excel::download(new SalesReportExport($startDate, $endDate), $fileName);
    }
}
