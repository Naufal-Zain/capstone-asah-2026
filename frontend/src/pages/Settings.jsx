import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Store, Phone, MapPin, MessageSquare, Check, Save, Users, KeyRound, X, Eye, EyeOff } from 'lucide-react';

export default function Settings() {
  const [storeData, setStoreData] = useState({
    store_name: '',
    address: '',
    phone: '',
    receipt_footer: '',
  });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Reset password modal state
  const [resetUser, setResetUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState('');
  const [userSuccessMessage, setUserSuccessMessage] = useState('');

  useEffect(() => {
    Promise.all([api.get('/settings'), api.get('/users')])
      .then(([settingsRes, usersRes]) => {
        if (settingsRes.data) setStoreData(settingsRes.data);
        if (usersRes.data) setUsers(usersRes.data);
      })
      .catch((err) => {
        setErrorMessage('Gagal memuat pengaturan toko: ' + err.message);
      })
      .finally(() => setLoading(false));
  }, []);

  const openResetModal = (user) => {
    setResetUser(user);
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setResetError('');
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError('');

    if (newPassword.length < 6) {
      setResetError('Password baru minimal 6 karakter.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setResetError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setResetting(true);
    try {
      const res = await api.post(`/users/${resetUser.id}/reset-password`, {
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setUserSuccessMessage(res.message || `Password untuk ${resetUser.name} berhasil direset.`);
      setResetUser(null);
    } catch (err) {
      setResetError(err.message || 'Gagal mereset password.');
    } finally {
      setResetting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMessage('');
    setErrorMessage('');

    try {
      const res = await api.put('/settings', storeData);
      setSuccessMessage('Pengaturan toko berhasil disimpan!');
      if (res.data) setStoreData(res.data);
    } catch (err) {
      setErrorMessage(err.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-xs text-gray-400">
        <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
        Memuat pengaturan...
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-28 max-w-lg mx-auto">
      <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-gray-900">Pengaturan Informasi Toko</h2>
          <p className="text-[11px] text-gray-500">
            Informasi ini akan muncul pada header dan footer struk pembayaran digital
          </p>
        </div>

        {successMessage && (
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 text-amber-600" />
              Nama Toko / Outlet
            </label>
            <input
              type="text"
              required
              value={storeData.store_name}
              onChange={(e) =>
                setStoreData({ ...storeData, store_name: e.target.value })
              }
              className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-600" />
              Alamat Toko
            </label>
            <textarea
              rows="2"
              value={storeData.address || ''}
              onChange={(e) =>
                setStoreData({ ...storeData, address: e.target.value })
              }
              placeholder="Jl. Merdeka No. 12, Bandung"
              className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-amber-600" />
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="text"
              value={storeData.phone || ''}
              onChange={(e) =>
                setStoreData({ ...storeData, phone: e.target.value })
              }
              placeholder="0812-3456-7890"
              className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
              Pesan Footer Struk Pembelian
            </label>
            <textarea
              rows="2"
              value={storeData.receipt_footer || ''}
              onChange={(e) =>
                setStoreData({ ...storeData, receipt_footer: e.target.value })
              }
              placeholder="Terima kasih atas kunjungan Anda! Selamat menikmati hidangan."
              className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 bg-amber-600 hover:bg-amber-700 active:scale-98 text-white font-bold rounded-xl text-xs shadow-md shadow-amber-600/30 flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Toko'}</span>
          </button>
        </form>
      </div>

      {/* Live Preview of Receipt Header */}
      <div className="bg-white p-4 rounded-3xl border border-dashed border-gray-300 font-mono text-[11px] text-gray-700 space-y-1">
        <p className="text-[10px] font-sans font-bold text-gray-400 uppercase tracking-wider text-center mb-2">
          Preview Tampilan Struk:
        </p>
        <div className="text-center pb-2 border-b border-dashed border-gray-200">
          <p className="font-bold text-sm uppercase text-gray-900">
            {storeData.store_name || 'NAMA TOKO'}
          </p>
          <p className="text-gray-500 text-[10px]">{storeData.address || 'Alamat Toko'}</p>
          <p className="text-gray-500 text-[10px]">Telp: {storeData.phone || '-'}</p>
        </div>
        <div className="pt-2 text-center text-[10px] text-gray-400">
          <p>{storeData.receipt_footer || 'Footer Struk'}</p>
        </div>
      </div>

      {/* Account Management & Password Reset */}
      <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs space-y-4">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-2xl bg-amber-50 text-amber-700 shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">Manajemen Akun & Reset Password</h2>
            <p className="text-[11px] text-gray-500">
              Reset password akun kasir atau admin jika lupa kata sandi
            </p>
          </div>
        </div>

        {userSuccessMessage && (
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{userSuccessMessage}</span>
          </div>
        )}

        <div className="divide-y divide-gray-100">
          {users.map((u) => (
            <div key={u.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-xs font-bold text-gray-900 truncate">{u.name}</p>
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      u.role === 'admin'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-50 text-blue-700'
                    }`}
                  >
                    {u.role === 'admin' ? 'Admin' : 'Kasir'}
                  </span>
                  {!u.is_active && (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                      Nonaktif
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 truncate">{u.email}</p>
              </div>

              <button
                type="button"
                onClick={() => openResetModal(u)}
                className="shrink-0 px-3 py-2 bg-gray-100 hover:bg-amber-50 hover:text-amber-800 text-gray-700 font-semibold rounded-xl text-[11px] flex items-center gap-1.5 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Reset Password</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Reset Password Modal */}
      {resetUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-gray-900">Reset Password Akun</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {resetUser.name} ({resetUser.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetUser(null)}
                className="p-1 rounded-full bg-gray-100 text-gray-500 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {resetError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {resetError}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Password Baru (min. 6 karakter)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Masukkan password baru"
                    className="w-full p-2.5 pr-9 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Konfirmasi Password Baru
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-gray-900"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetUser(null)}
                  className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={resetting}
                  className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs shadow-sm disabled:opacity-50"
                >
                  {resetting ? 'Menyimpan...' : 'Simpan Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
