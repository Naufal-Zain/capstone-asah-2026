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
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-2 py-1.5 shadow-lg md:max-w-md md:left-1/2 md:-translate-x-1/2 md:rounded-t-2xl md:border-x">
      <div className="flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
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
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] mt-0.5 tracking-tight">{item.label}</span>
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-0.5"></span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
