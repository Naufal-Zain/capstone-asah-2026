import React, { useCallback, useEffect, useState } from 'react';
import api from '../api/client';
import { formatDate } from '../utils/formatters';
<<<<<<< HEAD
import { Sparkles, RefreshCw, AlertCircle, Bot } from 'lucide-react';
=======
import { RefreshCw, AlertCircle, FileText, ChevronDown, ChevronUp } from 'lucide-react';

function renderInline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((chunk, index) =>
    chunk.startsWith('**') && chunk.endsWith('**') ? (
      <strong key={index} className="font-semibold text-gray-900">
        {chunk.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={index}>{chunk}</React.Fragment>
    ),
  );
}
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03

function shiftDate(dateStr, days) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function AiInsightCard({ endDate }) {
  const [insight, setInsight] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
<<<<<<< HEAD
=======
  const [expandedText, setExpandedText] = useState(null);
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03

  const loadInsight = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const payload = endDate
        ? {
            periode_mulai: shiftDate(endDate, -6),
            periode_selesai: endDate,
          }
        : {};

      const res = await api.post('/ai/summary', payload);
      setInsight(res);
    } catch (err) {
      setError(
        err.status === 429
          ? 'Terlalu banyak permintaan AI. Coba lagi sebentar.'
          : 'Insight AI belum bisa dimuat.'
      );
    } finally {
      setLoading(false);
    }
  }, [endDate]);

  useEffect(() => {
    loadInsight();
  }, [loadInsight]);

  if (loading) {
    return (
<<<<<<< HEAD
      <div className="rounded-3xl border border-amber-100 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-amber-700">
          <Sparkles className="h-4 w-4 animate-pulse" />
          <span className="text-xs font-bold">Menyusun insight AI...</span>
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-3 w-full animate-pulse rounded-full bg-slate-100" />
          <div className="h-3 w-10/12 animate-pulse rounded-full bg-slate-100" />
          <div className="h-3 w-7/12 animate-pulse rounded-full bg-slate-100" />
=======
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-center gap-2 text-gray-500">
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold">Menyusun catatan penjualan...</span>
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-3 w-full animate-pulse rounded-full bg-gray-100" />
          <div className="h-3 w-10/12 animate-pulse rounded-full bg-gray-100" />
          <div className="h-3 w-7/12 animate-pulse rounded-full bg-gray-100" />
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
        </div>
      </div>
    );
  }

  if (error) {
    return (
<<<<<<< HEAD
      <div className="rounded-3xl border border-red-100 bg-white p-4 shadow-xs">
        <div className="flex items-start gap-2 text-red-600">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p className="text-xs font-bold">Insight AI tidak tersedia</p>
            <p className="mt-0.5 text-[11px] text-gray-500">{error}</p>
          </div>
          <button
            onClick={loadInsight}
            className="rounded-lg border border-gray-200 p-1.5 text-gray-500 hover:bg-gray-50"
            title="Coba lagi"
          >
            <RefreshCw className="h-3.5 w-3.5" />
=======
      <div className="rounded-xl border border-red-200 bg-white p-4">
        <div className="flex items-start gap-2 text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <p className="text-xs font-semibold">Insight tidak tersedia</p>
            <p className="mt-0.5 text-xs text-gray-500">{error}</p>
          </div>
          <button
            onClick={loadInsight}
            className="grid h-8 w-8 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
            aria-label="Coba lagi memuat insight"
            title="Coba lagi"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
          </button>
        </div>
      </div>
    );
  }

  if (!insight) return null;

<<<<<<< HEAD
  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-4 text-white shadow-lg shadow-slate-900/10">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
            <Bot className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold">Insight AI</h3>
              <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-300">
                {insight.sumber === 'llm' || insight.sumber === 'cache' ? 'AI' : 'Template'}
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-400">
=======
  const isModel = insight.sumber === 'llm' || insight.sumber === 'cache';
  const text = insight.jawaban || '';
  const isLong = text.length > 300 || text.split('\n').length > 7;
  const isExpanded = expandedText === text;

  return (
    <section className="rounded-xl border border-l-2 border-gray-200 border-l-amber-700 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-gray-400" aria-hidden="true" />
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-gray-900">Catatan penjualan</h3>
              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-600">
                {isModel ? 'AI' : 'Template'}
              </span>
            </div>
            <p className="app-num mt-0.5 text-xs text-gray-500">
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
              7 hari terakhir{endDate ? ` s/d ${formatDate(endDate)}` : ''}
            </p>
          </div>
        </div>
        <button
          onClick={loadInsight}
<<<<<<< HEAD
          className="rounded-lg bg-white/10 p-1.5 text-slate-300 transition-colors hover:bg-white/20"
          title="Muat ulang insight"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-100">
        {insight.jawaban}
      </p>

      {insight.catatan && insight.sumber === 'template' && (
        <p className="mt-2 border-t border-white/10 pt-2 text-[10px] text-slate-400">
=======
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50"
          aria-label="Muat ulang insight"
          title="Muat ulang insight"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div
        className={`mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-800 ${
          isLong && !isExpanded ? 'line-clamp-6' : ''
        }`}
      >
        {renderInline(text)}
      </div>

      {isLong && (
        <button
          type="button"
          onClick={() => setExpandedText(isExpanded ? null : text)}
          className="mt-2 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-amber-800 hover:underline"
        >
          {isExpanded ? 'Ringkas catatan' : 'Baca selengkapnya'}
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      )}

      {insight.catatan && insight.sumber === 'template' && (
        <p className="nota-rule mt-2.5 pt-2 text-xs text-gray-500">
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
          {insight.catatan}
        </p>
      )}
    </section>
  );
}
