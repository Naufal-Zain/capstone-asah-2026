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
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white/95 px-2 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md md:left-1/2 md:max-w-md md:-translate-x-1/2 md:rounded-t-xl md:border-x"
    >
      <div className="flex items-center justify-around gap-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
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
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span className="leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
