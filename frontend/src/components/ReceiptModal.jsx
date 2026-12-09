import React from 'react';
import { formatRupiah, formatDateTime } from '../utils/formatters';
import { Printer, CheckCircle, X, Share2, XCircle } from 'lucide-react';
import Modal from './ui/Modal';
import { useToast } from './ui/ToastProvider';

export default function ReceiptModal({ transaction, store, onClose }) {
  const toast = useToast();

  if (!transaction) return null;

  const trxId = transaction.id_transaksi || transaction.invoice_number;
  const totalAmount = transaction.total_bayar_transaksi ?? transaction.total_amount;
  const isCancelled = transaction.payment_status === 'cancelled';
  const rawMethod = (transaction.metode_pembayaran || transaction.payment_method || 'Tunai').toLowerCase();
  const isCash = rawMethod === 'tunai' || rawMethod === 'cash';
  const paymentMethodLabel = transaction.metode_pembayaran || (isCash ? 'Tunai' : 'QRIS');

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    const summary = `STRUK PEMBELIAN ${store?.store_name || 'BACITUL TERASKU'}\nID Transaksi: ${trxId}\nTotal: ${formatRupiah(totalAmount)}\nTerima kasih!`;

    if (navigator.share) {
      try {
        await navigator.share({ title: `Struk ${trxId}`, text: summary });
      } catch {
        // User cancelled share - no action needed.
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(summary);
      toast.success('Ringkasan struk disalin ke clipboard.');
    } catch {
      toast.error('Gagal menyalin struk. Silakan cetak atau screenshot struk ini.');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      labelledBy="receipt-title"
      panelClassName="flex max-h-[90dvh] w-full max-w-sm flex-col overflow-hidden rounded-2xl bg-white shadow-lg"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 bg-gray-900 px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          {isCancelled ? (
            <XCircle className="h-5 w-5 text-red-300" aria-hidden="true" />
          ) : (
            <CheckCircle className="h-5 w-5 text-emerald-300" aria-hidden="true" />
          )}
          <h2 id="receipt-title" className="text-sm font-semibold">
            {isCancelled ? 'Transaksi dibatalkan' : 'Pembayaran berhasil'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup struk"
          className="grid h-9 w-9 place-items-center rounded-lg text-gray-300 transition-colors hover:bg-white/10"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Receipt paper */}
      <div className="relative flex-1 overflow-y-auto p-4 font-mono text-xs text-gray-800" id="printable-receipt">
        <div className="border-b border-dashed border-gray-300 pb-3 text-center">
          <h3 className="text-base font-semibold uppercase tracking-wide text-gray-900">
            {store?.store_name || 'Bacitul Terasku'}
          </h3>
          <p className="mt-0.5 text-xs text-gray-500">{store?.address || 'Bandung'}</p>
          <p className="text-xs text-gray-500">Telp: {store?.phone || '-'}</p>
        </div>

        {isCancelled && (
          <div className="mt-2.5 rounded-md border border-red-200 bg-red-50 py-1.5 text-center text-xs font-semibold text-red-700">
            Transaksi dibatalkan
          </div>
        )}

        <div className="space-y-1 border-b border-dashed border-gray-300 py-2.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-gray-500">ID transaksi</span>
            <span className="font-semibold text-gray-900">{trxId}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-500">Waktu order</span>
            <span>
              {transaction.tanggal_order && transaction.jam_order
                ? `${transaction.tanggal_order} ${transaction.jam_order}`
                : formatDateTime(transaction.created_at)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-500">Channel</span>
            <span className="font-medium text-gray-900">{transaction.channel_penjualan || 'Offline'}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-500">Kasir</span>
            <span>{transaction.user?.name || 'Kasir'}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-500">Metode</span>
            <span className={`font-medium uppercase ${isCancelled ? 'text-red-700' : 'text-gray-900'}`}>
              {paymentMethodLabel}
            </span>
          </div>
          {isCancelled && transaction.cancel_reason && (
            <div className="flex justify-between gap-3 text-red-700">
              <span>Alasan batal</span>
              <span className="text-right">{transaction.cancel_reason}</span>
            </div>
          )}
          {transaction.notes && (
            <div className="flex justify-between gap-3 text-gray-500">
              <span>Catatan</span>
              <span className="text-right">{transaction.notes}</span>
            </div>
          )}
        </div>

        {/* Items */}
        <div className="space-y-2 border-b border-dashed border-gray-300 py-2.5">
          {transaction.items && transaction.items.length > 0 ? (
            transaction.items.map((item, idx) => {
              const topping = item.nama_topping && item.nama_topping !== 'Tidak Ada'
                ? ` + ${item.nama_topping} (${item.quantity_topping}x)`
                : '';
              const prodName = (item.nama_produk || item.product_name) + topping;
              const qty = item.quantity_produk || item.quantity;
              const unitPrice = item.harga_satuan_produk || item.price;
              const itemTotal = item.total_harga_item ?? item.subtotal;

              return (
                <div key={idx} className="space-y-0.5">
                  <div className="flex justify-between gap-2 font-medium">
                    <span className="text-gray-900">{prodName}</span>
                    <span className="app-num">{formatRupiah(itemTotal)}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-xs text-gray-500">
                    <span className="app-num">
                      {qty} x {formatRupiah(unitPrice)}
                    </span>
                    {item.notes && !topping && <span>({item.notes})</span>}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex justify-between gap-2 font-medium">
              <span className="text-gray-900">Total transaksi</span>
              <span className="app-num">{formatRupiah(totalAmount)}</span>
            </div>
          )}
        </div>

        {/* Totals */}
        <div className="space-y-1.5 pt-2.5 text-xs">
          <div className="flex justify-between gap-2 text-sm font-semibold text-gray-900">
            <span>TOTAL</span>
            <span className="app-num">{formatRupiah(totalAmount)}</span>
          </div>
          {isCash && !isCancelled && (
            <>
              <div className="flex justify-between gap-2 text-gray-600">
                <span>Uang diterima</span>
                <span className="app-num">{formatRupiah(transaction.cash_amount)}</span>
              </div>
              <div className="flex justify-between gap-2 text-gray-600">
                <span>Kembalian</span>
                <span className="app-num">{formatRupiah(transaction.change_amount)}</span>
              </div>
            </>
          )}
        </div>

        <div className="mt-4 border-t border-dashed border-gray-300 pt-3 text-center text-xs text-gray-500">
          <p>{store?.receipt_footer || 'Terima kasih atas kunjungan Anda'}</p>
          <p className="mt-0.5 font-sans text-xs text-gray-400">
            Dicetak dari kasir Bacitul Terasku
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2 border-t border-gray-200 bg-gray-50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={handleShare}
          className="app-secondary min-h-11 flex-1"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Bagikan</span>
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="app-primary min-h-11 flex-1 text-xs"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cetak struk</span>
        </button>
      </div>
    </Modal>
  );
}
