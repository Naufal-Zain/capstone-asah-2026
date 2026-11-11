import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Flame, LogOut, User, Wifi } from 'lucide-react';
import api from '../api/client';

export default function Navbar({ activeTab, setActiveTab }) {
  const { user, logout, isAdmin } = useAuth();
  const [store, setStore] = useState({ store_name: 'Baso Aci Juara & Es Segar' });
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    api.get('/store/public')
      .then((res) => {
        if (res.data) setStore(res.data);
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    if (window.confirm('Apakah Anda yakin ingin logout dari sistem kasir?')) {
      setIsLoggingOut(true);
      await logout();
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-amber-100 shadow-xs px-4 py-2.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-600 to-red-500 flex items-center justify-center text-white shadow-md shadow-red-200">
            <Flame className="w-5 h-5 fill-amber-100 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-sm sm:text-base text-gray-900 tracking-tight leading-tight line-clamp-1">
              {store.store_name}
            </h1>
            <div className="flex items-center gap-2 text-[11px] text-gray-500">
              <span className="flex items-center gap-1 text-emerald-600 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Online
              </span>
              <span>•</span>
              <span className="truncate max-w-[120px] sm:max-w-none">
                {user?.name} ({user?.role === 'admin' ? 'Admin' : 'Kasir'})
              </span>
            </div>
          </div>
        </div>

        {/* User Badge & Actions */}
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              onClick={() => setActiveTab('settings')}
              className={`hidden sm:inline-flex px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
                activeTab === 'settings'
                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                  : 'text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              Pengaturan Toko
            </button>
          )}

          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 active:scale-95 transition-all rounded-lg border border-red-200"
            title="Keluar"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
