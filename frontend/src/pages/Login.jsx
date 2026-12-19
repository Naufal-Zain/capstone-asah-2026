import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Lock, Mail, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedRole, setSelectedRole] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    // Validasi role jika dipilih
    if (selectedRole === 'cashier' && email !== 'kasir@basoaci.com') {
      setError('Gunakan email kasir untuk login sebagai Kasir');
      return;
    }
    if (selectedRole === 'admin' && email !== 'admin@basoaci.com') {
      setError('Gunakan email admin untuk login sebagai Admin');
      return;
    }
    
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
    setSelectedRole(role);
    setError('');
  };

  return (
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
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-gray-700">
                Alamat email
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="username"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={Boolean(error)}
                  className="app-input pl-9"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-gray-700">
                Kata sandi
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </div>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  aria-invalid={Boolean(error)}
                  className="app-input pl-9"
                />
              </div>
            </div>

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
                </>
              )}
            </button>
          </form>

          <div className="nota-rule mt-5 pt-4">
            <p className="mb-2 text-xs font-medium text-gray-500">
              Akun demo, klik untuk mengisi
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDemoAccount('cashier')}
                aria-pressed={selectedRole === 'cashier'}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  selectedRole === 'cashier'
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5 text-gray-500" aria-hidden="true" />
                <span>Kasir</span>
              </button>
              <button
                type="button"
                onClick={() => setDemoAccount('admin')}
                aria-pressed={selectedRole === 'admin'}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  selectedRole === 'admin'
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-gray-500" aria-hidden="true" />
                <span>Admin</span>
              </button>
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-gray-400">
          Zona waktu WIB · Aplikasi kasir mobile-first
        </p>
      </div>
    </div>
  );
}
