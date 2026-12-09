import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { formatRupiah, formatDate } from '../utils/formatters';
import AiForecastCard from '../components/AiForecastCard';
import { useToast } from '../components/ui/ToastProvider';
import {
  FileSpreadsheet,
  Banknote,
  CreditCard,
  Store,
  Bike,
  MessageCircle,
  AlertCircle,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';

export default function Reports() {
  const toast = useToast();
  const [period, setPeriod] = useState('all'); // 'all', 'today', 'this_week', 'this_month', 'custom'
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState('');

  const fetchReport = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports/sales', {
        period,
        start_date: period === 'custom' ? startDate : undefined,
        end_date: period === 'custom' ? endDate : undefined,
      });
      setReport(res);
    } catch {
      setError('Gagal memuat laporan penjualan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (period !== 'custom' || (startDate && endDate)) {
      fetchReport();
    }
  }, [period, startDate, endDate]);

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      await api.downloadFile('/reports/export-excel', {
        period,
        start_date: report?.start_date,
        end_date: report?.end_date,
      });
    } catch (err) {
      toast.error('Gagal mengunduh file Excel: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const getChannelIcon = (ch) => {
    switch (ch) {
      case 'GoFood':
        return <Bike className="h-4 w-4" aria-hidden="true" />;
      case 'WhatsApp':
        return <MessageCircle className="h-4 w-4" aria-hidden="true" />;
      default:
        return <Store className="h-4 w-4" aria-hidden="true" />;
    }
  };

  const topMax = Math.max(...(report?.top_products || []).map((p) => p.total_sales || 0), 1);

  return (
    <div className="space-y-3 pb-28">
      {/* Period & export */}
      <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Laporan penjualan</h2>
            <p className="mt-0.5 text-xs text-gray-500">Rekap omzet, transaksi, dan menu terjual</p>
          </div>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={isExporting || loading}
            className="app-secondary min-h-9 shrink-0 px-2.5"
            title="Unduh Excel .xlsx"
          >
            {isExporting ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-gray-500 border-t-transparent" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Export Excel</span>
            <span className="sm:hidden">Excel</span>
          </button>
        </div>

        <div className="grid grid-cols-5 gap-1 rounded-xl bg-gray-100 p-1 text-xs font-semibold" role="group" aria-label="Periode laporan">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'today', label: 'Hari ini' },
            { id: 'this_week', label: 'Minggu' },
            { id: 'this_month', label: 'Bulan' },
            { id: 'custom', label: 'Kustom' },
          ].map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => setPeriod(item.id)}
              aria-pressed={period === item.id}
              className={`min-h-9 rounded-lg text-center transition-colors ${
                period === item.id
                  ? 'bg-white text-gray-900 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="grid grid-cols-1 gap-2 border-t border-gray-100 pt-3 text-xs min-[440px]:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="report-start-date" className="mb-1 block font-medium text-gray-600">
                Dari tanggal
              </label>
              <input
                id="report-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="app-input"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="report-end-date" className="mb-1 block font-medium text-gray-600">
                Sampai tanggal
              </label>
              <input
                id="report-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="app-input"
              />
            </div>
          </div>
        )}

        {report && (
          <p className="app-num text-center text-xs text-gray-500">
            {formatDate(report.start_date)} — {formatDate(report.end_date)}
          </p>
        )}
      </section>

      {loading ? (
        <div className="space-y-3" aria-hidden="true">
          <div className="grid grid-cols-2 gap-3">
            <div className="h-28 animate-pulse rounded-2xl border border-gray-200 bg-white" />
            <div className="h-28 animate-pulse rounded-2xl border border-gray-200 bg-white" />
          </div>
          <div className="h-40 animate-pulse rounded-2xl border border-gray-200 bg-white" />
          <p className="sr-only" role="status">Menghitung rekap penjualan...</p>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-white p-6 py-16 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-red-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-gray-900">Laporan gagal dimuat</p>
          <p className="mt-1 text-xs text-gray-500">{error}</p>
          <button
            type="button"
            onClick={fetchReport}
            className="app-secondary mt-4 min-h-9 px-3"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        </div>
      ) : report ? (
        <>
          {/* Headline metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <span className="text-xs font-semibold text-gray-600">Total omzet lunas</span>
              <p className="app-num mt-1 text-xl font-semibold text-gray-900 sm:text-2xl">
                {formatRupiah(report.total_omzet)}
              </p>
              <p className="mt-2 text-xs text-gray-500">Hanya transaksi lunas</p>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-4">
              <div>
                <span className="text-xs font-semibold text-gray-600">Total transaksi</span>
                <p className="app-num mt-1 text-xl font-semibold text-gray-900 sm:text-2xl">
                  {report.total_transactions.toLocaleString('id-ID')}
                </p>
              </div>
              <p className="mt-2 text-xs text-gray-500">Semua pesanan lunas</p>
            </div>
          </div>

          {/* Cash vs QRIS */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <div className="mb-1 flex items-center gap-1.5 text-gray-500">
                <Banknote className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold">Tunai</span>
              </div>
              <p className="app-num text-base font-semibold text-gray-900">
                {formatRupiah(report.recap_cash?.omzet)}
              </p>
              <p className="app-num mt-1 text-xs text-gray-500">
                {(report.recap_cash?.count || 0).toLocaleString('id-ID')} transaksi
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <div className="mb-1 flex items-center gap-1.5 text-gray-500">
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold">QRIS</span>
              </div>
              <p className="app-num text-base font-semibold text-gray-900">
                {formatRupiah(report.recap_qris?.omzet)}
              </p>
              <p className="app-num mt-1 text-xs text-gray-500">
                {(report.recap_qris?.count || 0).toLocaleString('id-ID')} transaksi
              </p>
            </div>
          </div>

          <AiForecastCard />

          {/* Channel breakdown */}
          {report.channel_breakdown && report.channel_breakdown.length > 0 && (
            <section className="rounded-2xl border border-gray-200 bg-white p-4">
              <h3 className="mb-2 text-sm font-semibold text-gray-900">
                Channel penjualan
              </h3>
              <div className="divide-y divide-gray-100">
                {report.channel_breakdown.map((ch) => (
                  <div key={ch.channel_penjualan} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="text-gray-400">{getChannelIcon(ch.channel_penjualan)}</span>
                      <div>
                        <p className="text-xs font-medium text-gray-800">{ch.channel_penjualan}</p>
                        <p className="app-num text-xs text-gray-500">
                          {ch.count.toLocaleString('id-ID')} transaksi
                        </p>
                      </div>
                    </div>
                    <p className="app-num shrink-0 text-xs font-semibold text-gray-900">
                      {formatRupiah(ch.total)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Top products */}
          <section className="rounded-2xl border border-gray-200 bg-white p-4">
            <div className="mb-2 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-gray-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-gray-900">
                Produk terlaris
              </h3>
            </div>

            {report.top_products?.length > 0 ? (
              <div className="divide-y divide-gray-100">
                {report.top_products.map((p, idx) => (
                  <div key={idx} className="py-2.5">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="app-num w-5 shrink-0 text-xs font-semibold text-gray-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-gray-900">{p.product_name}</p>
                          <p className="app-num text-xs text-gray-500">{p.total_qty} porsi</p>
                        </div>
                      </div>
                      <span className="app-num shrink-0 font-semibold text-gray-900">
                        {formatRupiah(p.total_sales)}
                      </span>
                    </div>
                    <div className="ml-7 mt-1.5 h-1 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className={`h-full rounded-full ${idx === 0 ? 'bg-amber-700' : 'bg-gray-300'}`}
                        style={{ width: `${Math.max((p.total_sales / topMax) * 100, 2)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-gray-500">
                Belum ada rincian produk untuk periode ini.
              </div>
            )}
          </section>

          {/* Daily breakdown */}
          {report.daily_breakdown?.length > 0 && (
            <section className="rounded-2xl border border-gray-200 bg-white p-4">
              <h3 className="mb-3 text-sm font-semibold text-gray-900">
                Rincian harian
              </h3>
              <div className="max-h-80 overflow-y-auto overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-gray-50 text-gray-500">
                    <tr>
                      <th className="rounded-l-lg p-2 font-medium">Tanggal</th>
                      <th className="p-2 text-center font-medium">Transaksi</th>
                      <th className="rounded-r-lg p-2 text-right font-medium">Omzet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {report.daily_breakdown.map((row) => (
                      <tr key={row.sale_date} className="hover:bg-gray-50/60">
                        <td className="app-num p-2 font-medium text-gray-900">
                          {formatDate(row.sale_date)}
                        </td>
                        <td className="app-num p-2 text-center text-gray-600">
                          {row.count}
                        </td>
                        <td className="app-num p-2 text-right font-semibold text-gray-900">
                          {formatRupiah(row.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
