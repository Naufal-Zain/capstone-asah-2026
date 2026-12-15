import hashlib
import logging
import os
import time
import uuid

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()  # harus sebelum import modul lain agar env terbaca

from . import auth, assistant, cache, escalation, fallback, forecast, llm, logging_config, openai_compat, prompts  # noqa: E402
from .intent_classifier import backend as intent_backend, classify as classify_intent, info as intent_info  # noqa: E402
from .rag import service as rag_service, store as rag_store  # noqa: E402
from .sample_data import SAMPLE  # noqa: E402
from .schemas import (  # noqa: E402
    AIResponse,
    AskRequest,
    ChatRequest,
    ChatResponse,
    ForecastRequest,
    ForecastResponse,
    IntentRequest,
    IntentResponse,
    KeluhanListResponse,
    KeluhanStatusUpdate,
    RagAskRequest,
    SummaryRequest,
)

logging_config.setup_logging()
logger = logging.getLogger(__name__)

app = FastAPI(title="Capstone AI Service", version="0.3.0")

# Shim OpenAI-compatible: GET /v1/models + POST /v1/chat/completions.
app.include_router(openai_compat.router)

# CORS hanya diaktifkan bila CORS_ORIGINS diisi (mis. "http://localhost:5173").
# Default kosong: Laravel memanggil server-to-server sehingga CORS tidak perlu.
_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
if _origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"] if "*" in _origins else _origins,
        allow_credentials="*" not in _origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )


@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Log satu baris per request + X-Request-ID untuk korelasi dengan Laravel."""
    rid = uuid.uuid4().hex[:8]
    mulai = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        logger.exception("rid=%s %s %s GAGAL", rid, request.method, request.url.path)
        raise
    durasi = (time.perf_counter() - mulai) * 1000
    # User-Agent ikut dicatat agar request nyasar (mis. klien OpenAI-compatible
    # yang memanggil /v1/models) mudah dilacak asalnya.
    ua = (request.headers.get("user-agent") or "-")[:100]
    logger.info(
        "rid=%s %s %s -> %s (%.0f ms) ua=%s",
        rid, request.method, request.url.path, response.status_code, durasi, ua,
    )
    response.headers["X-Request-ID"] = rid
    return response

# Cache ringkasan (hemat kuota): TTL 10 menit, maksimal 128 entri.
_summary_cache = cache.TTLCache(ttl_seconds=600, max_entries=128)

# Kata kunci konteks (penjaga tambahan, selain system prompt).
KONTEKS = (
    "omzet", "jual", "penjualan", "produk", "transaksi", "stok", "bahan", "prediksi",
    "kanal", "gofood", "whatsapp", "qris", "tunai", "pembayaran", "topping", "paket", "laris",
    "minggu", "hari", "bulan", "saran", "rekomendasi", "untung", "pesanan", "bundling", "upselling",
)


@app.on_event("startup")
def on_startup():
    if not auth.auth_enabled():
        logger.warning(
            "AI_SERVICE_KEY tidak diatur; autentikasi DIMATIKAN. "
            "Untuk produksi, isi AI_SERVICE_KEY di .env dan restart."
        )
    logger.info("Intent classifier: %s", intent_backend())
    logger.info("RAG embedding: %s", rag_store.embedding_signature())
    logger.info("RAG knowledge base: %s", rag_store.KB_DIR)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "intent_backend": intent_backend(),
        "intent_model": intent_info(),
        "rag_signature": rag_store.embedding_signature(),
        "auth_enabled": auth.auth_enabled(),
        "forecast_model": forecast.info(),
    }


# ── Endpoint yang membutuhkan autentikasi ────────────────────────────────────


@app.post("/ai/summary", response_model=AIResponse, dependencies=[Depends(auth.verify_api_key)])
def summary(req: SummaryRequest):
    """Ringkasan penjualan dalam Bahasa Indonesia (membutuhkan X-API-Key)."""
    data_json = req.data.model_dump_json(indent=2)
    key = hashlib.sha256(data_json.encode()).hexdigest()
    hit = _summary_cache.get(key)
    if hit is not None:
        logger.debug("Cache hit untuk summary (key=%s...)", key[:12])
        return AIResponse(jawaban=hit, sumber="cache", catatan="dari cache")

    try:
        text = llm.chat(
            prompts.SYSTEM_PROMPT,
            prompts.build_user_message(prompts.SUMMARY_INSTRUCTION, data_json),
        )
        _summary_cache.set(key, text)
        return AIResponse(jawaban=text, sumber="llm")
    except llm.LLMUnavailable as e:
        logger.info("LLM tidak tersedia untuk /ai/summary: %s", e)
        return AIResponse(
            jawaban=fallback.template_summary(req.data),
            sumber="template",
            catatan=str(e),
        )


@app.post("/ai/ask", response_model=AIResponse, dependencies=[Depends(auth.verify_api_key)])
def ask(req: AskRequest):
    """Jawab pertanyaan penjualan berdasarkan data (membutuhkan X-API-Key)."""
    q = req.pertanyaan.lower()
    if not any(k in q for k in KONTEKS):
        logger.info("Pertanyaan ditolak (di luar konteks): %s", req.pertanyaan[:60])
        return AIResponse(
            jawaban="Maaf, saya hanya bisa membantu seputar penjualan dan operasional bisnis. "
            "Silakan tanyakan omzet, produk terlaris, prediksi, atau stok.",
            sumber="ditolak",
        )
    if assistant.butuh_prediksi(req.pertanyaan):
        hasil = assistant.jawab(req.pertanyaan, data=req.data)
        return AIResponse(
            jawaban=hasil["jawaban"], sumber=hasil["sumber"], catatan=hasil["catatan"]
        )
    data_json = req.data.model_dump_json(indent=2)
    try:
        text = llm.chat(
            prompts.SYSTEM_PROMPT,
            prompts.build_user_message(prompts.ASK_INSTRUCTION, data_json, req.pertanyaan),
        )
        return AIResponse(jawaban=text, sumber="llm")
    except llm.LLMUnavailable as e:
        logger.info("LLM tidak tersedia untuk /ai/ask: %s", e)
        return AIResponse(
            jawaban="Asisten AI sedang tidak tersedia. Berikut ringkasan otomatis:\n"
            + fallback.template_summary(req.data),
            sumber="template",
            catatan=str(e),
        )


@app.post("/ai/rag/reindex", dependencies=[Depends(auth.verify_api_key)])
def rag_reindex():
    """Bangun ulang indeks RAG (membutuhkan X-API-Key)."""
    n = rag_store.build_index()
    logger.info("Indeks RAG dibangun ulang: %d chunk", n)
    return {"jumlah_chunk": n, "signature": rag_store.embedding_signature()}


@app.post("/ai/forecast", response_model=ForecastResponse, dependencies=[Depends(auth.verify_api_key)])
def ai_forecast(req: ForecastRequest):
    """Prediksi omzet harian dari model notebook CRISP-DM (butuh X-API-Key).

    Kirim `riwayat` berisi minimal 7 hari terakhir dari Laravel agar lag
    H-1/H-3/H-7 mengikuti data terbaru. Tanpa `riwayat`, dipakai data yang
    tersimpan di artefak model (berakhir saat model dilatih).
    """
    riwayat = [r.model_dump() for r in req.riwayat] if req.riwayat else None
    try:
        return forecast.predict(hari=req.hari, mulai=req.mulai, riwayat=riwayat)
    except RuntimeError as e:
        logger.warning("Forecast tidak tersedia: %s", e)
        raise HTTPException(status_code=503, detail=str(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e


# ── Endpoint publik (tidak perlu auth, digunakan langsung oleh kasir/frontend) ────


@app.get("/ai/summary/sample", response_model=AIResponse)
def summary_sample():
    """Untuk uji cepat tanpa database: memakai data contoh."""
    return summary(SummaryRequest(data=SAMPLE))


@app.post("/ai/rag/ask", response_model=AIResponse, dependencies=[Depends(auth.verify_api_key)])
def rag_ask(req: RagAskRequest):
    """Tanya seputar menu, topping, SOP kasir, panduan aplikasi (basis pengetahuan RAG).

    Dipanggil Laravel dengan X-API-Key; widget kasir memakai `/ai/chat`.
    """
    return rag_service.answer(req.pertanyaan)


# ── Intent Classification + Routing ──────────────────────────────────────────

PESAN_KELUHAN = (
    "Keluhan sudah dicatat dan akan diteruskan kepada pemilik usaha untuk "
    "ditindaklanjuti. Jika mendesak, silakan hubungi langsung pemilik usaha."
)

PESAN_PEMESANAN = (
    "Pencatatan pesanan dilakukan lewat menu Kasir > Transaksi Baru di aplikasi. "
    "Asisten ini hanya membantu panduan aplikasi (SOP input transaksi, struk, "
    "manajemen menu), data penjualan untuk pemilik, dan pencatatan keluhan; "
    "asisten tidak membuat atau mengubah transaksi."
)

PESAN_KASIR_TERBATAS = (
    "Data penjualan dan prediksi hanya bisa diakses pemilik usaha. Untuk "
    "panduan input transaksi, menu, atau kendala aplikasi, silakan tanyakan "
    "di sini."
)

PESAN_TIDAK_DIKENALI = (
    "Maaf, saya tidak dapat memahami pertanyaan Anda. Saya hanya bisa membantu "
    "seputar panduan aplikasi (input transaksi, struk, manajemen menu), data "
    "penjualan, atau keluhan terkait transaksi/aplikasi. Silakan ulangi "
    "pertanyaan Anda dengan lebih spesifik."
)

# Tujuan routing per intent (dipakai `/ai/intent` dan `/ai/chat`).
TUJUAN_INTENT = {
    "tanya_produk": "rag",
    "tanya_penjualan": "data_penjualan",
    "pemesanan": "kasir",
    "keluhan": "pemilik_usaha",
    "lainnya": "ditolak",
    "tidak_dikenali": "ditolak",
}


@app.post("/ai/intent", response_model=IntentResponse, dependencies=[Depends(auth.verify_api_key)])
def detect_intent(req: IntentRequest):
    """Klasifikasi intent + tujuan routing (membutuhkan X-API-Key).

    Bukti model: intent, confidence, probabilitas semua kelas, backend yang
    aktif (`tfidf-logreg` atau `rules`), dan tujuan alur.
    """
    hasil = classify_intent(req.pertanyaan)
    return IntentResponse(
        pertanyaan=req.pertanyaan,
        intent=hasil["intent"],
        confidence=hasil["confidence"],
        all_scores=hasil.get("all_scores", {}),
        backend=intent_backend(),
        tujuan=TUJUAN_INTENT.get(hasil["intent"], "ditolak"),
    )


@app.get("/ai/keluhan", response_model=KeluhanListResponse, dependencies=[Depends(auth.verify_api_key)])
def daftar_keluhan(
    limit: int = Query(default=50, ge=1, le=200),
    status: str | None = Query(default=None, pattern="^(baru|selesai)$"),
):
    """Daftar tiket keluhan untuk pemilik usaha (membutuhkan X-API-Key)."""
    entri = escalation.daftar(limit=limit, status=status)
    return {"jumlah": len(entri), "keluhan": entri}


@app.patch(
    "/ai/keluhan/{tiket}",
    response_model=KeluhanListResponse,
    dependencies=[Depends(auth.verify_api_key)],
)
def ubah_status_keluhan(tiket: str, req: KeluhanStatusUpdate):
    """Tandai satu tiket keluhan `selesai`/`baru` (khusus admin di Laravel)."""
    try:
        entri = escalation.tandai_selesai(tiket, req.status)
    except OSError as exc:  # lock gagal / disk penuh / izin
        logger.warning("Gagal mengubah tiket %s: %s", tiket, exc)
        raise HTTPException(
            status_code=503,
            detail="Status tiket sedang tidak dapat diubah. Coba lagi.",
        ) from exc
    if entri is None:
        raise HTTPException(status_code=404, detail=f"Tiket {tiket} tidak ditemukan")
    return {"jumlah": 1, "keluhan": [entri]}



@app.post("/ai/chat", response_model=ChatResponse, dependencies=[Depends(auth.verify_api_key)])
def chat(req: ChatRequest):
    """Endpoint tunggal dengan klasifikasi intent otomatis (butuh X-API-Key).

    Alur:
    - tanya_produk    → dijawab oleh sistem RAG (basis pengetahuan)
    - tanya_penjualan → dijawab oleh LLM berdasarkan data penjualan
    - pertanyaan yang menyebut prediksi/ramalan/stok → asisten terpadu
      (`app.assistant`): LLM + data penjualan + RAG + model prediksi
    - pemesanan       → diarahkan ke menu Kasir > Transaksi (input pesanan)
    - keluhan         → dicatat sebagai tiket dan diteruskan ke pemilik usaha
    - lainnya         → ditolak dengan sopan
    - tidak_dikenali  → ditolak dengan sopan
    """
    try:
        result = classify_intent(req.pertanyaan)
    except Exception as exc:  # noqa: BLE001 - endpoint tidak boleh 500
        logger.warning("Klasifikasi intent gagal: %s", exc, exc_info=True)
        result = {"intent": "tidak_dikenali", "confidence": 0.0}

    intent = result["intent"]
    confidence = result["confidence"]
    catatan = f"intent={intent}, confidence={confidence:.0%}"

    # Kasir hanya boleh bertanya menu/SOP/panduan. Pertanyaan penjualan dan
    # prediksi ditolak di server, bukan hanya disembunyikan di frontend.
    if req.peran != "admin" and intent == "tanya_penjualan":
        logger.info("Akses kasir ditolak untuk intent penjualan: %s", req.pertanyaan[:60])
        return ChatResponse(
            jawaban=PESAN_KASIR_TERBATAS,
            intent=intent,
            confidence=confidence,
            sumber="ditolak",
            catatan=f"{catatan}; dibatasi oleh peran kasir",
            forecast=None,
        )

    # Pertanyaan yang butuh ramalan omzet/stok: pakai asisten terpadu
    # (model prediksi + data penjualan + RAG dalam satu jawaban). Khusus
    # tanya_penjualan; tanya_produk kini berisi panduan aplikasi/manajemen menu.
    if intent == "tanya_penjualan" and assistant.butuh_prediksi(req.pertanyaan):
        riwayat = [r.model_dump() for r in req.riwayat] if req.riwayat else None
        hasil = assistant.jawab(req.pertanyaan, data=req.data, riwayat=riwayat, intent=intent)
        return ChatResponse(
            jawaban=hasil["jawaban"],
            intent=intent,
            confidence=confidence,
            sumber=hasil["sumber"],
            catatan=f"{catatan}; {hasil['catatan']}" if hasil["catatan"] else catatan,
            forecast=hasil["forecast"],
        )

    if intent == "tanya_produk":
        # Panduan aplikasi & manajemen menu: biarkan retriever memilih dokumen
        # yang relevan (sop_kasir.md, panduan_aplikasi.md, manajemen_menu.md).
        rag_resp = rag_service.answer(req.pertanyaan)
        return ChatResponse(
            jawaban=rag_resp.jawaban,
            intent=intent,
            confidence=confidence,
            sumber=rag_resp.sumber,
            catatan=catatan + (f"; {rag_resp.catatan}" if rag_resp.catatan else ""),
        )

    elif intent == "tanya_penjualan":
        # Pertanyaan metrik/insight (MAPE, jam ramai, saran operasional) bisa
        # dijawab dari basis pengetahuan. Bila data penjualan tersedia, asisten
        # menggabungkannya; bila tidak (mis. kasir), tetap dijawab dari RAG.
        if assistant.butuh_rag(req.pertanyaan, intent):
            riwayat = [r.model_dump() for r in req.riwayat] if req.riwayat else None
            hasil = assistant.jawab(req.pertanyaan, data=req.data, riwayat=riwayat, intent=intent)
            return ChatResponse(
                jawaban=hasil["jawaban"],
                intent=intent,
                confidence=confidence,
                sumber=hasil["sumber"],
                catatan=f"{catatan}; {hasil['catatan']}" if hasil["catatan"] else catatan,
                forecast=hasil["forecast"],
            )

        if req.data is None:
            logger.info("Intent tanya_penjualan tanpa data: %s", req.pertanyaan[:60])
            return ChatResponse(
                jawaban="Untuk menjawab pertanyaan ini saya membutuhkan data penjualan. "
                "Pastikan field 'data' diisi dengan ringkasan penjualan.",
                intent=intent,
                confidence=confidence,
                sumber="ditolak",
                catatan=catatan + "; data tidak tersedia",
            )
        q = req.pertanyaan.lower()
        if not any(k in q for k in KONTEKS):
            logger.info("Intent tanya_penjualan di luar konteks: %s", req.pertanyaan[:60])
            return ChatResponse(
                jawaban="Maaf, saya hanya bisa membantu seputar penjualan dan operasional bisnis.",
                intent=intent,
                confidence=confidence,
                sumber="ditolak",
                catatan=catatan,
            )
        data_json = req.data.model_dump_json(indent=2)
        try:
            text = llm.chat(
                prompts.SYSTEM_PROMPT,
                prompts.build_user_message(prompts.ASK_INSTRUCTION, data_json, req.pertanyaan),
            )
            return ChatResponse(jawaban=text, intent=intent, confidence=confidence, sumber="llm", catatan=catatan)
        except llm.LLMUnavailable as e:
            logger.info("LLM tidak tersedia untuk tanya_penjualan: %s", e)
            return ChatResponse(
                jawaban="Asisten AI sedang tidak tersedia.\n" + fallback.template_summary(req.data),
                intent=intent,
                confidence=confidence,
                sumber="template",
                catatan=f"{catatan}; {e}",
            )

    elif intent == "pemesanan":
        return ChatResponse(
            jawaban=PESAN_PEMESANAN,
            intent=intent,
            confidence=confidence,
            sumber="template",
            catatan=catatan,
        )

    elif intent == "keluhan":
        tiket = None
        try:
            entri = escalation.catat(req.pertanyaan, confidence=confidence)
            tiket = entri["tiket"]
        except OSError as exc:  # disk penuh / izin — jangan sampai 500
            logger.warning("Gagal menyimpan tiket keluhan: %s", exc)

        jawaban = PESAN_KELUHAN
        if tiket:
            jawaban += f"\n\nNomor tiket: {tiket}."
        return ChatResponse(
            jawaban=jawaban,
            intent=intent,
            confidence=confidence,
            sumber="template",
            catatan=catatan + (f"; tiket={tiket}" if tiket else "; tiket gagal dibuat"),
            tiket=tiket,
        )

    else:  # lainnya / tidak_dikenali
        logger.info("Intent %s: %s", intent, req.pertanyaan[:60])
        return ChatResponse(
            jawaban=PESAN_TIDAK_DIKENALI,
            intent=intent,
            confidence=confidence,
            sumber="ditolak",
            catatan=catatan,
        )
