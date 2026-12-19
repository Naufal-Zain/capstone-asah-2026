import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/client';
import { useCart } from '../context/CartContext';
import { formatRupiah } from '../utils/formatters';
import { mediaUrl } from '../utils/media';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  CreditCard,
  Banknote,
  X,
  AlertCircle,
  Check,
  ChevronUp,
  Soup,
  GlassWater,
  PlusCircle,
  Cookie,
  Utensils,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import ReceiptModal from '../components/ReceiptModal';
import Modal from '../components/ui/Modal';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { useToast } from '../components/ui/ToastProvider';

export default function PosCashier() {
  const toast = useToast();
  const confirm = useConfirm();
  const {
    items: cartItems,
    addToCart,
    updateQuantity,
    updateNotes,
    clearCart,
    itemCount,
    total: cartTotal,
    orderNotes,
    setOrderNotes,
  } = useCart();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Cart drawer & Payment modal states
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash'); // 'cash' or 'qris'
  const [channelPenjualan, setChannelPenjualan] = useState('Offline'); // 'Offline', 'GoFood', 'WhatsApp'
  const [cashAmount, setCashAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Receipt Modal state
  const [completedTransaction, setCompletedTransaction] = useState(null);
  const [storeInfo, setStoreInfo] = useState(null);

  // Fetch products & categories
  const fetchData = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [catsRes, prodsRes] = await Promise.all([
        api.get('/categories'),
        api.get('/products'),
      ]);
      setCategories(catsRes.data || []);
      setProducts(prodsRes.data || []);
    } catch (err) {
      console.error(err);
      setLoadError(
        err.status === 401
          ? 'Sesi login berakhir. Silakan login kembali.'
          : 'Gagal memuat daftar menu. Periksa koneksi Anda lalu coba lagi.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filtered products
  const filteredProducts = useMemo(() => {
    return products.filter((prod) => {
      const matchCat =
        selectedCategory === 'all' || prod.category_id === Number(selectedCategory);
      const matchSearch =
        !searchQuery ||
        prod.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (prod.code && prod.code.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  // Quick cash presets calculation
  const quickCashOptions = useMemo(() => {
    const list = [cartTotal];
    const roundedUp10 = Math.ceil(cartTotal / 10000) * 10000;
    const roundedUp20 = Math.ceil(cartTotal / 20000) * 20000;
    const roundedUp50 = Math.ceil(cartTotal / 50000) * 50000;
    const roundedUp100 = Math.ceil(cartTotal / 100000) * 100000;

    [roundedUp10, roundedUp20, roundedUp50, roundedUp100, 50000, 100000, 200000].forEach(
      (val) => {
        if (val >= cartTotal && !list.includes(val)) {
          list.push(val);
        }
      }
    );
    return list.sort((a, b) => a - b).slice(0, 5);
  }, [cartTotal]);

  const numCashAmount = Number(cashAmount) || 0;
  const changeAmount = numCashAmount - cartTotal;
  const isCashSufficient = numCashAmount >= cartTotal;

  // Open Checkout Modal
  const handleOpenPayment = () => {
    if (cartItems.length === 0) return;
    setCashAmount(cartTotal.toString());
    setErrorMessage('');
    setIsPaymentOpen(true);
  };

  const handleClearCart = async () => {
    if (cartItems.length === 0) return;

    const confirmed = await confirm({
      title: 'Kosongkan keranjang?',
      message: `Seluruh ${itemCount} item pada pesanan ini akan dihapus. Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: 'Ya, kosongkan',
      tone: 'danger',
    });

    if (!confirmed) return;

    clearCart();
    setIsCartOpen(false);
    toast.info('Keranjang pesanan dikosongkan.');
  };

  // Submit Checkout
  const handleCheckout = async () => {
    if (isSubmitting) return;

    if (paymentMethod === 'cash' && !isCashSufficient) {
      setErrorMessage(
        `Uang diterima kurang sebesar ${formatRupiah(cartTotal - numCashAmount)}`
      );
      return;
    }

    if (paymentMethod === 'qris') {
      const confirmed = await confirm({
        title: 'Konfirmasi pembayaran QRIS',
        message: `Pastikan dana ${formatRupiah(cartTotal)} sudah benar-benar masuk ke rekening/e-wallet toko sebelum transaksi disimpan.`,
        confirmLabel: 'Ya, dana masuk',
      });

      if (!confirmed) return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const payload = {
        items: cartItems.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
          notes: item.notes || null,
        })),
        payment_method: paymentMethod,
        channel_penjualan: channelPenjualan,
        cash_amount: paymentMethod === 'cash' ? numCashAmount : cartTotal,
        notes: orderNotes || null,
      };

      const res = await api.post('/transactions', payload);

      setCompletedTransaction(res.data);
      setStoreInfo(res.store);
      clearCart();
      setIsPaymentOpen(false);
      setIsCartOpen(false);
    } catch (err) {
      setErrorMessage(err.message || 'Gagal memproses transaksi. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getCategoryIcon = (slug, className = 'h-3.5 w-3.5') => {
    const iconProps = { className, strokeWidth: 1.75, 'aria-hidden': true };
    switch (slug) {
      case 'baso-aci':
        return <Soup {...iconProps} />;
      // Database memakai slug `minuman`; `minuman-es` dipertahankan agar
      // kategori lama (bila masih ada di instalasi lain) tetap dapat ikon.
      case 'minuman':
      case 'minuman-es':
        return <GlassWater {...iconProps} />;
      case 'topping-ekstra':
        return <PlusCircle {...iconProps} />;
      case 'camilan':
        return <Cookie {...iconProps} />;
      default:
        return <Utensils {...iconProps} />;
    }
  };

  return (
    <div className="pb-28">
      {/* Search & categories */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 space-y-2 bg-slate-50/95 pb-2 backdrop-blur-xs">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Cari menu"
            enterKeyHint="search"
            placeholder="Cari menu, kode, atau minuman..."
            className="app-input pl-9 pr-9"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus kata kunci pencarian"
              className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5" role="group" aria-label="Filter kategori menu">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            aria-pressed={selectedCategory === 'all'}
            className={`app-chip ${selectedCategory === 'all' ? 'app-chip-active' : ''}`}
          >
            Semua menu
            <span className="app-num opacity-75">{products.length}</span>
          </button>
          {categories.map((cat) => {
            const isActive = selectedCategory === cat.id.toString();
            return (
              <button
                type="button"
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id.toString())}
                aria-pressed={isActive}
                className={`app-chip ${isActive ? 'app-chip-active' : ''}`}
              >
                {getCategoryIcon(cat.slug)}
                <span>{cat.name}</span>
                <span className="app-num opacity-75">{cat.products_count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Menu grid */}
      {loading ? (
        <div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-32 animate-pulse rounded-xl border border-gray-200 bg-white" />
            ))}
          </div>
          <p className="sr-only" role="status">Memuat daftar menu...</p>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-red-200 bg-white p-6 py-16 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-red-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-gray-900">Menu gagal dimuat</p>
          <p className="mx-auto mt-1 max-w-xs text-xs text-gray-500">{loadError}</p>
          <button
            type="button"
            onClick={fetchData}
            className="mt-4 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-6 py-16 text-center">
          <Soup className="mx-auto mb-2 h-8 w-8 text-gray-300" aria-hidden="true" />
          <p className="text-xs font-medium text-gray-700">Menu tidak ditemukan</p>
          <p className="mt-1 text-xs text-gray-500">
            Coba ubah kata kunci pencarian atau kategori
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {filteredProducts.map((product) => {
            const cartItem = cartItems.find((i) => i.product.id === product.id);
            const inCartQty = cartItem ? cartItem.quantity : 0;
            const isOutOfStock = !product.is_available;

            return (
              <div
                key={product.id}
                className={`relative flex flex-col justify-between overflow-hidden rounded-xl border bg-white transition-colors ${
                  isOutOfStock
                    ? 'border-gray-200 bg-gray-50/70'
                    : inCartQty > 0
                    ? 'border-amber-600'
                    : 'border-gray-200'
                }`}
              >
                <div className="relative h-28 w-full shrink-0 overflow-hidden border-b border-gray-100 bg-gray-100 sm:h-32">
                  <div className="grid h-full w-full place-items-center text-gray-300">
                    {getCategoryIcon(product.category?.slug, 'h-7 w-7')}
                  </div>
                  {product.image && (
                    <img
                      src={mediaUrl(product.image)}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className={`absolute inset-0 h-full w-full object-cover ${isOutOfStock ? 'opacity-60 grayscale' : ''}`}
                    />
                  )}

                  {isOutOfStock && (
                    <span className="absolute right-2 top-2 rounded bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700">
                      Habis
                    </span>
                  )}
                  {!isOutOfStock && inCartQty > 0 && (
                    <span className="app-num absolute right-2 top-2 grid h-5 min-w-5 place-items-center rounded bg-amber-700 px-1 text-xs font-semibold text-white">
                      {inCartQty}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-3">
                  <div className="mb-1 flex items-center justify-between gap-1 text-xs text-gray-500">
                    <span className="truncate">{product.category?.name}</span>
                    {product.code && <span className="app-num shrink-0 font-mono">{product.code}</span>}
                  </div>

                  <div className="mb-2">
                    <h4 className={`line-clamp-2 text-xs font-medium leading-snug text-gray-900 sm:text-sm ${isOutOfStock ? 'text-gray-500' : ''}`}>
                      {product.name}
                    </h4>
                    {product.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">
                        {product.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
                    <span className="app-num text-xs font-semibold text-amber-800 sm:text-sm">
                      {formatRupiah(product.price)}
                    </span>

                    {isOutOfStock ? (
                      <span className="rounded px-2 py-1 text-xs font-medium text-gray-400">
                        Habis
                      </span>
                    ) : inCartQty > 0 ? (
                      <div className="flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 p-0.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, inCartQty - 1)}
                          aria-label={`Kurangi jumlah ${product.name}`}
                          className="touch-target grid h-6 w-6 place-items-center rounded-md bg-white text-amber-800"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <span className="app-num w-4 text-center text-xs font-semibold text-amber-900" aria-live="polite">
                          {inCartQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart(product, 1)}
                          aria-label={`Tambah jumlah ${product.name}`}
                          className="touch-target grid h-6 w-6 place-items-center rounded-md bg-amber-700 text-white"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(product, 1)}
                        aria-label={`Tambah ${product.name} ke keranjang`}
                        className="touch-target grid h-8 w-8 place-items-center rounded-lg bg-amber-700 text-white transition-colors hover:bg-amber-800"
                        title="Tambah ke keranjang"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating cart bar */}
      {itemCount > 0 && !isCartOpen && (
        <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-3 right-3 z-30 md:left-1/2 md:max-w-md md:-translate-x-1/2">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label={`Lihat pesanan, ${itemCount} menu, total ${formatRupiah(cartTotal)}`}
            className="flex w-full items-center justify-between rounded-xl bg-gray-900 p-3.5 text-left text-white transition-colors hover:bg-gray-800"
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-white">
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-0.5 text-xs font-semibold text-white" aria-hidden="true">
                  {itemCount}
                </span>
              </div>
              <div>
                <p className="app-num text-xs text-gray-300">
                  {itemCount} menu dipesan
                </p>
                <p className="app-num text-sm font-semibold text-white">
                  {formatRupiah(cartTotal)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
              <span>Lihat pesanan</span>
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            </div>
          </button>
        </div>
      )}

      {/* Cart sheet */}
      <Modal
        open={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        labelledBy="cart-sheet-title"
        variant="sheet"
        panelClassName="mx-auto flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-lg"
      >
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-gray-400" aria-hidden="true" />
            <h3 id="cart-sheet-title" className="text-sm font-semibold text-gray-900">
              Keranjang pesanan
              <span className="app-num ml-1 text-gray-500">({itemCount})</span>
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearCart}
              className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kosongkan</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              aria-label="Tutup keranjang"
              className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {cartItems.map((item) => (
            <div key={item.product.id} className="space-y-2 border-b border-gray-100 pb-3 last:border-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-xs font-medium text-gray-900">
                    {item.product.name}
                  </h4>
                  <p className="app-num mt-0.5 text-xs text-gray-500">
                    {formatRupiah(item.product.price)}
                  </p>
                </div>
                <span className="app-num shrink-0 text-xs font-semibold text-gray-900">
                  {formatRupiah(item.product.price * item.quantity)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  placeholder="Catatan item, cth: level 3 pedas"
                  aria-label={`Catatan untuk ${item.product.name}`}
                  value={item.notes || ''}
                  onChange={(e) => updateNotes(item.product.id, e.target.value)}
                  className="app-input flex-1 text-xs"
                />

                <div className="flex shrink-0 items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                    aria-label={`Kurangi jumlah ${item.product.name}`}
                    className="touch-target grid h-7 w-7 place-items-center rounded-md bg-white text-gray-700"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <span className="app-num w-5 text-center text-xs font-semibold" aria-live="polite">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                    aria-label={`Tambah jumlah ${item.product.name}`}
                    className="touch-target grid h-7 w-7 place-items-center rounded-md bg-amber-700 text-white"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-gray-200 bg-gray-50 p-3">
          <label htmlFor="order-note" className="mb-1 block text-xs font-medium text-gray-600">
            Catatan pesanan (opsional)
          </label>
          <input
            id="order-note"
            type="text"
            placeholder="Cth: meja 4 / kuah dipisah"
            value={orderNotes}
            onChange={(e) => setOrderNotes(e.target.value)}
            className="app-input bg-white"
          />
        </div>

        <div className="space-y-3 border-t border-gray-200 bg-white p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="nota-rule flex items-center justify-between pt-1">
            <span className="text-xs font-medium text-gray-600">Total tagihan</span>
            <span className="app-num text-lg font-semibold text-gray-900">
              {formatRupiah(cartTotal)}
            </span>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              className="app-secondary min-h-11 px-4"
            >
              Tambah menu
            </button>
            <button
              type="button"
              onClick={handleOpenPayment}
              className="app-primary min-h-11 flex-1"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              <span>Bayar {formatRupiah(cartTotal)}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Payment modal */}
      <Modal
        open={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        labelledBy="payment-title"
        overlayClassName="z-[60]"
        panelClassName="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-lg"
      >
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 p-4">
          <div>
            <h3 id="payment-title" className="text-sm font-semibold text-gray-900">Pembayaran</h3>
            <p className="mt-0.5 text-xs text-gray-500">
              Pilih metode yang dipakai pelanggan
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsPaymentOpen(false)}
            aria-label="Tutup pembayaran"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto">
          <div className="border-b border-gray-200 bg-gray-50 p-4 text-center">
            <span className="text-xs font-medium text-gray-600">Total yang harus dibayar</span>
            <p className="app-num mt-1 text-2xl font-semibold text-gray-900">
              {formatRupiah(cartTotal)}
            </p>
          </div>

          <div className="space-y-4 p-4">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-gray-600">Channel penjualan</span>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Channel penjualan">
                {['Offline', 'GoFood', 'WhatsApp'].map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChannelPenjualan(ch)}
                    aria-pressed={channelPenjualan === ch}
                    className={`min-h-9 rounded-lg border px-2 text-xs font-semibold transition-colors ${
                      channelPenjualan === ch
                        ? 'border-amber-700 bg-amber-700 text-white'
                        : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-gray-600">Metode pembayaran</span>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1" role="group" aria-label="Metode pembayaran">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('cash');
                    setCashAmount(cartTotal.toString());
                  }}
                  aria-pressed={paymentMethod === 'cash'}
                  className={`flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-colors ${
                    paymentMethod === 'cash'
                      ? 'bg-white text-gray-900 shadow-2xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  <Banknote className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                  <span>Uang tunai</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('qris')}
                  aria-pressed={paymentMethod === 'qris'}
                  className={`flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-colors ${
                    paymentMethod === 'qris'
                      ? 'bg-white text-gray-900 shadow-2xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  <QrCode className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                  <span>QRIS statis</span>
                </button>
              </div>
            </div>

            {errorMessage && (
              <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {paymentMethod === 'cash' ? (
              <div className="space-y-3">
                <div>
                  <label htmlFor="cash-amount" className="mb-1 block text-xs font-semibold text-gray-700">
                    Nominal uang diterima (Rp)
                  </label>
                  <input
                    id="cash-amount"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1000"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                    aria-describedby="cash-change-summary"
                    placeholder="0"
                    className="app-input app-num text-base font-semibold"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-gray-600">Pilihan cepat</span>
                  <div className="flex flex-wrap gap-1.5">
                    {quickCashOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setCashAmount(opt.toString())}
                        aria-pressed={numCashAmount === opt}
                        className={`min-h-9 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                          numCashAmount === opt
                            ? 'border-amber-700 bg-amber-700 text-white'
                            : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {opt === cartTotal ? 'Uang pas' : formatRupiah(opt)}
                      </button>
                    ))}
                  </div>
                </div>

                <div id="cash-change-summary" className="space-y-1 rounded-lg border border-gray-200 bg-gray-50 p-3" aria-live="polite">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Uang diterima</span>
                    <span className="app-num font-medium text-gray-900">{formatRupiah(numCashAmount)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Total tagihan</span>
                    <span className="app-num font-medium text-gray-900">{formatRupiah(cartTotal)}</span>
                  </div>
                  <div className="nota-rule flex items-center justify-between pt-2">
                    <span className="text-xs font-semibold text-gray-700">
                      {changeAmount >= 0 ? 'Kembalian' : 'Kurang'}
                    </span>
                    <span className={`app-num text-base font-semibold ${changeAmount >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {formatRupiah(Math.abs(changeAmount))}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-950">
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  Instruksi kasir
                </p>
                <p>
                  1. Arahkan pelanggan scan <strong>QRIS fisik</strong> di toko dengan nominal{' '}
                  <strong className="app-num">{formatRupiah(cartTotal)}</strong>.
                </p>
                <p className="mt-1">
                  2. Periksa bukti transfer dan mutasi m-banking atau e-wallet toko.
                </p>
                <p className="mt-1">
                  3. Setelah dana dipastikan masuk, konfirmasi pembayaran di bawah.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={handleCheckout}
              disabled={isSubmitting || (paymentMethod === 'cash' && !isCashSufficient)}
              className="app-primary min-h-12 w-full"
            >
              {isSubmitting ? (
                <>
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                    aria-hidden="true"
                  />
                  <span>Memproses transaksi...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {paymentMethod === 'cash'
                      ? `Konfirmasi bayar tunai`
                      : `Konfirmasi QRIS lunas`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* Completed transaction receipt */}
      {completedTransaction && (
        <ReceiptModal
          transaction={completedTransaction}
          store={storeInfo}
          onClose={() => setCompletedTransaction(null)}
        />
      )}
    </div>
  );
}
