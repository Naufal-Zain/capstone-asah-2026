import React, { useCallback, useEffect, useState } from 'react';
import api from '../api/client';
import { formatDate, formatRupiah } from '../utils/formatters';
import { TrendingUp, RefreshCw, AlertCircle, Info, ExternalLink } from 'lucide-react';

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
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex items-center gap-2 text-gray-500">
          <TrendingUp className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold">Menghitung prediksi omzet...</span>
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-8 w-full animate-pulse rounded-lg bg-gray-100" />
          <div className="h-8 w-full animate-pulse rounded-lg bg-gray-100" />
          <div className="h-8 w-9/12 animate-pulse rounded-lg bg-gray-100" />
        </div>
      </div>
    );
  }

  const forecast = data?.forecast || [];
  const maxOmzet = Math.max(...forecast.map((item) => item.prediksi_omzet || 0), 1);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-gray-400" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Prediksi omzet 7 hari</h3>
            <p className="app-num mt-0.5 text-xs text-gray-500">
              {data?.model?.nama_model || 'Model prediksi'}
              {data?.model?.mape != null ? ` · MAPE ${Number(data.model.mape).toLocaleString('id-ID')}%` : ''}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href="https://bacitul.streamlit.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 text-xs font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900"
            aria-label="Buka dashboard analitik Streamlit"
            title="Buka dashboard analitik Streamlit"
          >
            <span>Streamlit</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <button
            onClick={loadForecast}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
            aria-label="Muat ulang prediksi"
            title="Muat ulang prediksi"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {error ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="text-xs">{error}</p>
        </div>
      ) : forecast.length === 0 ? (
        <div className="mt-3 rounded-xl bg-gray-50 p-3 text-center text-xs text-gray-500">
          {data?.catatan || 'Prediksi belum tersedia.'}
        </div>
      ) : (
        <>
          <div className="nota-rule mt-3 flex items-end justify-between gap-3 pt-3">
            <div>
              <p className="text-xs text-gray-500">Total estimasi 7 hari</p>
              <p className="app-num text-base font-semibold text-gray-900">
                {formatRupiah(data.total_omzet)}
              </p>
            </div>
            <span className="app-num rounded bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600">
              {forecast.reduce((total, item) => total + (item.estimasi_porsi || 0), 0)} porsi
            </span>
          </div>

          <div className="mt-3 divide-y divide-gray-100">
            {forecast.map((item) => (
              <div key={item.tanggal} className="py-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-gray-700">
                    {item.hari}, <span className="app-num">{formatDate(item.tanggal)}</span>
                  </span>
                  <span className="app-num font-semibold text-gray-900">
                    {formatRupiah(item.prediksi_omzet)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-amber-700"
                    style={{ width: `${Math.max(6, (item.prediksi_omzet / maxOmzet) * 100)}%` }}
                  />
                </div>
                <p className="app-num mt-1 text-xs text-gray-500">
                  Estimasi {item.estimasi_transaksi} transaksi · {item.estimasi_porsi} porsi
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="nota-rule mt-3 flex items-start gap-1.5 pt-2 text-xs leading-relaxed text-gray-500">
        <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
        <span>
          {data?.catatan || 'Prediksi adalah estimasi berbasis data historis, bukan kepastian.'}
        </span>
      </div>
    </div>
  );
}
