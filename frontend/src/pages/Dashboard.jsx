import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatRupiah, formatDateTime } from '../utils/formatters';
import AiInsightCard from '../components/AiInsightCard';
import {
  TrendingUp,
  CreditCard,
  Banknote,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  ArrowRight,
  Flame,
  RefreshCw,
  Store,
  Bike,
  MessageCircle,
  BarChart3,
} from 'lucide-react';

export default function Dashboard({ setActiveTab }) {
  const { isAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/stats');
      setStats(res);
    } catch (err) {
      setError('Gagal memuat ringkasan dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const getChannelIcon = (ch) => {
    switch (ch) {
      case 'GoFood':
        return <Bike className="w-3.5 h-3.5 text-emerald-600" />;
      case 'WhatsApp':
        return <MessageCircle className="w-3.5 h-3.5 text-teal-600" />;
      default:
        return <Store className="w-3.5 h-3.5 text-amber-600" />;
    }
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Header Greeting & Date */}
      <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 rounded-3xl p-5 text-white shadow-lg shadow-amber-600/20">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-white/20 rounded-lg backdrop-blur-xs">
              <Sparkles className="w-4 h-4 text-amber-200" />
            </span>
            <span className="text-xs font-medium text-amber-100">
              {stats?.date_formatted || 'Hari Ini'}
            </span>
          </div>
          <button
            onClick={fetchStats}
            disabled={loading}
            className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors active:rotate-180"
            title="Muat Ulang"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <p className="text-xs text-amber-100 font-medium">Total Omzet Hari Ini (Lunas)</p>
        <h2 className="text-3xl font-black tracking-tight mt-1">
          {stats ? formatRupiah(stats.today_omzet) : 'Rp ...'}
        </h2>

        <div className="mt-4 pt-3 border-t border-white/20 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-amber-100">
            <ReceiptText className="w-4 h-4" />
            <span>
              <strong>{stats?.today_paid_count || 0}</strong> Transaksi Lunas
            </span>
          </div>
          <button
            onClick={() => setActiveTab('pos')}
            className="px-3.5 py-1.5 bg-white text-amber-800 font-bold rounded-xl text-xs flex items-center gap-1 shadow-md hover:bg-amber-50 active:scale-95 transition-all"
          >
            <span>Buka Kasir</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {isAdmin && stats && (
        <AiInsightCard endDate={stats.latest_transaction_date} />
      )}

      {error && (
        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      {/* Recap Tunai & QRIS Cards */}
      <div className="grid grid-cols-2 gap-3">
        {/* Tunai */}
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Banknote className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
              {stats?.recap_cash?.count || 0} Trx
            </span>
          </div>
          <div>
            <p className="text-[11px] font-medium text-gray-500">Rekap Tunai</p>
            <p className="text-sm sm:text-base font-bold text-gray-900 mt-0.5">
              {stats ? formatRupiah(stats.recap_cash?.omzet) : 'Rp 0'}
            </p>
          </div>
        </div>

        {/* QRIS Statis */}
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
              {stats?.recap_qris?.count || 0} Trx
            </span>
          </div>
          <div>
            <p className="text-[11px] font-medium text-gray-500">Rekap QRIS</p>
            <p className="text-sm sm:text-base font-bold text-gray-900 mt-0.5">
              {stats ? formatRupiah(stats.recap_qris?.omzet) : 'Rp 0'}
            </p>
          </div>
        </div>
      </div>

      {/* All Time Summary Card */}
      {stats?.all_time_count > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-gray-500">Total Penjualan Keseluruhan</p>
              <p className="text-base font-black text-gray-900">
                {formatRupiah(stats.all_time_omzet)}
              </p>
            </div>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 bg-amber-100/70 text-amber-800 rounded-xl">
            {stats.all_time_count.toLocaleString('id-ID')} Trx
          </span>
        </div>
      )}

      {/* Menu Terlaris Section */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-gray-900">Menu Terlaris</h3>
          </div>
          <span className="text-[11px] text-gray-400">Paling Favorit</span>
        </div>

        {stats?.top_products && stats.top_products.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {stats.top_products.map((item, index) => (
              <div key={index} className="py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center ${
                      index === 0
                        ? 'bg-amber-500 text-white shadow-xs'
                        : index === 1
                        ? 'bg-slate-300 text-slate-800'
                        : index === 2
                        ? 'bg-amber-200 text-amber-900'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-gray-900 line-clamp-1">
                      {item.product_name}
                    </p>
                    <p className="text-[10px] text-gray-500">
                      {item.total_qty} porsi terjual
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-amber-700">
                    {formatRupiah(item.total_sales)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-gray-400">
            Belum ada penjualan menu untuk ditampilkan.
          </div>
        )}
      </div>

      {/* Komposisi Omzet per Kategori */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-violet-100 text-violet-600 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-gray-900">Komposisi Kategori</h3>
          </div>
          <span className="text-[11px] text-gray-400">Omzet per Kategori</span>
        </div>

        {stats?.category_stats && stats.category_stats.length > 0 ? (
          <div className="space-y-3">
            {stats.category_stats.map((cat, index) => (
              <div key={cat.kategori || index}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-gray-800">
                    {cat.kategori || 'Lainnya'}
                  </span>
                  <span className="text-gray-500">
                    {formatRupiah(cat.omzet)} • {cat.persentase}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      index === 0
                        ? 'bg-amber-500'
                        : index === 1
                        ? 'bg-orange-400'
                        : index === 2
                        ? 'bg-violet-400'
                        : 'bg-slate-400'
                    }`}
                    style={{ width: `${Math.max(cat.persentase, 2)}%` }}
                  />
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  {cat.total_qty} item terjual
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-gray-400">
            Belum ada penjualan kategori untuk ditampilkan.
          </div>
        )}
      </div>

      {/* Transaksi Terkini */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-sm text-gray-900">Transaksi Terkini</h3>
          <button
            onClick={() => setActiveTab('transactions')}
            className="text-xs text-amber-600 font-semibold flex items-center gap-1 hover:underline"
          >
            <span>Semua</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {stats?.recent_transactions && stats.recent_transactions.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {stats.recent_transactions.map((trx) => {
              const trxId = trx.id_transaksi || trx.invoice_number;
              const totalBayar = trx.total_bayar_transaksi ?? trx.total_amount;
              const isCash = (trx.metode_pembayaran || trx.payment_method || '').toLowerCase() === 'tunai' || (trx.metode_pembayaran || trx.payment_method || '').toLowerCase() === 'cash';

              return (
                <div key={trxId} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-gray-900 font-mono">
                        {trxId}
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-600">
                        {trx.channel_penjualan || 'Offline'}
                      </span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                          trx.payment_status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {trx.payment_status === 'paid' ? 'Lunas' : 'Batal'}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      {trx.tanggal_order ? `${trx.tanggal_order} ${trx.jam_order || ''}` : formatDateTime(trx.created_at)}
                      {trx.user?.name ? ` • Kasir: ${trx.user.name}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-gray-900">
                      {formatRupiah(totalBayar)}
                    </p>
                    <p className="text-[10px] uppercase text-gray-500 font-medium">
                      {isCash ? 'Tunai' : 'QRIS'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-gray-400">
            Belum ada transaksi hari ini.
          </div>
        )}
      </div>
    </div>
  );
}
