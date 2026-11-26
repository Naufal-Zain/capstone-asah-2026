import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { formatRupiah, formatDateTime } from '../utils/formatters';
import {
  Search,
  Filter,
  Calendar,
  Eye,
  XCircle,
  CheckCircle2,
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
} from 'lucide-react';
import ReceiptModal from '../components/ReceiptModal';

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [channelPenjualan, setChannelPenjualan] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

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
    } catch (err) {
      alert('Gagal mengambil detail transaksi.');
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
      alert('Transaksi berhasil dibatalkan dan dikeluarkan dari omzet.');
    } catch (err) {
      setCancelError(err.message || 'Gagal membatalkan transaksi.');
    } finally {
      setIsCancelling(false);
    }
  };

  const getChannelBadge = (channel) => {
    switch (channel) {
      case 'GoFood':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Bike className="w-3 h-3" />
            GoFood
          </span>
        );
      case 'WhatsApp':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
            <MessageCircle className="w-3 h-3" />
            WhatsApp
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
            <Store className="w-3 h-3" />
            Offline
          </span>
        );
    }
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Header & Search */}
      <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">Riwayat Transaksi</h2>
          <span className="text-[11px] font-semibold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
            Total {pagination.total.toLocaleString('id-ID')} Data
          </span>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari ID transaksi (cth: TRX00101)..."
            className="w-full pl-9 pr-9 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900 font-mono"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
                fetchTransactions(1);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Channel Pills Filter */}
        <div>
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
            Channel Penjualan:
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'Semua Channel' },
              { id: 'Offline', label: 'Offline' },
              { id: 'GoFood', label: 'GoFood' },
              { id: 'WhatsApp', label: 'WhatsApp' },
            ].map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setChannelPenjualan(ch.id)}
                className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all ${
                  channelPenjualan === ch.id
                    ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="block text-[10px] font-semibold text-gray-500 mb-1">
              Status Pembayaran:
            </label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className="w-full p-2 bg-gray-50 border border-gray-200 rounded-xl text-gray-700"
            >
              <option value="all">Semua Status</option>
              <option value="paid">Lunas</option>
              <option value="cancelled">Dibatalkan</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-gray-500 mb-1">
              Metode:
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full p-2 bg-gray-50 border border-gray-200 rounded-xl text-gray-700"
            >
              <option value="all">Semua Metode</option>
              <option value="Tunai">Tunai</option>
              <option value="QRIS">QRIS</option>
            </select>
          </div>
        </div>

        {/* Date Filter */}
        <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-1/2 p-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700"
          />
          <span className="text-gray-400 text-xs">s/d</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-1/2 p-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700"
          />
          {(startDate || endDate) && (
            <button
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="p-2 text-xs text-red-600 bg-red-50 hover:bg-red-100 rounded-xl"
              title="Reset Tanggal"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Transaction List */}
      {loading ? (
        <div className="py-20 text-center text-xs text-gray-400">
          <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          Memuat riwayat transaksi...
        </div>
      ) : transactions.length === 0 ? (
        <div className="py-16 text-center text-gray-400 bg-white rounded-3xl border border-dashed border-gray-200 p-6">
          <Clock className="w-10 h-10 mx-auto text-gray-300 mb-2" />
          <p className="text-xs font-medium">Tidak ada transaksi ditemukan</p>
          <p className="text-[11px] text-gray-400 mt-1">
            Coba sesuaikan filter atau rentang tanggal
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {transactions.map((tx) => {
            const trxId = tx.id_transaksi || tx.invoice_number;
            const totalBayar = tx.total_bayar_transaksi ?? tx.total_amount;
            const isCash = (tx.metode_pembayaran || tx.payment_method || '').toLowerCase() === 'tunai' || (tx.metode_pembayaran || tx.payment_method || '').toLowerCase() === 'cash';

            return (
              <div
                key={trxId}
                className={`bg-white rounded-2xl p-3.5 border shadow-2xs transition-all ${
                  tx.payment_status === 'cancelled'
                    ? 'border-red-200 bg-red-50/20'
                    : 'border-gray-100 hover:border-gray-200'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-black text-gray-900 font-mono">
                        {trxId}
                      </span>
                      {getChannelBadge(tx.channel_penjualan || 'Offline')}
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                          tx.payment_status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {tx.payment_status === 'paid' ? 'Lunas' : 'Dibatalkan'}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      {tx.tanggal_order ? `${tx.tanggal_order} ${tx.jam_order || ''}` : formatDateTime(tx.created_at)}
                      {tx.user?.name ? ` • Kasir: ${tx.user.name}` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-black text-amber-900">
                      {formatRupiah(totalBayar)}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-gray-600 uppercase mt-0.5">
                      {isCash ? (
                        <>
                          <Banknote className="w-3 h-3 text-emerald-600" />
                          Tunai
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-3 h-3 text-blue-600" />
                          QRIS
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* Items summary or note */}
                <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-[11px]">
                  <span className="text-gray-500 line-clamp-1 max-w-[220px]">
                    {tx.items && tx.items.length > 0
                      ? tx.items.map((i) => `${i.quantity}x ${i.product_name}`).join(', ')
                      : tx.notes || `Channel: ${tx.channel_penjualan || 'Offline'}`}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenDetail(trxId)}
                      className="text-amber-700 font-semibold hover:underline flex items-center gap-0.5"
                    >
                      <span>Detail</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Pagination Controls */}
          {pagination.last_page > 1 && (
            <div className="pt-2 flex items-center justify-between text-xs bg-white p-3 rounded-2xl border border-gray-100">
              <span className="text-gray-500 text-[11px]">
                Halaman {pagination.current_page} dari {pagination.last_page} ({pagination.total} total)
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pagination.current_page <= 1}
                  onClick={() => handlePageChange(pagination.current_page - 1)}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={pagination.current_page >= pagination.last_page}
                  onClick={() => handlePageChange(pagination.current_page + 1)}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Transaction Detail Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-gray-900">
                  Detail Transaksi #{selectedTx.id_transaksi || selectedTx.invoice_number}
                </h3>
                <span className="text-[11px] text-gray-400">
                  {selectedTx.tanggal_order
                    ? `${selectedTx.tanggal_order} ${selectedTx.jam_order || ''}`
                    : formatDateTime(selectedTx.created_at)}
                </span>
              </div>
              <button
                onClick={() => setSelectedTx(null)}
                className="p-1 rounded-full bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="p-4 overflow-y-auto flex-1 space-y-3 text-xs">
              {/* Status Banner */}
              <div
                className={`p-3 rounded-2xl flex items-center justify-between ${
                  selectedTx.payment_status === 'paid'
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    : 'bg-red-50 text-red-900 border border-red-200'
                }`}
              >
                <div>
                  <span className="font-bold text-xs uppercase">
                    Status: {selectedTx.payment_status === 'paid' ? 'Lunas' : 'Dibatalkan'}
                  </span>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    Metode: {selectedTx.metode_pembayaran || selectedTx.payment_method} • Channel: {selectedTx.channel_penjualan || 'Offline'}
                  </p>
                </div>
                <span className="font-black text-sm">
                  {formatRupiah(selectedTx.total_bayar_transaksi ?? selectedTx.total_amount)}
                </span>
              </div>

              {/* Audit trail if cancelled */}
              {selectedTx.payment_status === 'cancelled' && (
                <div className="p-3 bg-red-100/60 rounded-xl text-red-900 text-[11px] space-y-1">
                  <p className="font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                    Catatan Pembatalan Transaksi:
                  </p>
                  <p>Alasan: &ldquo;{selectedTx.cancel_reason}&rdquo;</p>
                  <p className="text-gray-600">
                    Dibatalkan pada: {formatDateTime(selectedTx.cancelled_at)} oleh {selectedTx.canceller?.name || 'Staff'}
                  </p>
                </div>
              )}

              {/* Items List */}
              <div className="border border-gray-100 rounded-2xl p-3 divide-y divide-gray-100 space-y-2">
                <p className="font-bold text-gray-700 text-xs pb-1">
                  Daftar Pesanan ({selectedTx.items?.length || 0} item)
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
                      <div key={item.id} className="pt-2 first:pt-0 flex justify-between">
                        <div>
                          <p className="font-semibold text-gray-900">{prodName}</p>
                          <p className="text-[11px] text-gray-500">
                            {qty} x {formatRupiah(unitPrice)}
                            {topping && <span className="text-amber-800 font-medium"> + Topping: {topping}</span>}
                            {item.notes && !topping && <span className="italic"> ({item.notes})</span>}
                          </p>
                        </div>
                        <span className="font-bold text-gray-900">
                          {formatRupiah(itemTotal)}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-gray-400 italic text-[11px] py-2">
                    Tidak ada rincian item.
                  </p>
                )}
              </div>

              {/* Payment Details */}
              <div className="bg-gray-50 rounded-2xl p-3 space-y-1.5 text-gray-700">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatRupiah(selectedTx.subtotal)}</span>
                </div>
                <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-gray-200">
                  <span>Total Tagihan:</span>
                  <span className="text-amber-800">
                    {formatRupiah(selectedTx.total_bayar_transaksi ?? selectedTx.total_amount)}
                  </span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Channel Penjualan:</span>
                  <span className="font-semibold text-gray-800">{selectedTx.channel_penjualan || 'Offline'}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Metode Pembayaran:</span>
                  <span className="font-semibold text-gray-800">{selectedTx.metode_pembayaran || selectedTx.payment_method}</span>
                </div>
                {selectedTx.notes && (
                  <div className="pt-2 text-[10px] text-gray-500 italic">
                    Catatan: {selectedTx.notes}
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="p-3 bg-gray-50 border-t border-gray-100 flex gap-2">
              <button
                onClick={() => setReceiptTx(selectedTx)}
                className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Lihat / Cetak Struk</span>
              </button>

              {selectedTx.payment_status === 'paid' && (
                <button
                  onClick={() => setTxToCancel(selectedTx)}
                  className="py-2.5 px-3 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold rounded-xl text-xs flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Batalkan</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {txToCancel && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-3 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-2.5 text-red-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="font-bold text-sm text-gray-900">Batalkan Transaksi</h3>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Anda akan membatalkan ID Transaksi{' '}
              <strong className="font-mono text-gray-900">
                {txToCancel.id_transaksi || txToCancel.invoice_number}
              </strong>{' '}
              sebesar <strong>{formatRupiah(txToCancel.total_bayar_transaksi ?? txToCancel.total_amount)}</strong>. Transaksi ini akan dikeluarkan dari omzet toko.
            </p>

            {cancelError && (
              <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs">
                {cancelError}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                Alasan Pembatalan (Wajib):
              </label>
              <textarea
                rows="3"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Cth: Pelanggan salah pesan / minta retur..."
                className="w-full p-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setTxToCancel(null);
                  setCancelReason('');
                }}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCancelTransaction}
                disabled={isCancelling}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/30 flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isCancelling ? 'Memproses...' : 'Ya, Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal from History */}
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
