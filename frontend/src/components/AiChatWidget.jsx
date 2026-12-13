import React, { useEffect, useRef, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatDate, formatRupiah } from '../utils/formatters';
import { Bot, X, Send, AlertCircle, MessageSquare } from 'lucide-react';
import Modal from './ui/Modal';

const ADMIN_SUGGESTIONS = [
  'Produk terlaris minggu ini?',
  'Prediksi omzet 7 hari ke depan?',
  'Estimasi stok untuk minggu depan?',
  'Cara mengubah harga menu',
  'Cara menandai menu stok habis',
];

const CASHIER_SUGGESTIONS = [
  'Cara input transaksi tunai',
  'SOP pembayaran QRIS',
  'Cara mencetak struk',
  'Aplikasi error saat simpan transaksi',
];

function sourceLabel(sumber) {
  if (sumber === 'llm' || sumber === 'cache') return 'AI';
  if (sumber === 'ditolak') return 'Gagal';
  return 'Template';
}

// Label intent hasil klasifikasi model (`/ai/chat`), dipakai untuk transparansi routing.
const INTENT_LABEL = {
  tanya_produk: 'Tanya produk',
  tanya_penjualan: 'Data penjualan',
  pemesanan: 'Pemesanan',
  keluhan: 'Keluhan',
  lainnya: 'Lainnya',
  tidak_dikenali: 'Tidak dikenali',
};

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
}

export default function AiChatWidget() {
  const { isAdmin } = useAuth();
  const { itemCount } = useCart();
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
          intent: result.intent,
          confidence: result.confidence,
          tiket: result.tiket,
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
              : 'Asisten sedang tidak tersedia. Silakan coba beberapa saat lagi.',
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
                {isAdmin ? 'Data penjualan, prediksi, dan manajemen menu' : 'SOP input transaksi dan panduan aplikasi'}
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
                Halo. Saya membantu panduan aplikasi (input transaksi, struk, manajemen
                menu), merangkum data penjualan untuk pemilik, dan mencatat kendala
                transaksi/aplikasi. Pilih contoh pertanyaan di bawah atau ketik langsung.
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
                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                    <span className="text-xs text-gray-500">
                      Sumber: {sourceLabel(message.sumber)}
                    </span>
                    {message.intent && (
                      <>
                        <span className="text-xs text-gray-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-gray-500">
                          Intent: {INTENT_LABEL[message.intent] ?? message.intent}
                          {typeof message.confidence === 'number'
                            ? ` (${Math.round(message.confidence * 100)}%)`
                            : ''}
                        </span>
                      </>
                    )}
                    {message.tiket && (
                      <>
                        <span className="text-xs text-gray-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="app-num text-xs text-gray-500">
                          Tiket: {message.tiket}
                        </span>
                      </>
                    )}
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
              placeholder={isAdmin ? 'Tanya omzet, prediksi, atau panduan menu...' : 'Tanya SOP input transaksi atau panduan aplikasi...'}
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
    </>
  );
}
