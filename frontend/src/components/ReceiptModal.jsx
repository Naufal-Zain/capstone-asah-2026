import React from 'react';
import { formatRupiah, formatDateTime } from '../utils/formatters';
import { Printer, CheckCircle, X, Share2 } from 'lucide-react';

export default function ReceiptModal({ transaction, store, onClose }) {
  if (!transaction) return null;

  const trxId = transaction.id_transaksi || transaction.invoice_number;
  const totalAmount = transaction.total_bayar_transaksi ?? transaction.total_amount;
  const paymentMethodLabel = transaction.metode_pembayaran || (transaction.payment_method === 'cash' ? 'Tunai' : 'QRIS');

  const handlePrint = () => {
    window.print();
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `Struk ${trxId}`,
        text: `Struk Pembelian ${store?.store_name || 'Baso Aci'} No: ${trxId} Total: ${formatRupiah(totalAmount)}`,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(
        `STRUK PEMBELIAN ${store?.store_name || 'BASO ACI'}\nID Transaksi: ${trxId}\nTotal: ${formatRupiah(totalAmount)}\nTerima kasih!`
      );
      alert('Teks ringkasan struk telah disalin ke clipboard!');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header Bar */}
        <div className="bg-amber-500 text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-amber-100" />
            <span className="font-bold text-sm">Pembayaran Berhasil!</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-amber-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Receipt Paper */}
        <div className="p-4 overflow-y-auto flex-1 font-mono text-xs text-gray-800" id="printable-receipt">
          <div className="text-center pb-3 border-b border-dashed border-gray-300">
            <h2 className="font-bold text-base text-gray-900 tracking-wider uppercase">
              {store?.store_name || 'Baso Aci Juara & Es Segar'}
            </h2>
            <p className="text-gray-500 text-[11px] mt-0.5">{store?.address || 'Bandung'}</p>
            <p className="text-gray-500 text-[11px]">Telp: {store?.phone || '-'}</p>
          </div>

          <div className="py-2.5 border-b border-dashed border-gray-300 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-gray-500">ID Transaksi:</span>
              <span className="font-bold text-gray-900">{trxId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Waktu Order:</span>
              <span>
                {transaction.tanggal_order && transaction.jam_order
                  ? `${transaction.tanggal_order} ${transaction.jam_order}`
                  : formatDateTime(transaction.created_at)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Channel:</span>
              <span className="font-semibold text-gray-900">{transaction.channel_penjualan || 'Offline'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Kasir:</span>
              <span>{transaction.user?.name || 'Kasir'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Metode:</span>
              <span className="uppercase font-medium text-amber-700">
                {paymentMethodLabel}
              </span>
            </div>
            {transaction.notes && (
              <div className="flex justify-between text-gray-500 italic">
                <span>Catatan:</span>
                <span>{transaction.notes}</span>
              </div>
            )}
          </div>

          {/* Items */}
          <div className="py-2.5 border-b border-dashed border-gray-300 space-y-2">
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
                    <div className="flex justify-between font-medium">
                      <span className="text-gray-900">{prodName}</span>
                      <span>{formatRupiah(itemTotal)}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-gray-500">
                      <span>
                        {qty} x {formatRupiah(unitPrice)}
                      </span>
                      {item.notes && !topping && <span className="italic">({item.notes})</span>}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex justify-between font-medium">
                <span className="text-gray-900">Total Transaksi Header</span>
                <span>{formatRupiah(totalAmount)}</span>
              </div>
            )}
          </div>

          {/* Totals */}
          <div className="pt-2.5 space-y-1.5 text-xs">
            <div className="flex justify-between font-bold text-gray-900 text-sm">
              <span>TOTAL</span>
              <span>{formatRupiah(totalAmount)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Uang Diterima</span>
              <span>{formatRupiah(transaction.cash_amount)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Kembalian</span>
              <span>{formatRupiah(transaction.change_amount)}</span>
            </div>
          </div>

          {/* Footer Note */}
          <div className="mt-4 pt-3 border-t border-dashed border-gray-300 text-center text-[10px] text-gray-400">
            <p>{store?.receipt_footer || 'Terima kasih atas kunjungan Anda!'}</p>
            <p className="mt-0.5 font-sans text-[9px] text-gray-300">
              Aplikasi Kasir Baso Aci & Minuman
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-3 bg-gray-50 border-t border-gray-100 flex gap-2">
          <button
            onClick={handleShare}
            className="flex-1 py-2 px-3 border border-gray-300 bg-white text-gray-700 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-gray-50 active:scale-98 transition-all"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Bagikan</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex-1 py-2 px-3 bg-amber-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-amber-700 active:scale-98 transition-all shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Struk</span>
          </button>
        </div>
      </div>
    </div>
  );
}
