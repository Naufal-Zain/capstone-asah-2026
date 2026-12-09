<<<<<<< HEAD
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Flame, LogOut, User, Wifi } from 'lucide-react';
=======
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from './ui/ConfirmProvider';
import { Loader2, LogOut, Settings, WifiOff } from 'lucide-react';
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
import api from '../api/client';

export default function Navbar({ activeTab, setActiveTab }) {
  const { user, logout, isAdmin } = useAuth();
<<<<<<< HEAD
  const [store, setStore] = useState({ store_name: 'Baso Aci Juara & Es Segar' });
  const [isLoggingOut, setIsLoggingOut] = useState(false);
=======
  const confirm = useConfirm();
  const [store, setStore] = useState({ store_name: 'Bacitul Terasku' });
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03

  useEffect(() => {
    api.get('/store/public')
      .then((res) => {
        if (res.data) setStore(res.data);
      })
      .catch(() => { });
  }, []);

<<<<<<< HEAD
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
=======
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleLogout = async () => {
    const confirmed = await confirm({
      title: 'Keluar dari sistem kasir?',
      message: 'Sesi Anda akan diakhiri dan Anda perlu login kembali untuk membuat transaksi baru.',
      confirmLabel: 'Ya, keluar',
      tone: 'danger',
    });

    if (!confirmed) return;

    setIsLoggingOut(true);
    await logout();
    setIsLoggingOut(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 px-3 pb-2 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-md sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
            <img
              src="/bacitul-logo.jpg"
              alt="Logo Bacitul Terasku"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold leading-tight text-gray-900">
              {store.store_name}
            </h1>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
              <span
                className={`flex items-center gap-1 font-medium ${
                  isOnline ? 'text-emerald-700' : 'text-red-700'
                }`}
                aria-live="polite"
              >
                {isOnline ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                )}
                {isOnline ? 'Online' : 'Offline'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[130px] sm:max-w-none">
                {user?.name} · {user?.role === 'admin' ? 'Admin' : 'Kasir'}
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
              </span>
            </div>
          </div>
        </div>

<<<<<<< HEAD
        {/* User Badge & Actions */}
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              onClick={() => setActiveTab('settings')}
              className={`hidden sm:inline-flex px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${activeTab === 'settings'
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
            >
              Pengaturan Toko
=======
        <div className="flex shrink-0 items-center gap-1.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              className={`hidden min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors sm:inline-flex ${
                activeTab === 'settings'
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              Pengaturan toko
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
            </button>
          )}

          <button
<<<<<<< HEAD
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 active:scale-95 transition-all rounded-lg border border-red-200"
            title="Keluar"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
=======
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            aria-label="Keluar dari sistem kasir"
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 text-xs font-medium text-gray-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
            title="Keluar"
          >
            {isLoggingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Keluar</span>
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
          </button>
        </div>
      </div>
    </header>
  );
}
