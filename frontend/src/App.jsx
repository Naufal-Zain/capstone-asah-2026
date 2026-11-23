import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import PosCashier from './pages/PosCashier';
import Transactions from './pages/Transactions';
import Reports from './pages/Reports';
import Products from './pages/Products';
import Settings from './pages/Settings';
import Navbar from './components/Navbar';
import BottomNav from './components/BottomNav';
import AiAssistantWidget from './components/AiAssistantWidget';

function MainLayout() {
  const { user, loading, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('pos'); // Default to POS for quick cashier usage

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 border-3 border-amber-600 border-t-transparent rounded-full animate-spin mb-3"></div>
        <p className="text-xs font-semibold text-gray-500">Memeriksa sesi login kasir...</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-gray-900 flex flex-col antialiased">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3">
        {activeTab === 'dashboard' && <Dashboard setActiveTab={setActiveTab} />}
        {activeTab === 'pos' && <PosCashier />}
        {activeTab === 'transactions' && <Transactions />}
        {activeTab === 'reports' && <Reports />}
        {activeTab === 'products' && <Products />}
        {activeTab === 'settings' && isAdmin && <Settings />}
      </main>

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
      
      {/* AI Assistant Widget - floating di semua halaman */}
      <AiAssistantWidget />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <MainLayout />
      </CartProvider>
    </AuthProvider>
  );
}
