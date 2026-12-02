import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { formatRupiah, formatDate } from '../utils/formatters';
import AiForecastCard from '../components/AiForecastCard';
import {
  FileSpreadsheet,
  Download,
  Calendar,
  Banknote,
  CreditCard,
  TrendingUp,
  ReceiptText,
  Flame,
  Clock,
  Filter,
  Store,
  Bike,
  MessageCircle,
} from 'lucide-react';

export default function Reports() {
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
    } catch (err) {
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
      alert('Gagal mengunduh file Excel: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const getChannelIcon = (ch) => {
    switch (ch) {
      case 'GoFood':
        return <Bike className="w-4 h-4 text-emerald-600" />;
      case 'WhatsApp':
        return <MessageCircle className="w-4 h-4 text-teal-600" />;
      default:
        return <Store className="w-4 h-4 text-amber-600" />;
    }
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Period Selection & Export Excel Card */}
      <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">Laporan Penjualan</h2>
          <button
            onClick={handleExportExcel}
            disabled={isExporting || loading}
            className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xl text-xs shadow-xs flex items-center gap-1.5 transition-all disabled:opacity-50"
            title="Download Excel .xlsx"
          >
            {isExporting ? (
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            <span>Export Excel (.xlsx)</span>
          </button>
        </div>

        {/* Period Chips */}
        <div className="grid grid-cols-5 gap-1 bg-gray-100 p-1 rounded-2xl text-[11px] font-semibold">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'today', label: 'Hari Ini' },
            { id: 'this_week', label: 'Minggu' },
            { id: 'this_month', label: 'Bulan' },
            { id: 'custom', label: 'Kustom' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setPeriod(item.id)}
              className={`py-1.5 rounded-xl transition-all text-center ${
                period === item.id
                  ? 'bg-white text-gray-900 shadow-2xs font-bold'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Custom Range Picker */}
        {period === 'custom' && (
          <div className="pt-2 border-t border-gray-100 flex items-center gap-2 text-xs">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-1/2 p-2 bg-gray-50 border border-gray-200 rounded-xl"
            />
            <span className="text-gray-400">s/d</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-1/2 p-2 bg-gray-50 border border-gray-200 rounded-xl"
            />
          </div>
        )}

        {report && (
          <div className="text-[11px] text-gray-400 text-center pt-1">
            Periode Data: {formatDate(report.start_date)} — {formatDate(report.end_date)}
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-20 text-center text-xs text-gray-400">
          <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          Menghitung rekap penjualan...
        </div>
      ) : report ? (
        <>
          {/* Main Metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gradient-to-br from-amber-600 to-amber-700 text-white p-4 rounded-3xl shadow-md">
              <span className="text-[11px] text-amber-100 font-medium">Total Omzet Lunas</span>
              <p className="text-xl sm:text-2xl font-black mt-1">
                {formatRupiah(report.total_omzet)}
              </p>
              <p className="text-[10px] text-amber-200 mt-2">
                Hanya transaksi lunas
              </p>
            </div>

            <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
              <div>
                <span className="text-[11px] text-gray-500 font-medium">Total Transaksi</span>
                <p className="text-xl sm:text-2xl font-black text-gray-900 mt-1">
                  {report.total_transactions.toLocaleString('id-ID')}
                </p>
              </div>
              <p className="text-[10px] text-emerald-600 font-semibold mt-2">
                Semua pesanan lunas
              </p>
            </div>
          </div>

          {/* Recap Tunai vs QRIS */}
          <div className="grid grid-cols-2 gap-3">
            {/* Tunai */}
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
              <div className="flex items-center gap-1.5 text-emerald-600 mb-1">
                <Banknote className="w-4 h-4" />
                <span className="text-xs font-bold">Tunai (Cash)</span>
              </div>
              <p className="text-base font-extrabold text-gray-900">
                {formatRupiah(report.recap_cash?.omzet)}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">
                {report.recap_cash?.count.toLocaleString('id-ID')} Transaksi
              </p>
            </div>

            {/* QRIS */}
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
              <div className="flex items-center gap-1.5 text-blue-600 mb-1">
                <CreditCard className="w-4 h-4" />
                <span className="text-xs font-bold">QRIS Statis</span>
              </div>
              <p className="text-base font-extrabold text-gray-900">
                {formatRupiah(report.recap_qris?.omzet)}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">
                {report.recap_qris?.count.toLocaleString('id-ID')} Transaksi
              </p>
            </div>
          </div>

          <AiForecastCard />

          {/* Channel Breakdown */}
          {report.channel_breakdown && report.channel_breakdown.length > 0 && (
            <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs">
              <h3 className="font-bold text-sm text-gray-900 mb-3">
                Rekap Channel Penjualan
              </h3>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {report.channel_breakdown.map((ch) => (
                  <div key={ch.channel_penjualan} className="p-2.5 rounded-2xl bg-gray-50 border border-gray-100 text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      {getChannelIcon(ch.channel_penjualan)}
                      <span className="font-bold text-gray-800">{ch.channel_penjualan}</span>
                    </div>
                    <p className="text-xs font-black text-amber-900">
                      {formatRupiah(ch.total)}
                    </p>
                    <p className="text-[10px] text-gray-500 mt-0.5">
                      {ch.count.toLocaleString('id-ID')} Trx
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top Selling Products in Period */}
          <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm text-gray-900">
                Produk Terlaris Periode Ini
              </h3>
            </div>

            {report.top_products?.length > 0 ? (
              <div className="divide-y divide-gray-100">
                {report.top_products.map((p, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 text-center font-bold text-gray-400">
                        {idx + 1}.
                      </span>
                      <div>
                        <p className="font-bold text-gray-900">{p.product_name}</p>
                        <p className="text-[11px] text-gray-500">{p.total_qty} porsi terjual</p>
                      </div>
                    </div>
                    <span className="font-extrabold text-amber-700">
                      {formatRupiah(p.total_sales)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-gray-400">
                Belum ada rincian produk untuk periode ini.
              </div>
            )}
          </div>

          {/* Daily Breakdown Table */}
          {report.daily_breakdown?.length > 0 && (
            <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs">
              <h3 className="font-bold text-sm text-gray-900 mb-3">
                Rincian Harian
              </h3>
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 text-gray-500 text-[10px] uppercase font-bold sticky top-0">
                    <tr>
                      <th className="p-2 rounded-l-lg">Tanggal</th>
                      <th className="p-2 text-center">Trx</th>
                      <th className="p-2 text-right rounded-r-lg">Omzet (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {report.daily_breakdown.map((row) => (
                      <tr key={row.sale_date} className="hover:bg-gray-50/50">
                        <td className="p-2 font-medium text-gray-900">
                          {formatDate(row.sale_date)}
                        </td>
                        <td className="p-2 text-center text-gray-600">
                          {row.count}
                        </td>
                        <td className="p-2 text-right font-bold text-amber-800">
                          {formatRupiah(row.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
