import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/client';
import { useCart } from '../context/CartContext';
import { formatRupiah } from '../utils/formatters';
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
  FileText,
  Check,
  ChevronUp,
  ChevronDown,
  Soup,
  GlassWater,
  PlusCircle,
  Cookie,
  Utensils,
  QrCode,
} from 'lucide-react';
import ReceiptModal from '../components/ReceiptModal';

export default function PosCashier() {
  const {
    items: cartItems,
    addToCart,
    updateQuantity,
    updateNotes,
    removeFromCart,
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
    try {
      const [catsRes, prodsRes] = await Promise.all([
        api.get('/categories'),
        api.get('/products'),
      ]);
      setCategories(catsRes.data || []);
      setProducts(prodsRes.data || []);
    } catch (err) {
      console.error(err);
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

  // Submit Checkout
  const handleCheckout = async () => {
    if (isSubmitting) return;

    if (paymentMethod === 'cash' && !isCashSufficient) {
      setErrorMessage(
        `Uang diterima kurang sebesar ${formatRupiah(cartTotal - numCashAmount)}`
      );
      return;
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

  const getCategoryIcon = (slug) => {
    switch (slug) {
      case 'baso-aci':
        return <Soup className="w-4 h-4" />;
      case 'minuman-es':
        return <GlassWater className="w-4 h-4" />;
      case 'topping-ekstra':
        return <PlusCircle className="w-4 h-4" />;
      case 'camilan':
        return <Cookie className="w-4 h-4" />;
      default:
        return <Utensils className="w-4 h-4" />;
    }
  };

  return (
    <div className="pb-28">
      {/* Search Bar & Categories Horizontal Bar */}
      <div className="sticky top-[53px] z-20 bg-slate-50/95 backdrop-blur-xs pb-2 space-y-2">
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari menu baso aci, minuman, topping..."
            className="w-full pl-9 pr-9 py-2.5 text-xs bg-white rounded-2xl border border-gray-200 shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Categories Chips (Horizontal scrollable) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
              selectedCategory === 'all'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            Semua Menu ({products.length})
          </button>
          {categories.map((cat) => {
            const isActive = selectedCategory === cat.id.toString();
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id.toString())}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all ${
                  isActive
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {getCategoryIcon(cat.slug)}
                <span>{cat.name}</span>
                <span className="text-[10px] opacity-75">({cat.products_count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Menu Grid */}
      {loading ? (
        <div className="py-20 text-center text-xs text-gray-400">
          <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          Memuat daftar menu...
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="py-16 text-center text-gray-400 bg-white rounded-3xl border border-dashed border-gray-200 p-6">
          <Soup className="w-10 h-10 mx-auto text-gray-300 mb-2" />
          <p className="text-xs font-medium">Menu tidak ditemukan</p>
          <p className="text-[11px] text-gray-400 mt-1">
            Coba ubah kata kunci pencarian atau kategori
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {filteredProducts.map((product) => {
            const cartItem = cartItems.find((i) => i.product.id === product.id);
            const inCartQty = cartItem ? cartItem.quantity : 0;
            const isOutOfStock = !product.is_available;

            return (
              <div
                key={product.id}
                className={`bg-white rounded-2xl border p-3 flex flex-col justify-between transition-all relative ${
                  isOutOfStock
                    ? 'opacity-60 bg-gray-50 border-gray-200'
                    : inCartQty > 0
                    ? 'border-amber-400 ring-2 ring-amber-400/20 shadow-xs'
                    : 'border-gray-100 hover:border-gray-200 shadow-2xs'
                }`}
              >
                {/* Out of Stock Ribbon */}
                {isOutOfStock && (
                  <div className="absolute top-2 right-2 bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                    Habis
                  </div>
                )}

                {/* Category Pill */}
                <div className="flex items-center justify-between text-[10px] text-gray-400 mb-1">
                  <span>{product.category?.name}</span>
                  {product.code && <span className="font-mono">{product.code}</span>}
                </div>

                {/* Name & Desc */}
                <div className="mb-2">
                  <h4 className="font-bold text-xs sm:text-sm text-gray-900 leading-snug line-clamp-2">
                    {product.name}
                  </h4>
                  {product.description && (
                    <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-2">
                      {product.description}
                    </p>
                  )}
                </div>

                {/* Price & Add Button */}
                <div className="pt-2 border-t border-gray-50 flex items-center justify-between mt-auto">
                  <div>
                    <span className="font-extrabold text-xs sm:text-sm text-amber-700">
                      {formatRupiah(product.price)}
                    </span>
                  </div>

                  {/* Quantity Stepper or Add Button */}
                  {isOutOfStock ? (
                    <button
                      disabled
                      className="px-2 py-1 text-[10px] font-semibold text-gray-400 bg-gray-100 rounded-lg cursor-not-allowed"
                    >
                      Habis
                    </button>
                  ) : inCartQty > 0 ? (
                    <div className="flex items-center gap-1.5 bg-amber-50 rounded-xl p-1 border border-amber-200">
                      <button
                        onClick={() => updateQuantity(product.id, inCartQty - 1)}
                        className="w-6 h-6 rounded-lg bg-white text-amber-800 flex items-center justify-center font-bold shadow-2xs active:scale-90"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-4 text-center font-bold text-xs text-amber-900">
                        {inCartQty}
                      </span>
                      <button
                        onClick={() => addToCart(product, 1)}
                        className="w-6 h-6 rounded-lg bg-amber-600 text-white flex items-center justify-center font-bold shadow-2xs active:scale-90"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => addToCart(product, 1)}
                      className="w-7 h-7 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-90 text-white flex items-center justify-center shadow-xs transition-all"
                      title="Tambah ke Keranjang"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Bottom Cart Bar (Shows if items > 0) */}
      {itemCount > 0 && !isCartOpen && (
        <div className="fixed bottom-16 left-3 right-3 z-30 md:max-w-md md:left-1/2 md:-translate-x-1/2">
          <div
            onClick={() => setIsCartOpen(true)}
            className="bg-gray-900 text-white p-3.5 rounded-2xl shadow-xl flex items-center justify-between cursor-pointer active:scale-98 transition-all hover:bg-black"
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {itemCount}
                </span>
              </div>
              <div>
                <p className="text-[11px] text-gray-300">
                  {itemCount} Menu Dipesan
                </p>
                <p className="text-sm font-extrabold text-white">
                  {formatRupiah(cartTotal)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
              <span>Lihat Pesanan</span>
              <ChevronUp className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {/* Full Cart Drawer Sheet */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex flex-col justify-end">
          <div className="bg-white rounded-t-3xl max-h-[85vh] flex flex-col shadow-2xl max-w-lg mx-auto w-full animate-in slide-in-from-bottom duration-200">
            {/* Header */}
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-amber-600" />
                <h3 className="font-bold text-sm text-gray-900">
                  Keranjang Pesanan ({itemCount})
                </h3>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={clearCart}
                  className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Kosongkan</span>
                </button>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="p-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Item List */}
            <div className="p-4 overflow-y-auto flex-1 divide-y divide-gray-100 space-y-3">
              {cartItems.map((item) => (
                <div key={item.product.id} className="pt-3 first:pt-0 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-xs text-gray-900">
                        {item.product.name}
                      </h4>
                      <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
                        {formatRupiah(item.product.price)}
                      </p>
                    </div>
                    <span className="font-bold text-xs text-gray-900">
                      {formatRupiah(item.product.price * item.quantity)}
                    </span>
                  </div>

                  {/* Quantity Stepper & Per-item note input */}
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      placeholder="Catatan item (cth: Level 3 pedas)..."
                      value={item.notes || ''}
                      onChange={(e) => updateNotes(item.product.id, e.target.value)}
                      className="text-[11px] px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-lg flex-1 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />

                    <div className="flex items-center gap-1.5 shrink-0 bg-gray-50 border border-gray-200 rounded-lg p-0.5">
                      <button
                        onClick={() =>
                          updateQuantity(item.product.id, item.quantity - 1)
                        }
                        className="w-6 h-6 rounded-md bg-white text-gray-700 flex items-center justify-center shadow-2xs"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center font-bold text-xs">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() =>
                          updateQuantity(item.product.id, item.quantity + 1)
                        }
                        className="w-6 h-6 rounded-md bg-amber-600 text-white flex items-center justify-center shadow-2xs"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Note */}
            <div className="p-3 bg-gray-50 border-t border-gray-100">
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                Catatan Pesanan Keseluruhan (Opsional):
              </label>
              <input
                type="text"
                placeholder="Cth: Meja 4 / Dibungkus pisah kuah..."
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white border border-gray-200 rounded-xl focus:outline-hidden focus:ring-1 focus:ring-amber-500"
              />
            </div>

            {/* Total and Checkout CTA */}
            <div className="p-4 pb-6 bg-white border-t border-gray-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500 font-medium">
                  Total Tagihan:
                </span>
                <span className="text-lg font-black text-amber-700">
                  {formatRupiah(cartTotal)}
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="py-3 px-4 rounded-xl border border-gray-300 font-semibold text-xs text-gray-700 hover:bg-gray-50"
                >
                  Tambah Menu
                </button>
                <button
                  onClick={handleOpenPayment}
                  className="flex-1 py-3 px-4 bg-amber-600 hover:bg-amber-700 active:scale-98 text-white font-bold rounded-xl text-xs shadow-md shadow-amber-600/30 transition-all flex items-center justify-center gap-1.5"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Proses Pembayaran ({formatRupiah(cartTotal)})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal (Cash & QRIS) */}
      {isPaymentOpen && (
        <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-gray-900">Pembayaran Kasir</h3>
                <p className="text-[11px] text-gray-500">
                  Pilih metode pembayaran yang digunakan pelanggan
                </p>
              </div>
              <button
                onClick={() => setIsPaymentOpen(false)}
                className="p-1 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Total Tagihan Box */}
            <div className="bg-amber-50 p-4 text-center border-b border-amber-100">
              <span className="text-xs text-amber-800 font-medium">
                Total yang Harus Dibayar
              </span>
              <p className="text-2xl font-black text-amber-900 mt-0.5">
                {formatRupiah(cartTotal)}
              </p>
            </div>

            {/* Payment Method Tabs */}
            <div className="p-4 space-y-4">
              {/* Channel Penjualan */}
              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                  Channel Penjualan
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['Offline', 'GoFood', 'WhatsApp'].map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannelPenjualan(ch)}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition-all text-center ${
                        channelPenjualan === ch
                          ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                  Metode Pembayaran
                </label>
                <div className="grid grid-cols-2 gap-2 bg-gray-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('cash');
                    setCashAmount(cartTotal.toString());
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    paymentMethod === 'cash'
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  <span>Uang Tunai</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('qris')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    paymentMethod === 'qris'
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <QrCode className="w-4 h-4 text-blue-600" />
                  <span>QRIS Statis</span>
                </button>
              </div>
            </div>

              {/* Error Alert */}
              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Cash Section */}
              {paymentMethod === 'cash' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Nominal Uang Diterima (Rp)
                    </label>
                    <input
                      type="number"
                      value={cashAmount}
                      onChange={(e) => setCashAmount(e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-2.5 text-base font-bold bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900 font-mono"
                    />
                  </div>

                  {/* Quick Preset Buttons */}
                  <div>
                    <span className="block text-[10px] font-semibold text-gray-400 uppercase mb-1.5">
                      Pilihan Cepat Nominal:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {quickCashOptions.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setCashAmount(opt.toString())}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                            numCashAmount === opt
                              ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {opt === cartTotal ? 'Uang Pas' : formatRupiah(opt)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Change Calculation */}
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-500">Uang Diterima:</span>
                      <span className="font-semibold text-gray-900">
                        {formatRupiah(numCashAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-500">Total Tagihan:</span>
                      <span className="font-semibold text-gray-900">
                        {formatRupiah(cartTotal)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-gray-200 flex justify-between items-center">
                      <span className="text-xs font-bold text-gray-700">
                        {changeAmount >= 0 ? 'Kembalian:' : 'Kurang:'}
                      </span>
                      <span
                        className={`text-base font-black ${
                          changeAmount >= 0 ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {formatRupiah(Math.abs(changeAmount))}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                /* QRIS Statis Section */
                <div className="space-y-3 text-center">
                  <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-2xl flex flex-col items-center">
                    <div className="w-36 h-36 bg-white p-2 rounded-xl shadow-xs border border-gray-200 flex flex-col items-center justify-center">
                      <QrCode className="w-24 h-24 text-gray-800" />
                      <span className="text-[10px] font-bold text-gray-600 mt-1 uppercase">
                        QRIS TOKO STATIS
                      </span>
                    </div>
                    <p className="text-xs font-bold text-gray-800 mt-2">
                      Scan QRIS Kasir
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Nominal pembayaran:{' '}
                      <strong className="text-amber-800">
                        {formatRupiah(cartTotal)}
                      </strong>
                    </p>
                  </div>

                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-left text-[11px] text-amber-900 space-y-1">
                    <p className="font-bold flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      Instruksi Kasir:
                    </p>
                    <p>
                      1. Pelanggan melakukan scan QRIS dan memasukkan nominal{' '}
                      <strong>{formatRupiah(cartTotal)}</strong>.
                    </p>
                    <p>
                      2. Periksa saldo / notifikasi masuk pada aplikasi m-banking atau e-wallet toko Anda secara manual.
                    </p>
                    <p>
                      3. Jika dana sudah masuk, klik tombol <strong>Konfirmasi Lunas</strong> di bawah.
                    </p>
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="button"
                onClick={handleCheckout}
                disabled={isSubmitting || (paymentMethod === 'cash' && !isCashSufficient)}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold rounded-xl text-sm shadow-md shadow-emerald-600/30 active:scale-98 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>
                      {paymentMethod === 'cash'
                        ? `Konfirmasi Bayar Tunai (${formatRupiah(cartTotal)})`
                        : `Konfirmasi QRIS Lunas (${formatRupiah(cartTotal)})`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Completed Transaction Receipt Modal */}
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
