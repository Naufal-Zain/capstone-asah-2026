import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './components/ui/ToastProvider';
import { ConfirmProvider } from './components/ui/ConfirmProvider';
import ErrorBoundary from './components/ErrorBoundary';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import PosCashier from './pages/PosCashier';
import Transactions from './pages/Transactions';
import Reports from './pages/Reports';
import Products from './pages/Products';
import Settings from './pages/Settings';
import Complaints from './pages/Complaints';
import Navbar from './components/Navbar';
import BottomNav from './components/BottomNav';
import AiChatWidget from './components/AiChatWidget';

const TABS = {
  dashboard: 'Beranda',
  pos: 'Kasir',
  transactions: 'Riwayat Transaksi',
  reports: 'Laporan',
  products: 'Manajemen Menu',
  complaints: 'Keluhan Kasir',
  settings: 'Pengaturan Toko',
};

const DEFAULT_TAB = 'pos';

function readTabFromHash() {
  const tab = window.location.hash.replace(/^#\/?/, '');
  return Object.prototype.hasOwnProperty.call(TABS, tab) ? tab : DEFAULT_TAB;
}

function MainLayout() {
  const { user, loading, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState(readTabFromHash);

  const navigate = useCallback((tab) => {
    if (!Object.prototype.hasOwnProperty.call(TABS, tab)) return;
    setActiveTab(tab);
    if (window.location.hash !== `#${tab}`) {
      window.location.hash = tab;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handleHashChange = () => setActiveTab(readTabFromHash());
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (!user) return;

    // Admin-only pages must not stay open for cashier accounts.
    if (!isAdmin && (activeTab === 'reports' || activeTab === 'settings' || activeTab === 'complaints')) {
      navigate(DEFAULT_TAB);
      return;
    }

    document.title = `${TABS[activeTab] || 'Kasir'} • Bacitul Terasku`;
  }, [activeTab, isAdmin, user, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 p-4">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-700 border-t-transparent" />
        <p className="text-xs font-medium text-gray-500">Memeriksa sesi login kasir...</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-gray-900 flex flex-col antialiased">
      <Navbar activeTab={activeTab} setActiveTab={navigate} />

      <main
        id="main-content"
        className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3"
      >
        {activeTab === 'dashboard' && <Dashboard setActiveTab={navigate} />}
        {activeTab === 'pos' && <PosCashier />}
        {activeTab === 'transactions' && <Transactions />}
        {activeTab === 'reports' && isAdmin && <Reports />}
        {activeTab === 'products' && <Products />}
        {activeTab === 'complaints' && isAdmin && <Complaints />}
        {activeTab === 'settings' && isAdmin && <Settings />}
      </main>

      <AiChatWidget />
      <BottomNav activeTab={activeTab} setActiveTab={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AuthProvider>
          <CartProvider>
            <ErrorBoundary>
              <MainLayout />
            </ErrorBoundary>
          </CartProvider>
        </AuthProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
