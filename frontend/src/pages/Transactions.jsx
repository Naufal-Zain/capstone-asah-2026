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
  AlertTriangle,
  X,
  CreditCard,
  Banknote,
} from 'lucide-react';
import ReceiptModal from '../components/ReceiptModal';

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modals
  const [selectedTx, setSelectedTx] = useState(null);
  const [receiptTx, setReceiptTx] = useState(null);
  const [storeInfo, setStoreInfo] = useState(null);

  // Cancel transaction modal state
  const [txToCancel, setTxToCancel] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const res = await api.get('/transactions', {
        search,
        payment_status: paymentStatus,
        payment_method: paymentMethod,
        start_date: startDate,
        end_date: endDate,
      });
      setTransactions(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [paymentStatus, paymentMethod, startDate, endDate]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchTransactions();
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

  const handleOpenReceipt = (tx) => {
    setReceiptTx(tx);
  };

  const handleCancelTransaction = async () => {
    if (!cancelReason.trim()) {
      setCancelError('Alasan pembatalan wajib diisi.');
      return;
    }
    setIsCancelling(true);
    setCancelError('');
    try {
      const res = await api.post(`/transactions/${txToCancel.id}/cancel`, {
        reason: cancelReason,
      });

      // Update local state
      setTransactions((prev) =>
        prev.map((t) => (t.id === txToCancel.id ? res.data : t))
      );
      if (selectedTx && selectedTx.id === txToCancel.id) {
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

  return (
    <div className="space-y-4 pb-28">
      {/* Header & Search */}
      <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-gray-900">Riwayat Transaksi</h2>

        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor invoice (cth: TR-20261024-0001)..."
            className="w-full pl-9 pr-9 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900 font-mono"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                fetchTransactions();
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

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
              <option value="cash">Tunai (Cash)</option>
              <option value="qris">QRIS Statis</option>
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
          {transactions.map((tx) => (
            <div
              key={tx.id}
              className={`bg-white rounded-2xl p-3.5 border shadow-2xs transition-all ${
                tx.payment_status === 'cancelled'
                  ? 'border-red-200 bg-red-50/20'
                  : 'border-gray-100 hover:border-gray-200'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-900 font-mono">
                      {tx.invoice_number}
                    </span>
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
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {formatDateTime(tx.created_at)} • Kasir: {tx.user?.name}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-black text-gray-900">
                    {formatRupiah(tx.total_amount)}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-gray-600 uppercase mt-0.5">
                    {tx.payment_method === 'cash' ? (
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

              {/* Items summary */}
              <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-[11px]">
                <span className="text-gray-500 line-clamp-1 max-w-[220px]">
                  {tx.items?.map((i) => `${i.quantity}x ${i.product_name}`).join(', ')}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenDetail(tx.id)}
                    className="text-amber-700 font-semibold hover:underline flex items-center gap-0.5"
                  >
                    <span>Detail</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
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
                  Detail Transaksi #{selectedTx.invoice_number}
                </h3>
                <span className="text-[11px] text-gray-400">
                  {formatDateTime(selectedTx.created_at)}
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
                    Metode: {selectedTx.payment_method === 'cash' ? 'Tunai (Cash)' : 'QRIS Statis'}
                  </p>
                </div>
                <span className="font-black text-sm">
                  {formatRupiah(selectedTx.total_amount)}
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
                {selectedTx.items?.map((item) => (
                  <div key={item.id} className="pt-2 first:pt-0 flex justify-between">
                    <div>
                      <p className="font-semibold text-gray-900">{item.product_name}</p>
                      <p className="text-[11px] text-gray-500">
                        {item.quantity} x {formatRupiah(item.price)}
                        {item.notes && <span className="italic"> ({item.notes})</span>}
                      </p>
                    </div>
                    <span className="font-bold text-gray-900">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Payment Details */}
              <div className="bg-gray-50 rounded-2xl p-3 space-y-1.5 text-gray-700">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatRupiah(selectedTx.subtotal)}</span>
                </div>
                <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-gray-200">
                  <span>Total Tagihan:</span>
                  <span className="text-amber-800">{formatRupiah(selectedTx.total_amount)}</span>
                </div>
                {selectedTx.payment_method === 'cash' ? (
                  <>
                    <div className="flex justify-between text-gray-500">
                      <span>Uang Tunai Diterima:</span>
                      <span>{formatRupiah(selectedTx.cash_amount)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Kembalian:</span>
                      <span>{formatRupiah(selectedTx.change_amount)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-blue-700">
                    <span>Dikonfirmasi QRIS:</span>
                    <span>{formatDateTime(selectedTx.qris_confirmed_at)}</span>
                  </div>
                )}
                {selectedTx.notes && (
                  <div className="pt-2 text-[10px] text-gray-500 italic">
                    Catatan Order: {selectedTx.notes}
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
              Anda akan membatalkan invoice{' '}
              <strong className="font-mono text-gray-900">{txToCancel.invoice_number}</strong>{' '}
              sebesar <strong>{formatRupiah(txToCancel.total_amount)}</strong>. Transaksi ini akan dikeluarkan dari omzet toko.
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
                placeholder="Cth: Pelanggan salah pesan / minta retur sebelum dibuatkan..."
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
