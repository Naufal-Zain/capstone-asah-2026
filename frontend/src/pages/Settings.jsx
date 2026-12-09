import React, { useState, useEffect } from 'react';
import api from '../api/client';
import Modal from '../components/ui/Modal';
import { useToast } from '../components/ui/ToastProvider';
import { Store, Phone, MapPin, MessageSquare, Check, Save, Users, KeyRound, X, Eye, EyeOff } from 'lucide-react';

export default function Settings() {
  const toast = useToast();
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
      toast.success(`Password ${resetUser.name} berhasil direset.`);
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
      setSuccessMessage('Pengaturan toko berhasil disimpan.');
      toast.success('Pengaturan toko berhasil disimpan.');
      if (res.data) setStoreData(res.data);
    } catch (err) {
      setErrorMessage(err.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-xs text-gray-500">
        <div className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-amber-700 border-t-transparent" />
        Memuat pengaturan...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-3 pb-28">
      <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
        <div>
          <h2 className="text-base font-semibold text-gray-900">Informasi toko</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-gray-500">
            Nama, alamat, dan pesan ini muncul pada header dan footer struk.
          </p>
        </div>

        {successMessage && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label htmlFor="store-name" className="mb-1 flex items-center gap-1.5 font-semibold text-gray-700">
              <Store className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
              Nama toko
            </label>
            <input
              id="store-name"
              type="text"
              required
              value={storeData.store_name}
              onChange={(e) =>
                setStoreData({ ...storeData, store_name: e.target.value })
              }
              className="app-input"
            />
          </div>

          <div>
            <label htmlFor="store-address" className="mb-1 flex items-center gap-1.5 font-semibold text-gray-700">
              <MapPin className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
              Alamat toko
            </label>
            <textarea
              id="store-address"
              rows="2"
              value={storeData.address || ''}
              onChange={(e) =>
                setStoreData({ ...storeData, address: e.target.value })
              }
              placeholder="Jl. Merdeka No. 12, Bandung"
              className="app-input"
            />
          </div>

          <div>
            <label htmlFor="store-phone" className="mb-1 flex items-center gap-1.5 font-semibold text-gray-700">
              <Phone className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
              Nomor telepon atau WhatsApp
            </label>
            <input
              id="store-phone"
              type="tel"
              inputMode="tel"
              value={storeData.phone || ''}
              onChange={(e) =>
                setStoreData({ ...storeData, phone: e.target.value })
              }
              placeholder="0812-3456-7890"
              className="app-input"
            />
          </div>

          <div>
            <label htmlFor="store-footer" className="mb-1 flex items-center gap-1.5 font-semibold text-gray-700">
              <MessageSquare className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
              Pesan footer struk
            </label>
            <textarea
              id="store-footer"
              rows="2"
              value={storeData.receipt_footer || ''}
              onChange={(e) =>
                setStoreData({ ...storeData, receipt_footer: e.target.value })
              }
              placeholder="Terima kasih atas kunjungan Anda"
              className="app-input"
            />
          </div>

          <button type="submit" disabled={saving} className="app-primary w-full text-xs">
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan pengaturan'}</span>
          </button>
        </form>
      </section>

      {/* Receipt preview */}
      <section className="space-y-2 rounded-2xl border border-dashed border-gray-300 bg-white p-4 font-mono text-xs text-gray-700">
        <p className="text-center font-sans text-xs font-semibold text-gray-500">
          Pratinjau struk
        </p>
        <div className="border-b border-dashed border-gray-300 pb-2 text-center">
          <p className="text-sm font-semibold uppercase text-gray-900">
            {storeData.store_name || 'Nama toko'}
          </p>
          <p className="mt-0.5 text-xs text-gray-500">{storeData.address || 'Alamat toko'}</p>
          <p className="text-xs text-gray-500">Telp: {storeData.phone || '-'}</p>
        </div>
        <p className="pt-2 text-center text-xs text-gray-500">
          {storeData.receipt_footer || 'Footer struk'}
        </p>
      </section>

      {/* Accounts */}
      <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
        <div className="flex items-start gap-2.5">
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-gray-900">Akun &amp; reset password</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-gray-500">
              Reset kata sandi akun kasir atau admin jika lupa.
            </p>
          </div>
        </div>

        {userSuccessMessage && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{userSuccessMessage}</span>
          </div>
        )}

        <div className="divide-y divide-gray-100">
          {users.map((u) => (
            <div key={u.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate text-xs font-medium text-gray-900">{u.name}</p>
                  <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-600">
                    {u.role === 'admin' ? 'Admin' : 'Kasir'}
                  </span>
                  {!u.is_active && (
                    <span className="inline-flex items-center gap-1 text-xs text-red-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-600" aria-hidden="true" />
                      Nonaktif
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-gray-500">{u.email}</p>
              </div>

              <button
                type="button"
                onClick={() => openResetModal(u)}
                aria-label={`Reset password akun ${u.name}`}
                className="app-secondary min-h-9 shrink-0 px-2.5"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Reset password</span>
                <span className="sm:hidden">Reset</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Reset password modal */}
      <Modal
        open={Boolean(resetUser)}
        onClose={() => setResetUser(null)}
        labelledBy="reset-password-title"
        panelClassName="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-lg"
      >
        {resetUser && (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="reset-password-title" className="text-sm font-semibold text-gray-900">Reset password</h3>
                <p className="mt-0.5 text-xs text-gray-500">
                  {resetUser.name} ({resetUser.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetUser(null)}
                aria-label="Tutup reset password"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {resetError && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {resetError}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-3 text-xs">
              <div>
                <label htmlFor="new-password" className="mb-1 block font-semibold text-gray-700">
                  Password baru, min. 6 karakter
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Masukkan password baru"
                    className="app-input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-0.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-password" className="mb-1 block font-semibold text-gray-700">
                  Konfirmasi password baru
                </label>
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  className="app-input"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetUser(null)}
                  className="app-secondary min-h-11 flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={resetting}
                  className="app-primary min-h-11 flex-1 text-xs"
                >
                  {resetting ? 'Menyimpan...' : 'Simpan password'}
                </button>
              </div>
            </form>
          </>
        )}
      </Modal>
    </div>
  );
}
