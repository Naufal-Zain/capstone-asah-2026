import React, { useCallback, useEffect, useState } from 'react';
import api from '../api/client';
import { formatDate, formatRupiah } from '../utils/formatters';
import { TrendingUp, RefreshCw, AlertCircle, Info } from 'lucide-react';

export default function AiForecastCard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadForecast = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const res = await api.post('/ai/forecast', { hari: 7 });
      setData(res);
    } catch (err) {
      setError(
        err.status === 429
          ? 'Terlalu banyak permintaan AI. Coba lagi sebentar.'
          : 'Prediksi omzet belum bisa dimuat.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadForecast();
  }, [loadForecast]);

  if (loading) {
    return (
      <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-amber-700">
          <TrendingUp className="h-4 w-4 animate-pulse" />
          <span className="text-xs font-bold">Menghitung prediksi omzet...</span>
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-8 w-full animate-pulse rounded-xl bg-slate-100" />
          <div className="h-8 w-full animate-pulse rounded-xl bg-slate-100" />
          <div className="h-8 w-9/12 animate-pulse rounded-xl bg-slate-100" />
        </div>
      </div>
    );
  }

  const forecast = data?.forecast || [];
  const maxOmzet = Math.max(...forecast.map((item) => item.prediksi_omzet || 0), 1);

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <TrendingUp className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-gray-900">Prediksi Omzet 7 Hari</h3>
            <p className="mt-0.5 text-[10px] text-gray-500">
              {data?.model?.nama_model || 'Model prediksi'}
              {data?.model?.mape != null ? ` • MAPE ${Number(data.model.mape).toLocaleString('id-ID')}%` : ''}
            </p>
          </div>
        </div>
        <button
          onClick={loadForecast}
          className="rounded-lg border border-gray-200 p-1.5 text-gray-500 hover:bg-gray-50"
          title="Muat ulang prediksi"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {error ? (
        <div className="mt-3 flex items-start gap-2 rounded-2xl bg-red-50 p-3 text-red-600">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-[11px]">{error}</p>
        </div>
      ) : forecast.length === 0 ? (
        <div className="mt-3 rounded-2xl bg-gray-50 p-3 text-center text-[11px] text-gray-500">
          {data?.catatan || 'Prediksi belum tersedia.'}
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-end justify-between rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-2.5 text-white">
            <div>
              <p className="text-[10px] font-medium text-blue-100">Total estimasi 7 hari</p>
              <p className="text-base font-black">{formatRupiah(data.total_omzet)}</p>
            </div>
            <span className="rounded-lg bg-white/15 px-2 py-1 text-[10px] font-bold">
              {forecast.reduce((total, item) => total + (item.estimasi_porsi || 0), 0)} porsi
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {forecast.map((item) => (
              <div key={item.tanggal} className="rounded-xl border border-gray-100 p-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-gray-700">
                    {item.hari}, {formatDate(item.tanggal)}
                  </span>
                  <span className="font-bold text-blue-700">
                    {formatRupiah(item.prediksi_omzet)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                    style={{ width: `${Math.max(6, (item.prediksi_omzet / maxOmzet) * 100)}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] text-gray-400">
                  Estimasi {item.estimasi_transaksi} transaksi • {item.estimasi_porsi} porsi
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="mt-3 flex items-start gap-1.5 border-t border-gray-100 pt-2 text-[10px] leading-relaxed text-gray-400">
        <Info className="mt-0.5 h-3 w-3 shrink-0" />
        <span>
          {data?.catatan || 'Prediksi adalah estimasi berbasis data historis, bukan kepastian.'}
        </span>
      </div>
    </div>
  );
}
