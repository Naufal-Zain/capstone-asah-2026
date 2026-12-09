import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
<<<<<<< HEAD
import { Flame, Lock, Mail, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';
=======
import { Lock, Mail, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('kasir@basoaci.com');
  const [password, setPassword] = useState('kasir123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Login gagal. Periksa kembali email dan kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoAccount = (role) => {
    if (role === 'admin') {
      setEmail('admin@basoaci.com');
      setPassword('admin123');
    } else {
      setEmail('kasir@basoaci.com');
      setPassword('kasir123');
    }
    setError('');
  };

  return (
<<<<<<< HEAD
    <div className="min-h-screen bg-gradient-to-b from-amber-500/10 via-orange-50/50 to-white flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        {/* Logo and Brand */}
        <div className="text-center">
          <div className="inline-flex w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-600 to-red-500 items-center justify-center text-white shadow-xl shadow-amber-500/20 mb-3">
            <Flame className="w-9 h-9 fill-amber-100 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            BACITUL TERASKU
          </h1>
          <p className="mt-1 text-xs text-gray-500">
            Aplikasi Kasir Mobile-First & Pencatatan Penjualan
          </p>
        </div>

        {/* Card */}
        <div className="mt-6 bg-white py-6 px-5 sm:px-8 rounded-3xl shadow-xl shadow-amber-900/5 border border-amber-100">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
=======
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-md flex-col justify-center">
        <div className="mb-6 flex items-center gap-3">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-white">
            <img
              src="/bacitul-logo.jpg"
              alt="Logo Bacitul Terasku"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-gray-500">Kasir &amp; catatan penjualan</p>
            <h1 className="app-display truncate text-3xl leading-tight text-gray-900">
              Bacitul Terasku
            </h1>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6">
          <p className="mb-4 text-xs leading-relaxed text-gray-500">
            Masuk untuk membuka kasir dan mencatat transaksi hari ini.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" aria-hidden="true" />
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
<<<<<<< HEAD
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Alamat Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
=======
              <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-gray-700">
                Alamat email
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <input
                  id="login-email"
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
<<<<<<< HEAD
                  placeholder="nama@basoaci.com"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all text-gray-900"
=======
                  autoComplete="username"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={Boolean(error)}
                  placeholder="nama@toko.com"
                  className="app-input pl-9"
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
                />
              </div>
            </div>

            <div>
<<<<<<< HEAD
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Kata Sandi
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
=======
              <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-gray-700">
                Kata sandi
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </div>
                <input
                  id="login-password"
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
<<<<<<< HEAD
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all text-gray-900"
=======
                  autoComplete="current-password"
                  aria-invalid={Boolean(error)}
                  placeholder="Kata sandi"
                  className="app-input pl-9"
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
                />
              </div>
            </div>

<<<<<<< HEAD
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-semibold rounded-xl text-sm shadow-md shadow-amber-600/30 active:scale-98 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>Masuk Kasir</span>
                  <ArrowRight className="w-4 h-4" />
=======
            <button type="submit" disabled={loading} className="app-primary mt-1 w-full">
              {loading ? (
                <>
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                    aria-hidden="true"
                  />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <span>Masuk kasir</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
                </>
              )}
            </button>
          </form>

<<<<<<< HEAD
          {/* Quick Demo Switcher */}
          <div className="mt-6 pt-5 border-t border-gray-100">
            <p className="text-[11px] text-gray-500 text-center font-medium mb-2.5">
              Pilihan Akun Demo (Klik untuk mengisi cepat):
=======
          <div className="nota-rule mt-5 pt-4">
            <p className="mb-2 text-xs font-medium text-gray-500">
              Akun demo, klik untuk mengisi
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDemoAccount('cashier')}
<<<<<<< HEAD
                className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                  email === 'kasir@basoaci.com'
                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 text-amber-600" />
=======
                aria-pressed={email === 'kasir@basoaci.com'}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  email === 'kasir@basoaci.com'
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5 text-gray-500" aria-hidden="true" />
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
                <span>Kasir</span>
              </button>
              <button
                type="button"
                onClick={() => setDemoAccount('admin')}
<<<<<<< HEAD
                className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                  email === 'admin@basoaci.com'
                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>Admin (Owner)</span>
=======
                aria-pressed={email === 'admin@basoaci.com'}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  email === 'admin@basoaci.com'
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-gray-500" aria-hidden="true" />
                <span>Admin</span>
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
              </button>
            </div>
          </div>
        </div>

<<<<<<< HEAD
        <p className="mt-6 text-center text-[11px] text-gray-400">
          Waktu Server: WIB (Asia/Jakarta) • MySQL Database Protected
=======
        <p className="mt-5 text-center text-xs text-gray-400">
          Zona waktu WIB · Aplikasi kasir mobile-first
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
        </p>
      </div>
    </div>
  );
}
