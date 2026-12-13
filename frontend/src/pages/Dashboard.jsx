import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatRupiah, formatDateTime } from '../utils/formatters';
import AiInsightCard from '../components/AiInsightCard';
import {
  CreditCard,
  Banknote,
  ReceiptText,
  ArrowRight,
  RefreshCw,
  BarChart3,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';

export default function Dashboard({ setActiveTab }) {
  const { isAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [keluhan, setKeluhan] = useState(null);

  const fetchStats = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/stats');
      setStats(res);
    } catch {
      setError('Gagal memuat ringkasan dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    if (!isAdmin) return undefined;

    let aktif = true;
    api.get('/ai/keluhan', { status: 'baru', limit: 100 })
      .then((res) => {
        if (!aktif) return;
        setKeluhan({
          jumlah: res.jumlah || 0,
          catatan: res.catatan || '',
          terbaru: res.keluhan?.[0] || null,
        });
      })
      .catch((err) => {
        if (aktif) {
          setKeluhan({
            jumlah: 0,
            catatan:
              err.status === 429
                ? 'Terlalu banyak permintaan. Coba lagi sebentar.'
                : 'Daftar keluhan tidak dapat dimuat.',
            terbaru: null,
          });
        }
      });

    return () => {
      aktif = false;
    };
  }, [isAdmin]);

  const topMax = Math.max(...(stats?.top_products || []).map((item) => item.total_sales || 0), 1);

  return (
    <div className="space-y-3 pb-20">
      {/* Today's sales, set like a receipt */}
      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-600">Omzet hari ini</p>
            <p className="app-num mt-1 text-3xl font-semibold leading-none tracking-tight text-gray-900">
              {stats ? formatRupiah(stats.today_omzet) : 'Rp ...'}
            </p>
            <p className="mt-2 text-xs text-gray-500">
              {stats?.date_formatted || 'Hari ini'} · hanya transaksi lunas
            </p>
          </div>
          <button
            type="button"
            onClick={fetchStats}
            disabled={loading}
            aria-label="Muat ulang ringkasan penjualan"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 disabled:opacity-50"
            title="Muat ulang"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>

        <div className="nota-rule mt-4 flex items-center justify-between gap-3 pt-3">
          <div className="flex items-center gap-1.5 text-xs text-gray-600">
            <ReceiptText className="h-4 w-4 text-gray-400" aria-hidden="true" />
            <span>
              <strong className="app-num font-semibold text-gray-900">{stats?.today_paid_count || 0}</strong>{' '}
              transaksi lunas
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-amber-800"
          >
            Buka kasir
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {isAdmin && stats && (
        <AiInsightCard endDate={stats.latest_transaction_date} />
      )}

      {isAdmin && (
        <section className="flex items-start justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900">Keluhan kasir</p>
              <p className="mt-0.5 text-xs text-gray-500">
                {keluhan === null
                  ? 'Memuat keluhan...'
                  : keluhan.catatan
                  ? keluhan.catatan
                  : keluhan.jumlah > 0
                  ? `${keluhan.jumlah} keluhan baru menunggu tindak lanjut`
                  : 'Tidak ada keluhan baru'}
              </p>
              {keluhan?.terbaru && (
                <p className="mt-1 truncate text-xs text-gray-600">
                  {keluhan.terbaru.tiket}: {keluhan.terbaru.teks}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('complaints')}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-50"
          >
            Lihat
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </section>
      )}

      {error && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchStats}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 font-semibold text-red-700"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        </div>
      )}

      {/* Payment recap */}
      <section className="rounded-2xl border border-gray-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-gray-900">Rekap pembayaran</h2>
          <span className="text-xs text-gray-500">Hari ini</span>
        </div>
        <div className="divide-y divide-gray-100">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Banknote className="h-4 w-4 text-gray-400" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-gray-800">Tunai</p>
                <p className="app-num text-xs text-gray-500">
                  {stats?.recap_cash?.count || 0} transaksi
                </p>
              </div>
            </div>
            <p className="app-num shrink-0 text-sm font-semibold text-gray-900">
              {stats ? formatRupiah(stats.recap_cash?.omzet) : 'Rp 0'}
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <CreditCard className="h-4 w-4 text-gray-400" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-gray-800">QRIS</p>
                <p className="app-num text-xs text-gray-500">
                  {stats?.recap_qris?.count || 0} transaksi
                </p>
              </div>
            </div>
            <p className="app-num shrink-0 text-sm font-semibold text-gray-900">
              {stats ? formatRupiah(stats.recap_qris?.omzet) : 'Rp 0'}
            </p>
          </div>
        </div>
      </section>

      {/* All-time summary */}
      {stats?.all_time_count > 0 && (
        <section className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex min-w-0 items-center gap-2.5">
            <BarChart3 className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-600">Total penjualan</p>
              <p className="app-num text-base font-semibold text-gray-900">
                {formatRupiah(stats.all_time_omzet)}
              </p>
            </div>
          </div>
          <span className="app-num shrink-0 text-xs text-gray-500">
            {stats.all_time_count.toLocaleString('id-ID')} transaksi
          </span>
        </section>
      )}

      {/* Best selling menu */}
      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-gray-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-gray-900">Menu terlaris</h2>
          </div>
          <span className="text-xs text-gray-500">Paling banyak terjual</span>
        </div>

        {stats?.top_products && stats.top_products.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {stats.top_products.map((item, index) => (
              <div key={index} className="py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="app-num w-5 shrink-0 text-xs font-semibold text-gray-400">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-gray-900">
                        {item.product_name}
                      </p>
                      <p className="app-num text-xs text-gray-500">
                        {item.total_qty} porsi
                      </p>
                    </div>
                  </div>
                  <span className="app-num shrink-0 text-xs font-semibold text-gray-900">
                    {formatRupiah(item.total_sales)}
                  </span>
                </div>
                <div className="ml-7 mt-1.5 h-1 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`h-full rounded-full ${index === 0 ? 'bg-amber-700' : 'bg-gray-300'}`}
                    style={{ width: `${Math.max((item.total_sales / topMax) * 100, 2)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-gray-500">
            Belum ada penjualan menu untuk ditampilkan.
          </div>
        )}
      </section>

      {/* Category composition */}
      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-900">Komposisi kategori</h2>
          <span className="text-xs text-gray-500">Omzet per kategori</span>
        </div>

        {stats?.category_stats && stats.category_stats.length > 0 ? (
          <div className="space-y-3">
            {stats.category_stats.map((cat, index) => (
              <div key={cat.kategori || index}>
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-gray-800">
                    {cat.kategori || 'Lainnya'}
                  </span>
                  <span className="app-num text-gray-500">
                    {formatRupiah(cat.omzet)} · {cat.persentase}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`h-full rounded-full ${
                      index === 0
                        ? 'bg-amber-700'
                        : index === 1
                        ? 'bg-gray-500'
                        : index === 2
                        ? 'bg-gray-400'
                        : 'bg-gray-300'
                    }`}
                    style={{ width: `${Math.max(cat.persentase, 2)}%` }}
                  />
                </div>
                <p className="app-num mt-1 text-xs text-gray-500">
                  {cat.total_qty} item terjual
                </p>
              </div>
            ))}
            {stats.category_stats_all_time && (
              <p className="pt-1 text-xs text-gray-500">
                Belum ada penjualan hari ini; menampilkan total semua waktu.
              </p>
            )}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-gray-500">
            Belum ada penjualan kategori untuk ditampilkan.
          </div>
        )}
      </section>

      {/* Recent transactions */}
      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-900">Transaksi terkini</h2>
          <button
            type="button"
            onClick={() => setActiveTab('transactions')}
            className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-amber-800 hover:underline"
          >
            Semua
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {stats?.recent_transactions && stats.recent_transactions.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {stats.recent_transactions.map((trx) => {
              const trxId = trx.id_transaksi || trx.invoice_number;
              const totalBayar = trx.total_bayar_transaksi ?? trx.total_amount;
              const method = (trx.metode_pembayaran || trx.payment_method || '').toLowerCase();
              const isCash = method === 'tunai' || method === 'cash';

              return (
                <div key={trxId} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="app-num font-mono text-xs font-semibold text-gray-900">
                        {trxId}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs ${
                          trx.payment_status === 'paid' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            trx.payment_status === 'paid' ? 'bg-emerald-600' : 'bg-red-600'
                          }`}
                          aria-hidden="true"
                        />
                        {trx.payment_status === 'paid' ? 'Lunas' : 'Batal'}
                      </span>
                      <span className="text-xs text-gray-500">{trx.channel_penjualan || 'Offline'}</span>
                    </div>
                    <p className="app-num mt-0.5 truncate text-xs text-gray-500">
                      {trx.tanggal_order ? `${trx.tanggal_order} ${trx.jam_order || ''}` : formatDateTime(trx.created_at)}
                      {trx.user?.name ? ` · ${trx.user.name}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="app-num text-xs font-semibold text-gray-900">
                      {formatRupiah(totalBayar)}
                    </p>
                    <p className="text-xs text-gray-500">{isCash ? 'Tunai' : 'QRIS'}</p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-gray-500">
            Belum ada transaksi hari ini.
          </div>
        )}
      </section>
    </div>
  );
}
