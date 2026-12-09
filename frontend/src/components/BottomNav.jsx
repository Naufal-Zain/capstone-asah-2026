import React from 'react';
import { Home, ShoppingBag, ReceiptText, BarChart3, UtensilsCrossed, Settings } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function BottomNav({ activeTab, setActiveTab }) {
  const { itemCount } = useCart();
  const { isAdmin } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Beranda', icon: Home },
    { id: 'pos', label: 'Kasir', icon: ShoppingBag, badge: itemCount },
    { id: 'transactions', label: 'Transaksi', icon: ReceiptText },
    ...(isAdmin ? [{ id: 'reports', label: 'Laporan', icon: BarChart3 }] : []),
    { id: 'products', label: 'Menu', icon: UtensilsCrossed },
    ...(isAdmin ? [{ id: 'settings', label: 'Toko', icon: Settings }] : []),
  ];

  return (
<<<<<<< HEAD
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-2 py-1.5 shadow-lg md:max-w-md md:left-1/2 md:-translate-x-1/2 md:rounded-t-2xl md:border-x">
      <div className="flex items-center justify-around">
=======
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white/95 px-2 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md md:left-1/2 md:max-w-md md:-translate-x-1/2 md:rounded-t-xl md:border-x"
    >
      <div className="flex items-center justify-around gap-0.5">
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
<<<<<<< HEAD
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 ${
                isActive
                  ? 'text-amber-600 font-semibold scale-105'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 bg-red-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center animate-bounce">
=======
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-label={
                item.badge > 0
                  ? `${item.label}, ${item.badge} item di keranjang`
                  : item.label
              }
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-12 min-w-11 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1 text-xs transition-colors ${
                isActive
                  ? 'bg-amber-50 font-semibold text-amber-900'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
              }`}
            >
              <div className="relative">
                <Icon
                  className="h-5 w-5"
                  strokeWidth={isActive ? 2 : 1.75}
                  aria-hidden="true"
                />
                {item.badge > 0 && (
                  <span
                    className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-0.5 text-xs font-semibold text-white"
                    aria-hidden="true"
                  >
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
<<<<<<< HEAD
              <span className="text-[11px] mt-0.5 tracking-tight">{item.label}</span>
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-0.5"></span>
              )}
=======
              <span className="leading-none">{item.label}</span>
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
            </button>
          );
        })}
      </div>
    </nav>
  );
}
