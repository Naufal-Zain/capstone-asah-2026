import React from 'react';
import { formatRupiah, formatDateTime } from '../utils/formatters';
import { Printer, CheckCircle, X, Share2 } from 'lucide-react';

export default function ReceiptModal({ transaction, store, onClose }) {
  if (!transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `Struk ${transaction.invoice_number}`,
        text: `Struk Pembelian ${store?.store_name || 'Baso Aci'} No: ${transaction.invoice_number} Total: ${formatRupiah(transaction.total_amount)}`,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(
        `STRUK PEMBELIAN ${store?.store_name || 'BASO ACI'}\nInvoice: ${transaction.invoice_number}\nTotal: ${formatRupiah(transaction.total_amount)}\nTerima kasih!`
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
              <span className="text-gray-500">No. Invoice:</span>
              <span className="font-semibold text-gray-900">{transaction.invoice_number}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Waktu:</span>
              <span>{formatDateTime(transaction.created_at)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Kasir:</span>
              <span>{transaction.user?.name || 'Kasir'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Metode:</span>
              <span className="uppercase font-medium text-amber-700">
                {transaction.payment_method === 'cash' ? 'Tunai (Cash)' : 'QRIS Statis (Manual)'}
              </span>
            </div>
          </div>

          {/* Items */}
          <div className="py-3 border-b border-dashed border-gray-300 space-y-2">
            {transaction.items?.map((item, idx) => (
              <div key={idx} className="space-y-0.5">
                <div className="flex justify-between font-medium text-gray-900">
                  <span className="truncate pr-2">{item.product_name}</span>
                  <span>{formatRupiah(item.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-gray-500">
                  <span>
                    {item.quantity} x {formatRupiah(item.price)}
                  </span>
                  {item.notes && <span className="italic text-gray-400">({item.notes})</span>}
                </div>
              </div>
            ))}
          </div>

          {/* Calculation */}
          <div className="py-2.5 border-b border-dashed border-gray-300 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-gray-500">Subtotal:</span>
              <span>{formatRupiah(transaction.subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-gray-900 pt-1">
              <span>TOTAL:</span>
              <span className="text-amber-700">{formatRupiah(transaction.total_amount)}</span>
            </div>

            {transaction.payment_method === 'cash' ? (
              <>
                <div className="flex justify-between pt-1">
                  <span className="text-gray-500">Bayar Tunai:</span>
                  <span>{formatRupiah(transaction.cash_amount)}</span>
                </div>
                <div className="flex justify-between font-semibold text-emerald-700">
                  <span>Kembalian:</span>
                  <span>{formatRupiah(transaction.change_amount)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between pt-1 text-emerald-700 font-medium">
                <span>Status QRIS:</span>
                <span>Lunas Terkonfirmasi</span>
              </div>
            )}

            {transaction.notes && (
              <div className="pt-2 text-[10px] text-gray-500 italic">
                Catatan: {transaction.notes}
              </div>
            )}
          </div>

          {/* Footer note */}
          <div className="pt-3 text-center text-[10px] text-gray-400">
            <p>{store?.receipt_footer || 'Terima kasih atas kunjungan Anda!'}</p>
            <p className="mt-1 text-[9px] text-gray-300">Aplikasi Kasir Baso Aci & Es Segar</p>
          </div>
        </div>

        {/* Buttons */}
        <div className="p-3 bg-gray-50 border-t border-gray-200 flex gap-2">
          <button
            onClick={handlePrint}
            className="flex-1 py-2.5 px-3 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-xl flex items-center justify-center gap-1.5 text-xs shadow-xs active:scale-95 transition-all"
          >
            <Printer className="w-4 h-4" />
            Cetak Struk
          </button>
          <button
            onClick={handleShare}
            className="p-2.5 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 rounded-xl flex items-center justify-center text-xs active:scale-95 transition-all"
            title="Bagikan Struk"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="py-2.5 px-4 bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium rounded-xl text-xs active:scale-95 transition-all"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
