import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { formatRupiah, formatDateTime } from '../utils/formatters';
import Modal from '../components/ui/Modal';
import { useToast } from '../components/ui/ToastProvider';
import {
  Search,
  Filter,
  XCircle,
  Clock,
  Printer,
  ChevronRight,
  ChevronLeft,
  AlertTriangle,
  X,
  CreditCard,
  Banknote,
  Store,
  Bike,
  MessageCircle,
  RefreshCw,
} from 'lucide-react';
import ReceiptModal from '../components/ReceiptModal';

export default function Transactions() {
  const toast = useToast();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [channelPenjualan, setChannelPenjualan] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const activeFilterCount = [
    paymentStatus !== 'all',
    paymentMethod !== 'all',
    channelPenjualan !== 'all',
    Boolean(startDate || endDate),
  ].filter(Boolean).length;

  // Pagination
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    total: 0,
    from: 0,
    to: 0,
  });

  // Modals
  const [selectedTx, setSelectedTx] = useState(null);
  const [receiptTx, setReceiptTx] = useState(null);
  const [storeInfo, setStoreInfo] = useState(null);

  // Cancel transaction modal state
  const [txToCancel, setTxToCancel] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const fetchTransactions = async (targetPage = page) => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get('/transactions', {
        page: targetPage,
        search,
        payment_status: paymentStatus,
        payment_method: paymentMethod,
        channel_penjualan: channelPenjualan,
        start_date: startDate,
        end_date: endDate,
      });

      // Handle Laravel paginated response structure
      if (res && res.data) {
        setTransactions(res.data);
        setPagination({
          current_page: res.current_page || 1,
          last_page: res.last_page || 1,
          total: res.total || res.data.length,
          from: res.from || 1,
          to: res.to || res.data.length,
        });
      } else if (Array.isArray(res)) {
        setTransactions(res);
        setPagination({
          current_page: 1,
          last_page: 1,
          total: res.length,
          from: 1,
          to: res.length,
        });
      }
    } catch (err) {
      console.error(err);
      setLoadError('Gagal memuat riwayat transaksi. Periksa koneksi lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchTransactions(1);
  }, [paymentStatus, paymentMethod, channelPenjualan, startDate, endDate]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchTransactions(1);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.last_page) return;
    setPage(newPage);
    fetchTransactions(newPage);
  };

  const handleOpenDetail = async (id) => {
    try {
      const res = await api.get(`/transactions/${id}`);
      setSelectedTx(res.data);
      setStoreInfo(res.store);
    } catch {
      toast.error('Gagal mengambil detail transaksi.');
    }
  };

  const handleCancelTransaction = async () => {
    if (!cancelReason.trim()) {
      setCancelError('Alasan pembatalan wajib diisi.');
      return;
    }
    setIsCancelling(true);
    setCancelError('');
    try {
      const txId = txToCancel.id_transaksi || txToCancel.invoice_number;
      const res = await api.post(`/transactions/${txId}/cancel`, {
        reason: cancelReason,
      });

      // Update local state
      setTransactions((prev) =>
        prev.map((t) => ((t.id_transaksi || t.invoice_number) === txId ? res.data : t))
      );
      if (selectedTx && (selectedTx.id_transaksi || selectedTx.invoice_number) === txId) {
        setSelectedTx(res.data);
      }

      setTxToCancel(null);
      setCancelReason('');
      toast.success('Transaksi berhasil dibatalkan dan dikeluarkan dari omzet.');
    } catch (err) {
      setCancelError(err.message || 'Gagal membatalkan transaksi.');
    } finally {
      setIsCancelling(false);
    }
  };

  const resetFilters = () => {
    setPaymentStatus('all');
    setPaymentMethod('all');
    setChannelPenjualan('all');
    setStartDate('');
    setEndDate('');
  };

  const getChannelBadge = (channel) => {
    const className = 'inline-flex items-center gap-1 text-xs text-gray-500';
    switch (channel) {
      case 'GoFood':
        return (
          <span className={className}>
            <Bike className="h-3 w-3" aria-hidden="true" />
            GoFood
          </span>
        );
      case 'WhatsApp':
        return (
          <span className={className}>
            <MessageCircle className="h-3 w-3" aria-hidden="true" />
            WhatsApp
          </span>
        );
      default:
        return (
          <span className={className}>
            <Store className="h-3 w-3" aria-hidden="true" />
            Offline
          </span>
        );
    }
  };

  return (
    <div className="space-y-3 pb-28">
      {/* Header & search */}
      <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Riwayat transaksi</h2>
            <p className="app-num mt-0.5 text-xs text-gray-500">
              {pagination.total.toLocaleString('id-ID')} transaksi tercatat
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            aria-controls="transaction-filters"
            className={`flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
              showFilters || activeFilterCount > 0
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="app-num grid h-4 min-w-4 place-items-center rounded-full bg-amber-700 px-1 text-xs font-semibold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative" role="search">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari ID transaksi"
            enterKeyHint="search"
            placeholder="Cari ID transaksi, cth: TRX00101"
            className="app-input pl-9 pr-9 font-mono"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
                fetchTransactions(1);
              }}
              aria-label="Hapus pencarian"
              className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-gray-400 hover:bg-gray-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </form>

        {showFilters && (
          <div id="transaction-filters" className="space-y-3 border-t border-gray-100 pt-3">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-gray-600">Channel penjualan</span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter channel penjualan">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'Offline', label: 'Offline' },
                  { id: 'GoFood', label: 'GoFood' },
                  { id: 'WhatsApp', label: 'WhatsApp' },
                ].map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChannelPenjualan(ch.id)}
                    aria-pressed={channelPenjualan === ch.id}
                    className={`app-chip ${channelPenjualan === ch.id ? 'app-chip-active' : ''}`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label htmlFor="filter-payment-status" className="mb-1 block font-medium text-gray-600">
                  Status pembayaran
                </label>
                <select
                  id="filter-payment-status"
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="app-input"
                >
                  <option value="all">Semua status</option>
                  <option value="paid">Lunas</option>
                  <option value="cancelled">Dibatalkan</option>
                </select>
              </div>

              <div>
                <label htmlFor="filter-payment-method" className="mb-1 block font-medium text-gray-600">
                  Metode
                </label>
                <select
                  id="filter-payment-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="app-input"
                >
                  <option value="all">Semua metode</option>
                  <option value="Tunai">Tunai</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 border-t border-gray-100 pt-3">
              <div className="grid grid-cols-1 gap-2 min-[440px]:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="filter-start-date" className="mb-1 block font-medium text-gray-600">
                    Dari tanggal
                  </label>
                  <input
                    id="filter-start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="app-input"
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="filter-end-date" className="mb-1 block font-medium text-gray-600">
                    Sampai tanggal
                  </label>
                  <input
                    id="filter-end-date"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="app-input"
                  />
                </div>
              </div>
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-red-700 hover:underline"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Hapus rentang tanggal
                </button>
              )}
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-9 w-full rounded-lg border border-gray-200 bg-white py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
              >
                Reset semua filter
              </button>
            )}
          </div>
        )}
      </section>

      {/* Transaction list */}
      {loading ? (
        <div className="space-y-2.5" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 animate-pulse rounded-xl border border-gray-200 bg-white" />
          ))}
          <p className="sr-only" role="status">Memuat riwayat transaksi...</p>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-red-200 bg-white p-6 py-16 text-center">
          <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-red-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-gray-900">Riwayat gagal dimuat</p>
          <p className="mt-1 text-xs text-gray-500">{loadError}</p>
          <button
            type="button"
            onClick={() => fetchTransactions(page)}
            className="app-secondary mt-4 min-h-9 px-3"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        </div>
      ) : transactions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-6 py-16 text-center">
          <Clock className="mx-auto mb-2 h-8 w-8 text-gray-300" aria-hidden="true" />
          <p className="text-xs font-medium text-gray-700">Tidak ada transaksi ditemukan</p>
          <p className="mt-1 text-xs text-gray-500">
            Coba sesuaikan filter atau rentang tanggal
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {transactions.map((tx) => {
            const trxId = tx.id_transaksi || tx.invoice_number;
            const totalBayar = tx.total_bayar_transaksi ?? tx.total_amount;
            const method = (tx.metode_pembayaran || tx.payment_method || '').toLowerCase();
            const isCash = method === 'tunai' || method === 'cash';

            return (
              <div
                key={trxId}
                className={`rounded-xl border bg-white p-3.5 ${
                  tx.payment_status === 'cancelled'
                    ? 'border-l-2 border-l-red-600 border-y-gray-200 border-r-gray-200 bg-gray-50/60'
                    : 'border-gray-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="app-num font-mono text-xs font-semibold text-gray-900">
                        {trxId}
                      </span>
                      {getChannelBadge(tx.channel_penjualan || 'Offline')}
                      <span
                        className={`inline-flex items-center gap-1 text-xs ${
                          tx.payment_status === 'paid' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            tx.payment_status === 'paid' ? 'bg-emerald-600' : 'bg-red-600'
                          }`}
                          aria-hidden="true"
                        />
                        {tx.payment_status === 'paid' ? 'Lunas' : 'Dibatalkan'}
                      </span>
                    </div>
                    <p className="app-num mt-1 text-xs text-gray-500">
                      {tx.tanggal_order ? `${tx.tanggal_order} ${tx.jam_order || ''}` : formatDateTime(tx.created_at)}
                      {tx.user?.name ? ` · Kasir: ${tx.user.name}` : ''}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="app-num text-sm font-semibold text-gray-900">
                      {formatRupiah(totalBayar)}
                    </p>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-gray-500">
                      {isCash ? (
                        <>
                          <Banknote className="h-3 w-3" aria-hidden="true" />
                          Tunai
                        </>
                      ) : (
                        <>
                          <CreditCard className="h-3 w-3" aria-hidden="true" />
                          QRIS
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-gray-100 pt-2 text-xs">
                  <span className="line-clamp-1 max-w-[220px] text-gray-500">
                    {tx.items && tx.items.length > 0
                      ? tx.items.map((i) => `${i.quantity}x ${i.product_name}`).join(', ')
                      : tx.notes || `Channel: ${tx.channel_penjualan || 'Offline'}`}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleOpenDetail(trxId)}
                    aria-label={`Lihat detail transaksi ${trxId}`}
                    className="inline-flex min-h-9 shrink-0 items-center gap-0.5 text-xs font-semibold text-amber-800 hover:underline"
                  >
                    <span>Detail</span>
                    <ChevronRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}

          {pagination.last_page > 1 && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white p-3 text-xs">
              <span className="app-num text-gray-500">
                Halaman {pagination.current_page} dari {pagination.last_page}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pagination.current_page <= 1}
                  onClick={() => handlePageChange(pagination.current_page - 1)}
                  aria-label="Halaman sebelumnya"
                  className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={pagination.current_page >= pagination.last_page}
                  onClick={() => handlePageChange(pagination.current_page + 1)}
                  aria-label="Halaman berikutnya"
                  className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Transaction detail modal */}
      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        labelledBy="tx-detail-title"
        panelClassName="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-lg"
      >
        {selectedTx && (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-gray-200 p-4">
              <div className="min-w-0">
                <h3 id="tx-detail-title" className="truncate text-sm font-semibold text-gray-900">
                  Detail transaksi
                  <span className="app-num ml-1 font-mono">{selectedTx.id_transaksi || selectedTx.invoice_number}</span>
                </h3>
                <span className="app-num text-xs text-gray-500">
                  {selectedTx.tanggal_order
                    ? `${selectedTx.tanggal_order} ${selectedTx.jam_order || ''}`
                    : formatDateTime(selectedTx.created_at)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label="Tutup detail transaksi"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              <div
                className={`flex items-center justify-between rounded-xl border p-3 ${
                  selectedTx.payment_status === 'paid'
                    ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                    : 'border-red-200 bg-red-50/60 text-red-900'
                }`}
              >
                <div>
                  <span className="text-xs font-semibold">
                    {selectedTx.payment_status === 'paid' ? 'Lunas' : 'Dibatalkan'}
                  </span>
                  <p className="mt-0.5 text-xs text-gray-600">
                    {selectedTx.metode_pembayaran || selectedTx.payment_method} · {selectedTx.channel_penjualan || 'Offline'}
                  </p>
                </div>
                <span className="app-num text-sm font-semibold">
                  {formatRupiah(selectedTx.total_bayar_transaksi ?? selectedTx.total_amount)}
                </span>
              </div>

              {selectedTx.payment_status === 'cancelled' && (
                <div className="space-y-1 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                  <p className="flex items-center gap-1 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                    Catatan pembatalan
                  </p>
                  <p>Alasan: &ldquo;{selectedTx.cancel_reason}&rdquo;</p>
                  <p className="text-gray-600">
                    Dibatalkan {formatDateTime(selectedTx.cancelled_at)} oleh {selectedTx.canceller?.name || 'Staff'}
                  </p>
                </div>
              )}

              <div className="space-y-2 rounded-xl border border-gray-200 p-3">
                <p className="border-b border-gray-100 pb-1 font-semibold text-gray-700">
                  Pesanan
                  <span className="app-num ml-1 font-normal text-gray-500">
                    {selectedTx.items?.length || 0} item
                  </span>
                </p>
                {selectedTx.items && selectedTx.items.length > 0 ? (
                  selectedTx.items.map((item) => {
                    const topping = item.nama_topping && item.nama_topping !== 'Tidak Ada'
                      ? `${item.nama_topping} (${item.quantity_topping}x)`
                      : null;
                    const prodName = item.nama_produk || item.product_name;
                    const qty = item.quantity_produk || item.quantity;
                    const unitPrice = item.harga_satuan_produk || item.price;
                    const itemTotal = item.total_harga_item ?? item.subtotal;

                    return (
                      <div key={item.id} className="flex justify-between gap-2 border-b border-gray-100 pt-2 first:border-0 first:pt-0 last:border-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900">{prodName}</p>
                          <p className="app-num text-xs text-gray-500">
                            {qty} x {formatRupiah(unitPrice)}
                            {topping && <span className="font-medium text-amber-800"> + {topping}</span>}
                            {item.notes && !topping && <span> ({item.notes})</span>}
                          </p>
                        </div>
                        <span className="app-num shrink-0 font-semibold text-gray-900">
                          {formatRupiah(itemTotal)}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="py-2 text-xs text-gray-500">
                    Tidak ada rincian item.
                  </p>
                )}
              </div>

              <div className="space-y-1.5 rounded-xl bg-gray-50 p-3 text-gray-700">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="app-num">{formatRupiah(selectedTx.subtotal)}</span>
                </div>
                <div className="nota-rule flex justify-between pt-1.5 font-semibold text-gray-900">
                  <span>Total tagihan</span>
                  <span className="app-num">
                    {formatRupiah(selectedTx.total_bayar_transaksi ?? selectedTx.total_amount)}
                  </span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Channel</span>
                  <span className="font-medium text-gray-800">{selectedTx.channel_penjualan || 'Offline'}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Metode</span>
                  <span className="font-medium text-gray-800">{selectedTx.metode_pembayaran || selectedTx.payment_method}</span>
                </div>
                {selectedTx.notes && (
                  <div className="border-t border-gray-200 pt-1.5 text-xs text-gray-500">
                    Catatan: {selectedTx.notes}
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2 border-t border-gray-200 bg-gray-50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setReceiptTx(selectedTx)}
                className="app-primary min-h-11 flex-1 text-xs"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lihat atau cetak struk</span>
              </button>

              {selectedTx.payment_status === 'paid' && (
                <button
                  type="button"
                  onClick={() => setTxToCancel(selectedTx)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Batalkan</span>
                </button>
              )}
            </div>
          </>
        )}
      </Modal>

      {/* Cancel confirmation modal */}
      <Modal
        open={Boolean(txToCancel)}
        onClose={() => {
          setTxToCancel(null);
          setCancelReason('');
        }}
        labelledBy="cancel-tx-title"
        panelClassName="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow-lg"
      >
        <div className="flex items-center gap-2.5 text-red-700">
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h3 id="cancel-tx-title" className="text-sm font-semibold text-gray-900">Batalkan transaksi</h3>
        </div>

        <p className="text-xs leading-relaxed text-gray-600">
          Anda akan membatalkan ID transaksi{' '}
          <strong className="app-num font-mono text-gray-900">
            {txToCancel?.id_transaksi || txToCancel?.invoice_number}
          </strong>{' '}
          sebesar <strong className="app-num">{formatRupiah(txToCancel?.total_bayar_transaksi ?? txToCancel?.total_amount)}</strong>. Transaksi ini akan dikeluarkan dari omzet toko.
        </p>

        {cancelError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
            {cancelError}
          </div>
        )}

        <div>
          <label htmlFor="cancel-reason" className="mb-1 block text-xs font-semibold text-gray-700">
            Alasan pembatalan
          </label>
          <textarea
            id="cancel-reason"
            rows="3"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Cth: pelanggan salah pesan atau minta retur"
            className="app-input"
          />
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setTxToCancel(null);
              setCancelReason('');
            }}
            className="app-secondary min-h-11 flex-1"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleCancelTransaction}
            disabled={isCancelling}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-700 py-2.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
          >
            {isCancelling ? 'Memproses...' : 'Ya, batalkan'}
          </button>
        </div>
      </Modal>

      {/* Receipt from history */}
      {receiptTx && (
        <ReceiptModal
          transaction={receiptTx}
          store={storeInfo}
          onClose={() => setReceiptTx(null)}
        />
      )}
    </div>
  );
}
