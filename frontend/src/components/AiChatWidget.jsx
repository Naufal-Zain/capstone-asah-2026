import React, { useEffect, useRef, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
<<<<<<< HEAD
import { formatDate, formatRupiah } from '../utils/formatters';
import { Bot, X, Send, Sparkles, AlertCircle } from 'lucide-react';
=======
import { useCart } from '../context/CartContext';
import { formatDate, formatRupiah } from '../utils/formatters';
import { Bot, X, Send, AlertCircle, MessageSquare } from 'lucide-react';
import Modal from './ui/Modal';
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03

const ADMIN_SUGGESTIONS = [
  'Produk terlaris minggu ini?',
  'Prediksi omzet 7 hari ke depan?',
  'Menu apa yang perlu distok?',
  'Berapa harga Paket 22K?',
];

const CASHIER_SUGGESTIONS = [
  'Berapa harga Paket 22K?',
  'SOP pembayaran QRIS?',
  'Panduan input transaksi',
  'Apa saja menu yang tersedia?',
];

function sourceLabel(sumber) {
  if (sumber === 'llm' || sumber === 'cache') return 'AI';
<<<<<<< HEAD
  if (sumber === 'ditolak') return 'Ditolak';
  return 'Template';
}

function sourceClass(sumber) {
  if (sumber === 'llm' || sumber === 'cache') return 'bg-emerald-50 text-emerald-700';
  if (sumber === 'ditolak') return 'bg-red-50 text-red-600';
  return 'bg-amber-50 text-amber-700';
=======
  if (sumber === 'ditolak') return 'Gagal';
  return 'Template';
}

function renderInline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((chunk, index) =>
    chunk.startsWith('**') && chunk.endsWith('**') ? (
      <strong key={index} className="font-semibold">
        {chunk.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={index}>{chunk}</React.Fragment>
    ),
  );
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
}

export default function AiChatWidget() {
  const { isAdmin } = useAuth();
<<<<<<< HEAD
=======
  const { itemCount } = useCart();
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  const suggestions = isAdmin ? ADMIN_SUGGESTIONS : CASHIER_SUGGESTIONS;

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, loading, open]);

  const send = async (text) => {
    const pertanyaan = (text ?? input).trim();
    if (!pertanyaan || loading) return;

    setOpen(true);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: pertanyaan },
    ]);
    setInput('');
    setLoading(true);

    try {
      const result = await api.post('/ai/chat', { pertanyaan });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'ai',
          text: result.jawaban,
          sumber: result.sumber,
          forecast: result.forecast,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'ai',
          text:
            err.status === 429
              ? 'Terlalu banyak permintaan AI. Coba lagi sebentar ya.'
<<<<<<< HEAD
              : 'Asisten AI sedang tidak tersedia. Silakan coba beberapa saat lagi.',
=======
              : 'Asisten sedang tidak tersedia. Silakan coba beberapa saat lagi.',
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
          sumber: 'ditolak',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    send();
  };

  return (
    <>
      <button
<<<<<<< HEAD
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 z-20 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-900 text-white shadow-xl shadow-slate-900/30 transition-all hover:scale-105 active:scale-95 md:bottom-6 md:right-6"
        title="Tanya Asisten AI"
      >
        <Bot className="h-5 w-5" />
        <span className="absolute -right-1 -top-1 flex h-3 w-3">
          <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-400" />
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-sm sm:items-center sm:justify-end sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex h-[85vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:h-[620px] sm:max-w-md sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-gradient-to-r from-slate-900 to-indigo-950 px-4 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold">Asisten AI</h2>
                  <p className="text-[10px] text-slate-400">
                    {isAdmin ? 'Data penjualan, menu, SOP & prediksi' : 'Menu, SOP & panduan aplikasi'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
                title="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-3">
              {messages.length === 0 && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-slate-100 bg-white p-3 text-xs leading-relaxed text-slate-600 shadow-xs">
                    Halo! Saya bisa bantu merangkum data penjualan, menjawab pertanyaan menu/SOP, dan
                    memperkirakan omzet. Pilih contoh pertanyaan di bawah atau ketik langsung.
                  </div>
                  <div className="grid gap-2">
                    {suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => send(suggestion)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-[11px] font-medium text-slate-700 transition-colors hover:border-amber-300 hover:bg-amber-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[88%] ${message.role === 'user' ? 'text-right' : 'text-left'}`}>
                    <div
                      className={`inline-block rounded-2xl px-3 py-2 text-left text-xs leading-relaxed ${
                        message.role === 'user'
                          ? 'rounded-br-md bg-amber-600 text-white'
                          : 'rounded-bl-md border border-slate-100 bg-white text-slate-700 shadow-xs'
                      }`}
                    >
                      <p className="whitespace-pre-line">{message.text}</p>

                      {message.forecast?.length > 0 && (
                        <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                          {message.forecast.map((item) => (
                            <div
                              key={item.tanggal}
                              className="flex items-center justify-between gap-2 text-[10px]"
                            >
                              <span className="text-slate-500">
                                {item.hari}, {formatDate(item.tanggal)}
                              </span>
                              <span className="font-bold text-indigo-700">
                                {formatRupiah(item.prediksi_omzet)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {message.role === 'ai' && message.sumber && (
                      <div className="mt-1 flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${sourceClass(
                            message.sumber
                          )}`}
                        >
                          {sourceLabel(message.sumber)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-slate-100 bg-white px-3 py-2 text-[11px] text-slate-500 shadow-xs">
                    <span className="flex gap-1">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-500" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-500 [animation-delay:120ms]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-500 [animation-delay:240ms]" />
                    </span>
                    Asisten sedang mengetik...
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 bg-white p-3">
              {messages.length > 0 && (
                <div className="mb-2 flex items-start gap-1.5 text-[10px] text-slate-400">
                  <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>Jawaban AI bisa tidak sempurna. Prediksi adalah estimasi, bukan kepastian.</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  maxLength={500}
                  placeholder="Tanya omzet, menu, SOP, atau prediksi..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none transition-colors focus:border-amber-400 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-40"
                  title="Kirim"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
=======
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka asisten toko"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`fixed right-4 z-20 flex h-12 w-12 items-center justify-center rounded-xl border border-gray-300 bg-white text-gray-700 shadow-sm transition-colors hover:bg-gray-50 md:bottom-6 md:right-6 ${
          itemCount > 0
            ? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom))]'
            : 'bottom-[calc(5rem+env(safe-area-inset-bottom))]'
        }`}
        title="Tanya asisten"
      >
        <MessageSquare className="h-5 w-5" aria-hidden="true" />
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        labelledBy="ai-chat-title"
        variant="plain"
        overlayClassName="flex items-end justify-center sm:items-center sm:justify-end sm:p-4"
        panelClassName="flex h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-lg sm:h-[620px] sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-2 bg-gray-900 px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-white">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="ai-chat-title" className="text-sm font-semibold">Asisten toko</h2>
              <p className="text-xs text-gray-400">
                {isAdmin ? 'Data penjualan, menu, SOP, dan prediksi' : 'Menu, SOP, dan panduan aplikasi'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-9 w-9 place-items-center rounded-lg text-gray-300 transition-colors hover:bg-white/10"
            aria-label="Tutup asisten"
            title="Tutup"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          ref={scrollRef}
          role="log"
          aria-live="polite"
          aria-label="Percakapan dengan asisten toko"
          className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-3"
        >
          {messages.length === 0 && (
            <div className="space-y-3">
              <div className="rounded-xl border border-gray-200 bg-white p-3 text-xs leading-relaxed text-gray-600">
                Halo. Saya bisa merangkum data penjualan, menjawab pertanyaan menu atau SOP, dan
                memperkirakan omzet. Pilih contoh pertanyaan di bawah atau ketik langsung.
              </div>
              <div className="grid gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => send(suggestion)}
                    className="min-h-10 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-xs font-medium text-gray-700 transition-colors hover:border-amber-300 hover:bg-amber-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[88%] ${message.role === 'user' ? 'text-right' : 'text-left'}`}>
                <div
                  className={`inline-block rounded-xl px-3 py-2 text-left text-xs leading-relaxed ${
                    message.role === 'user'
                      ? 'rounded-br-sm bg-amber-700 text-white'
                      : 'rounded-bl-sm border border-gray-200 bg-white text-gray-700'
                  }`}
                >
                  <div className="whitespace-pre-line">{renderInline(message.text)}</div>

                  {message.forecast?.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-gray-100 pt-2">
                      {message.forecast.map((item) => (
                        <div
                          key={item.tanggal}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="app-num text-gray-500">
                            {item.hari}, {formatDate(item.tanggal)}
                          </span>
                          <span className="app-num font-semibold text-gray-900">
                            {formatRupiah(item.prediksi_omzet)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {message.role === 'ai' && message.sumber && (
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-xs text-gray-500">
                      Sumber: {sourceLabel(message.sumber)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-xl rounded-bl-sm border border-gray-200 bg-white px-3 py-2 text-xs text-gray-500">
                <span className="flex gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gray-400" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gray-400 [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gray-400 [animation-delay:240ms]" />
                </span>
                Asisten sedang mengetik...
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-gray-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {messages.length > 0 && (
            <div className="mb-2 flex items-start gap-1.5 text-xs text-gray-500">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Jawaban AI bisa tidak sempurna. Prediksi adalah estimasi, bukan kepastian.</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={500}
              aria-label="Tulis pertanyaan untuk asisten"
              placeholder="Tanya omzet, menu, SOP, atau prediksi..."
              className="app-input min-w-0 flex-1"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Kirim pertanyaan"
              className="app-primary h-11 w-11 shrink-0 p-0 disabled:cursor-not-allowed"
              title="Kirim"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </Modal>
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
    </>
  );
}
