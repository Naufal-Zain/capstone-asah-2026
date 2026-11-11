import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Store, Phone, MapPin, MessageSquare, Check, Save } from 'lucide-react';

export default function Settings() {
  const [storeData, setStoreData] = useState({
    store_name: '',
    address: '',
    phone: '',
    receipt_footer: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    api.get('/settings')
      .then((res) => {
        if (res.data) setStoreData(res.data);
      })
      .catch((err) => {
        setErrorMessage('Gagal memuat pengaturan toko: ' + err.message);
      })
      .finally(() => setLoading(false));
  }, []);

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
              placeholder="Masukkan Alamat Toko"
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
              placeholder="Masukkan Nomor Telepon / WhatsApp"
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
    </div>
  );
}
