import React, { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api/client';
import { formatDateTime } from '../utils/formatters';
import { useToast } from '../components/ui/ToastProvider';
import { AlertCircle, CheckCircle2, Inbox, RefreshCw, RotateCcw, Ticket } from 'lucide-react';

const FILTERS = [
  { id: 'baru', label: 'Baru' },
  { id: 'selesai', label: 'Selesai' },
  { id: 'semua', label: 'Semua' },
];

/**
 * Daftar tiket keluhan transaksi/aplikasi yang dilaporkan kasir lewat widget AI.
 * Halaman ini hanya dirender untuk admin/pemilik (lihat App.jsx).
 */
export default function Complaints() {
  const toast = useToast();
  const [filter, setFilter] = useState('baru');
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [memproses, setMemproses] = useState('');
  const reqId = useRef(0);
  const memprosesRef = useRef(false);

  const fetchTickets = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/ai/keluhan', {
        limit: 100,
        status: filter === 'semua' ? undefined : filter,
      });
      if (id !== reqId.current) return;
      if (res.catatan) {
        setError(res.catatan);
        setTickets([]);
        return;
      }
      setTickets(Array.isArray(res.keluhan) ? res.keluhan : []);
    } catch (err) {
      if (id !== reqId.current) return;
      setError(
        err.status === 429
          ? 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.'
          : err.message || 'Gagal memuat daftar keluhan.'
      );
      setTickets([]);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const ubahStatus = async (tiket, status) => {
    // Cegah klik ganda sebelum React sempat merender state disabled.
    if (memprosesRef.current) return;
    memprosesRef.current = true;
    setMemproses(tiket);
    try {
      await api.patch(`/ai/keluhan/${encodeURIComponent(tiket)}`, { status });
      toast.success(
        status === 'selesai'
          ? `Tiket ${tiket} ditandai selesai.`
          : `Tiket ${tiket} dibuka kembali.`
      );
      await fetchTickets();
    } catch (err) {
      toast.error(
        err.status === 429
          ? 'Terlalu banyak permintaan. Coba lagi sebentar.'
          : err.message || 'Status keluhan gagal diubah.'
      );
    } finally {
      memprosesRef.current = false;
      setMemproses('');
    }
  };

  return (
    <div className="space-y-3 pb-28">
      <section className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-gray-900">Keluhan kasir</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Kendala transaksi/aplikasi yang dilaporkan lewat Asisten AI
            </p>
          </div>
          <button
            type="button"
            onClick={fetchTickets}
            disabled={loading}
            aria-label="Muat ulang daftar keluhan"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 disabled:opacity-50"
            title="Muat ulang"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex gap-1.5 rounded-xl border border-gray-200 bg-gray-50 p-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
              className={`min-h-8 flex-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                filter === item.id
                  ? 'bg-white text-gray-900 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchTickets}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 font-semibold text-red-700"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        </div>
      )}

      {loading && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-xs text-gray-500">
          Memuat keluhan...
        </div>
      )}

      {!loading && !error && tickets.length === 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <Inbox className="mx-auto h-8 w-8 text-gray-300" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-gray-700">
            {filter === 'baru' ? 'Tidak ada keluhan baru' : 'Belum ada tiket pada filter ini'}
          </p>
          <p className="mt-0.5 text-xs text-gray-500">
            Keluhan yang dikirim kasir lewat widget AI akan muncul di sini.
          </p>
        </div>
      )}

      {!loading && tickets.length > 0 && (
        <div className="space-y-2">
          {tickets.map((item) => {
            const selesai = item.status === 'selesai';
            const sedangDiproses = memproses === item.tiket;

            return (
              <article
                key={item.tiket}
                className="rounded-2xl border border-gray-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Ticket className="h-4 w-4 text-gray-400" aria-hidden="true" />
                    <span className="app-num font-mono text-xs font-semibold text-gray-900">
                      {item.tiket}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                      selesai
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {selesai ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-3 w-3" aria-hidden="true" />
                    )}
                    {selesai ? 'Selesai' : 'Baru'}
                  </span>
                </div>

                <p className="mt-2 whitespace-pre-line text-sm text-gray-800">{item.teks}</p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
                  <div className="text-xs text-gray-500">
                    <span>{formatDateTime(item.waktu)}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="capitalize">{item.kanal}</span>
                    {item.diperbarui && selesai && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>ditutup {formatDateTime(item.diperbarui)}</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => ubahStatus(item.tiket, selesai ? 'baru' : 'selesai')}
                    disabled={sedangDiproses}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                      selesai
                        ? 'border-gray-200 text-gray-600 hover:bg-gray-50'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    {selesai ? (
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {sedangDiproses
                      ? 'Menyimpan...'
                      : selesai
                      ? 'Buka kembali'
                      : 'Tandai selesai'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
