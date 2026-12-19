"""Smoke test kontrak HTTP.

Fokus: endpoint tidak boleh 500 untuk input wajar, auth bekerja, dan cache
tidak menyamar sebagai respons LLM. Panggilan jaringan ke Groq selalu dimock.
"""
import pytest
from fastapi.testclient import TestClient

KEY = {"X-API-Key": "test-key"}


@pytest.fixture()
def client():
    from app.main import _summary_cache, app

    _summary_cache.clear()
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def sample_payload():
    from app.sample_data import SAMPLE

    return {"data": SAMPLE.model_dump()}


def fake_llm(teks="Ringkasan dari LLM (mock)."):
    def _chat(system, user):
        return teks

    return _chat


# ── Auth ─────────────────────────────────────────────────────────────────────


def test_health_public(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert r.json()["auth_enabled"] is True
    assert r.headers.get("X-Request-ID")


@pytest.mark.parametrize(
    "method,path",
    [
        ("post", "/ai/summary"),
        ("post", "/ai/ask"),
        ("post", "/ai/rag/ask"),
        ("post", "/ai/rag/reindex"),
        ("post", "/ai/chat"),
        ("post", "/ai/forecast"),
        ("post", "/ai/intent"),
        ("get", "/ai/keluhan"),
    ],
)
def test_endpoint_wajib_api_key(client, sample_payload, method, path):
    body = None
    if path in ("/ai/summary",):
        body = sample_payload
    elif path == "/ai/ask":
        body = {"pertanyaan": "Berapa omzet?", **sample_payload}
    elif path in ("/ai/rag/ask", "/ai/chat", "/ai/intent"):
        body = {"pertanyaan": "Bagaimana cara mencetak struk?"}
    elif path == "/ai/forecast":
        body = {"hari": 7}

    kwargs = {"json": body} if method == "post" else {}
    r = getattr(client, method)(path, **kwargs)
    assert r.status_code == 401, r.text


def test_api_key_salah_ditolak(client, sample_payload):
    r = client.post("/ai/summary", json=sample_payload, headers={"X-API-Key": "salah"})
    assert r.status_code == 401


# ── Summary + cache ──────────────────────────────────────────────────────────


def test_summary_llm_lalu_cache(client, sample_payload, monkeypatch):
    from app import llm

    monkeypatch.setattr(llm, "chat", fake_llm())

    r1 = client.post("/ai/summary", json=sample_payload, headers=KEY)
    assert r1.status_code == 200, r1.text
    assert r1.json()["sumber"] == "llm"

    r2 = client.post("/ai/summary", json=sample_payload, headers=KEY)
    assert r2.status_code == 200
    assert r2.json()["sumber"] == "cache"
    assert r2.json()["jawaban"] == r1.json()["jawaban"]


def test_summary_fallback_saat_llm_gagal(client, sample_payload, monkeypatch):
    from app import llm

    def gagal(system, user):
        raise llm.LLMUnavailable("mock mati")

    monkeypatch.setattr(llm, "chat", gagal)
    r = client.post("/ai/summary", json=sample_payload, headers=KEY)
    assert r.status_code == 200
    assert r.json()["sumber"] == "template"


def test_summary_payload_rusak_422_bukan_500(client):
    r = client.post("/ai/summary", json={"data": {"total_omzet": -1}}, headers=KEY)
    assert r.status_code == 422


def test_pertanyaan_kosong_422_bukan_500(client):
    r = client.post("/ai/chat", json={"pertanyaan": ""}, headers=KEY)
    assert r.status_code == 422


# ── Validasi silang RingkasanData ────────────────────────────────────────────


def test_validasi_rata_rata_tidak_konsisten(client, sample_payload, monkeypatch):
    from app import llm

    monkeypatch.setattr(llm, "chat", fake_llm())
    payload = sample_payload.copy()
    payload["data"] = {**payload["data"], "rata_rata_per_transaksi": 1}
    r = client.post("/ai/summary", json=payload, headers=KEY)
    assert r.status_code == 422
    assert "rata_rata_per_transaksi" in r.text


def test_validasi_produk_melebihi_total(client, sample_payload):
    payload = sample_payload.copy()
    produk = [dict(p) for p in payload["data"]["produk_terlaris"]]
    produk[0]["omzet"] = 9_000_000_000
    payload["data"] = {**payload["data"], "produk_terlaris": produk}
    r = client.post("/ai/summary", json=payload, headers=KEY)
    assert r.status_code == 422
    assert "produk_terlaris" in r.text


def test_validasi_periode_terbalik(client, sample_payload):
    payload = sample_payload.copy()
    payload["data"] = {
        **payload["data"],
        "periode_mulai": "2026-11-01",
        "periode_selesai": "2026-10-01",
    }
    r = client.post("/ai/summary", json=payload, headers=KEY)
    assert r.status_code == 422
    assert "periode_mulai" in r.text


def test_validasi_kanal_melebihi_transaksi(client, sample_payload):
    payload = sample_payload.copy()
    payload["data"] = {
        **payload["data"],
        "komposisi_kanal": {"Offline": 999, "GoFood": 1},
    }
    r = client.post("/ai/summary", json=payload, headers=KEY)
    assert r.status_code == 422
    assert "komposisi_kanal" in r.text


def test_data_konsisten_lolos(client, sample_payload, monkeypatch):
    from app import llm

    monkeypatch.setattr(llm, "chat", fake_llm())
    r = client.post("/ai/summary", json=sample_payload, headers=KEY)
    assert r.status_code == 200, r.text


# ── Chat: routing intent ─────────────────────────────────────────────────────


@pytest.mark.parametrize(
    "pertanyaan,intent,sumber",
    [
        ("Bagaimana cara mengubah harga menu?", "tanya_produk", "llm"),
        ("Input pesanan 2 porsi paket 22K untuk meja 4", "pemesanan", "template"),
        ("Aplikasi error saat menyimpan transaksi", "keluhan", "template"),
        ("Siapa presiden Indonesia sekarang?", "lainnya", "ditolak"),
    ],
)
def test_chat_routing(client, monkeypatch, pertanyaan, intent, sumber):
    from app import llm
    from app.rag import service as rag_service
    from app.schemas import AIResponse

    monkeypatch.setattr(llm, "chat", fake_llm())
    monkeypatch.setattr(
        rag_service, "answer",
        lambda q, k=3, **kwargs: AIResponse(jawaban="Harga Paket 22K Rp22.000.", sumber="llm"),
    )

    r = client.post("/ai/chat", json={"pertanyaan": pertanyaan}, headers=KEY)
    assert r.status_code == 200, r.text
    body = r.json()
    # Tanpa artefak model, aturan kata kunci mengembalikan "tidak_dikenali"
    # untuk pertanyaan di luar konteks; keduanya dirutekan ke penolakan.
    assert body["intent"] == intent or (
        intent == "lainnya" and body["intent"] == "tidak_dikenali"
    )
    assert body["sumber"] == sumber


def test_chat_penjualan_tanpa_data(client, monkeypatch):
    from app import llm

    monkeypatch.setattr(llm, "chat", fake_llm())
    r = client.post(
        "/ai/chat",
        json={"pertanyaan": "Total omzet minggu ini berapa?"},
        headers=KEY,
    )
    assert r.status_code == 200
    assert r.json()["intent"] == "tanya_penjualan"
    assert r.json()["sumber"] == "ditolak"


def test_chat_penjualan_dengan_data(client, sample_payload, monkeypatch):
    from app import llm

    monkeypatch.setattr(llm, "chat", fake_llm())
    r = client.post(
        "/ai/chat",
        json={"pertanyaan": "Total omzet minggu ini berapa?", **sample_payload},
        headers=KEY,
    )
    assert r.status_code == 200
    assert r.json()["sumber"] == "llm"


def test_chat_kasir_tidak_mendapat_prediksi(client, monkeypatch):
    """Kasir tidak boleh menerima data penjualan/prediksi dari /ai/chat."""
    from app import assistant, main

    monkeypatch.setattr(
        main,
        "classify_intent",
        lambda q: {"intent": "tanya_penjualan", "confidence": 0.95},
    )

    def _tolak_jawab(*args, **kwargs):
        raise AssertionError("kasir tidak boleh masuk ke asisten penjualan")

    monkeypatch.setattr(assistant, "jawab", _tolak_jawab)

    r = client.post(
        "/ai/chat",
        json={"pertanyaan": "prediksi omzet 7 hari", "peran": "kasir"},
        headers=KEY,
    )

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["sumber"] == "ditolak"
    assert body["forecast"] is None
    assert "pemilik usaha" in body["jawaban"]
    assert "dibatasi oleh peran kasir" in (body["catatan"] or "")


# ── Model intent terlatih + tiket keluhan ───────────────────────────────────


def test_intent_model_info(client):
    from app.intent_classifier import MODEL_PATH

    body = client.get("/health").json()
    if not MODEL_PATH.exists():
        assert body["intent_backend"] == "rules"
        pytest.skip("artefak model intent belum dilatih (jalankan scripts.train_intent)")

    assert body["intent_backend"] == "tfidf-logreg"
    model = body["intent_model"]
    assert model["metrics"]["accuracy"] >= 0.80
    assert model["metrics"]["macro_f1"] >= 0.75
    assert model["dataset"]["jumlah"] >= 200


@pytest.mark.parametrize(
    "pertanyaan,intent,tujuan",
    [
        ("Bagaimana cara mengubah harga menu?", "tanya_produk", "rag"),
        ("Input pesanan 2 porsi Paket 22K untuk meja 4", "pemesanan", "kasir"),
        ("Aplikasi error saat menyimpan transaksi", "keluhan", "pemilik_usaha"),
        ("Berapa omzet hari ini?", "tanya_penjualan", "data_penjualan"),
    ],
)
def test_intent_endpoint_routing(client, pertanyaan, intent, tujuan):
    r = client.post("/ai/intent", json={"pertanyaan": pertanyaan}, headers=KEY)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["intent"] == intent, body
    assert body["tujuan"] == tujuan
    assert 0.0 < body["confidence"] <= 1.0
    assert body["backend"] in ("tfidf-logreg", "rules")
    assert set(body["all_scores"]) <= {
        "tanya_produk", "tanya_penjualan", "pemesanan", "keluhan", "lainnya"
    }


def test_keluhan_dibuatkan_tiket_dan_bisa_dibaca_pemilik(client):
    r = client.post(
        "/ai/chat",
        json={"pertanyaan": "Aplikasi error saat menyimpan transaksi"},
        headers=KEY,
    )
    assert r.status_code == 200, r.text
    body = r.json()
    if body["intent"] != "keluhan":
        pytest.skip("contoh tidak dikenali sebagai keluhan oleh backend aktif")

    tiket = body.get("tiket")
    assert tiket and tiket.startswith("KEL-")
    assert tiket in body["jawaban"]

    r = client.get("/ai/keluhan", params={"status": "baru", "limit": 200}, headers=KEY)
    assert r.status_code == 200
    daftar = r.json()
    entri = next((e for e in daftar["keluhan"] if e["tiket"] == tiket), None)
    assert entri is not None, daftar
    assert entri["status"] == "baru"
    assert "error" in entri["teks"]
    assert daftar["jumlah"] >= 1


def test_keluhan_validasi_query(client):
    assert client.get("/ai/keluhan", params={"limit": 0}, headers=KEY).status_code == 422
    assert client.get("/ai/keluhan", params={"status": "ngawur"}, headers=KEY).status_code == 422


def test_tiket_keluhan_bisa_ditandai_selesai_dan_dibuka(client):
    from app import escalation

    entri = escalation.catat("Struk tidak tercetak setelah transaksi", confidence=0.91)

    r = client.patch(
        f"/ai/keluhan/{entri['tiket']}", json={"status": "selesai"}, headers=KEY
    )
    assert r.status_code == 200, r.text
    hasil = r.json()["keluhan"][0]
    assert hasil["status"] == "selesai"
    assert hasil["diperbarui"]

    r = client.get("/ai/keluhan", params={"status": "selesai", "limit": 200}, headers=KEY)
    assert r.status_code == 200
    assert any(e["tiket"] == entri["tiket"] for e in r.json()["keluhan"])

    r = client.patch(
        f"/ai/keluhan/{entri['tiket']}", json={"status": "baru"}, headers=KEY
    )
    assert r.status_code == 200
    assert r.json()["keluhan"][0]["status"] == "baru"


def test_tiket_keluhan_tidak_ditemukan(client):
    r = client.patch(
        "/ai/keluhan/KEL-19700101-XXXX", json={"status": "selesai"}, headers=KEY
    )
    assert r.status_code == 404
    assert "tidak ditemukan" in r.text

    r = client.patch(
        "/ai/keluhan/KEL-19700101-XXXX", json={"status": "ngawur"}, headers=KEY
    )
    assert r.status_code == 422


# ── RAG ──────────────────────────────────────────────────────────────────────


def test_rag_threshold_menolak_skor_rendah(client, monkeypatch):
    from app.rag import service as rag_service, store

    monkeypatch.setattr(store, "search", lambda q, k=3: [("teks", "menu.md", 0.01)])
    r = client.post("/ai/rag/ask", json={"pertanyaan": "Siapa presiden Indonesia?"}, headers=KEY)
    assert r.status_code == 200
    assert r.json()["sumber"] == "ditolak"


def test_reindex_dan_rag_ask(client, monkeypatch):
    from app import llm

    monkeypatch.setattr(llm, "chat", fake_llm("Paket 22K harganya Rp22.000."))

    r = client.post("/ai/rag/reindex", headers=KEY)
    assert r.status_code == 200, r.text
    assert r.json()["jumlah_chunk"] > 0
    assert "hashing" in r.json()["signature"]

    r = client.post("/ai/rag/ask", json={"pertanyaan": "Bagaimana cara mencetak struk?"}, headers=KEY)
    assert r.status_code == 200
    assert r.json()["sumber"] in ("llm", "ditolak")


# ── Asisten terpadu: LLM + RAG + model prediksi ─────────────────────────────


def test_chat_prediksi_memakai_model(client, monkeypatch):
    from app import forecast, llm

    if forecast.load() is None:
        pytest.skip("artefak model belum ada")

    dikirim = {}

    def fake_chat(system, user):
        dikirim["system"] = system
        dikirim["user"] = user
        return "Estimasi omzet 7 hari ke depan sudah dihitung."

    monkeypatch.setattr(llm, "chat", fake_chat)
    r = client.post(
        "/ai/chat", json={"pertanyaan": "Prediksi omzet 7 hari ke depan?"}, headers=KEY
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["sumber"] == "llm"
    assert len(body["forecast"]) == 7
    assert sum(i["prediksi_omzet"] for i in body["forecast"]) > 0
    assert "PREDIKSI OMZET" in dikirim["user"]
    assert "prediksi" in body["catatan"]


def test_chat_prediksi_menggabungkan_rag(client, monkeypatch):
    from app import forecast, llm
    from app.rag import service as rag

    if forecast.load() is None:
        pytest.skip("artefak model belum ada")

    monkeypatch.setattr(
        rag, "retrieve",
        lambda q, k=3, **kwargs: ([("Paket 22K adalah menu terlaris.", "menu.md", 0.62)], 0.62),
    )
    dikirim = {}

    def fake_chat(system, user):
        dikirim["user"] = user
        return "Gabungan prediksi dan menu."

    monkeypatch.setattr(llm, "chat", fake_chat)
    r = client.post(
        "/ai/chat",
        json={"pertanyaan": "Menu apa yang perlu distok minggu depan?"},
        headers=KEY,
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert "BASIS PENGETAHUAN" in dikirim["user"]
    assert "PREDIKSI OMZET" in dikirim["user"]
    assert "menu.md" in body["catatan"]
    assert len(body["forecast"]) == 7


def test_chat_prediksi_fallback_tanpa_llm(client, monkeypatch):
    from app import forecast, llm

    if forecast.load() is None:
        pytest.skip("artefak model belum ada")

    def gagal(system, user):
        raise llm.LLMUnavailable("Groq sedang down")

    monkeypatch.setattr(llm, "chat", gagal)
    r = client.post("/ai/chat", json={"pertanyaan": "Ramalan omzet besok?"}, headers=KEY)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["sumber"] == "template"
    assert "Estimasi omzet" in body["jawaban"]
    assert body["forecast"]


def test_chat_prediksi_tanpa_model_tetap_200(client, monkeypatch):
    from app import forecast

    monkeypatch.setattr(forecast, "load", lambda: None)
    r = client.post("/ai/chat", json={"pertanyaan": "Prediksi omzet minggu depan?"}, headers=KEY)
    assert r.status_code == 200, r.text
    assert "model prediksi tidak tersedia" in r.json()["catatan"]


def test_ask_prediksi_memakai_asisten_terpadu(client, sample_payload, monkeypatch):
    from app import forecast, llm

    if forecast.load() is None:
        pytest.skip("artefak model belum ada")

    dikirim = {}

    def fake_chat(system, user):
        dikirim["user"] = user
        return "Prediksi dan data penjualan sudah digabung."

    monkeypatch.setattr(llm, "chat", fake_chat)
    r = client.post(
        "/ai/ask",
        json={"pertanyaan": "Prediksi omzet 7 hari ke depan?", **sample_payload},
        headers=KEY,
    )
    assert r.status_code == 200, r.text
    assert "PREDIKSI OMZET" in dikirim["user"]
    assert "DATA PENJUALAN" in dikirim["user"]

# ── Forecast (model notebook CRISP-DM) ───────────────────────────────────────


def _riwayat_7_hari(mulai="2026-11-01"):
    from datetime import date, timedelta

    awal = date.fromisoformat(mulai)
    return [
        {"tanggal": (awal + timedelta(days=i)).isoformat(), "omzet": 1_500_000 + i * 10_000}
        for i in range(7)
    ]


def test_forecast_default_memakai_riwayat_artefak(client):
    from app import forecast

    if forecast.load() is None:
        pytest.skip("artefak model belum ada; jalankan scripts.train_model")

    r = client.post("/ai/forecast", json={"hari": 7}, headers=KEY)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["model"]["nama_model"] == "Linear Regression"
    assert len(body["forecast"]) == 7
    assert body["total_omzet"] > 0
    assert all(item["prediksi_omzet"] >= 0 for item in body["forecast"])
    assert all(item["estimasi_transaksi"] >= 0 for item in body["forecast"])


def test_forecast_tidak_memunculkan_warning_nama_fitur(client):
    import warnings

    from app import forecast

    if forecast.load() is None:
        pytest.skip("artefak model belum ada; jalankan scripts.train_model")

    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        r = client.post("/ai/forecast", json={"hari": 7}, headers=KEY)

    assert r.status_code == 200, r.text
    assert not [w for w in caught if "feature names" in str(w.message)]


def test_prediksi_satu_mendukung_model_bernama_kolom():
    import warnings

    import pandas as pd
    from sklearn.linear_model import LinearRegression

    from app import forecast

    X = pd.DataFrame({"a": [1.0, 2.0, 3.0, 4.0], "b": [0.0, 1.0, 0.0, 1.0]})
    model = LinearRegression().fit(X, [2.0, 4.0, 6.0, 8.0])

    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        hasil = forecast._prediksi_satu(model, ["a", "b"], {"a": 5.0, "b": 1.0})

    assert hasil == pytest.approx(10.0)
    assert not caught


def test_forecast_memakai_riwayat_dari_pemanggil(client):
    r = client.post(
        "/ai/forecast",
        json={"hari": 3, "riwayat": _riwayat_7_hari("2026-11-01")},
        headers=KEY,
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["mulai"] == "2026-11-08"
    assert [i["tanggal"] for i in body["forecast"]] == [
        "2026-11-08", "2026-11-09", "2026-11-10"
    ]
    assert [i["hari"] for i in body["forecast"]] == ["Minggu", "Senin", "Selasa"]


@pytest.mark.parametrize("hari", [0, 31, -1])
def test_forecast_hari_di_luar_batas_422(client, hari):
    r = client.post("/ai/forecast", json={"hari": hari}, headers=KEY)
    assert r.status_code == 422


def test_forecast_riwayat_kurang_7_hari_422(client):
    riwayat = _riwayat_7_hari()[:6]
    r = client.post("/ai/forecast", json={"riwayat": riwayat}, headers=KEY)
    assert r.status_code == 422
    assert "minimal 7" in r.text


def test_forecast_riwayat_bolong_422(client):
    riwayat = _riwayat_7_hari("2026-10-31")
    riwayat.append({"tanggal": "2026-11-08", "omzet": 1_000_000})
    r = client.post("/ai/forecast", json={"riwayat": riwayat}, headers=KEY)
    assert r.status_code == 422
    assert "berurutan" in r.text


def test_forecast_mulai_sebelum_riwayat_422(client):
    r = client.post(
        "/ai/forecast",
        json={"mulai": "2026-10-31", "riwayat": _riwayat_7_hari("2026-11-01")},
        headers=KEY,
    )
    assert r.status_code == 422
    assert "harus setelah" in r.text


def test_forecast_tanpa_model_503(client, monkeypatch):
    from app import forecast

    monkeypatch.setattr(forecast, "load", lambda: None)
    r = client.post("/ai/forecast", json={"hari": 7}, headers=KEY)
    assert r.status_code == 503
    assert "train_model" in r.text


def test_health_memuat_info_model_forecast(client):
    from app import forecast

    if forecast.load() is None:
        pytest.skip("artefak model belum ada")

    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["forecast_model"]["nama_model"] == "Linear Regression"


# ── Shim OpenAI-compatible (/v1/...) ─────────────────────────────────────────


def test_v1_models_butuh_auth(client):
    assert client.get("/v1/models").status_code == 401
    assert (
        client.get("/v1/models", headers={"Authorization": "Bearer salah"}).status_code
        == 401
    )


def test_v1_models_daftar_model(client):
    r = client.get("/v1/models", headers={"Authorization": "Bearer test-key"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["object"] == "list"
    assert body["data"] and body["data"][0]["id"]
    assert body["data"][0]["owned_by"] == "capstone-ai-service"


def test_v1_chat_completions_diteruskan_ke_groq(client, monkeypatch):
    import httpx

    ditangkap = {}

    class FakeResponse:
        status_code = 200
        text = ""

        def json(self):
            return {
                "id": "chatcmpl-test",
                "object": "chat.completion",
                "choices": [
                    {
                        "index": 0,
                        "message": {"role": "assistant", "content": "Halo dari Groq."},
                        "finish_reason": "stop",
                    }
                ],
            }

    class FakeAsyncClient:
        def __init__(self, *a, **k):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def post(self, url, json=None, headers=None):
            ditangkap["url"] = url
            ditangkap["payload"] = json
            ditangkap["headers"] = headers
            return FakeResponse()

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)
    r = client.post(
        "/v1/chat/completions",
        headers={"Authorization": "Bearer test-key"},
        json={
            "model": "nama-model-yang-di-hardcode-klien",
            "messages": [{"role": "user", "content": "Halo"}],
        },
    )
    assert r.status_code == 200, r.text
    assert r.json()["choices"][0]["message"]["content"] == "Halo dari Groq."
    assert ditangkap["url"].endswith("/chat/completions")
    assert ditangkap["payload"]["messages"][0]["content"] == "Halo"
    # Model klien dipetakan ke model server agar klien yang hardcode tetap jalan.
    assert ditangkap["payload"]["model"] != "nama-model-yang-di-hardcode-klien"
    assert ditangkap["headers"]["Authorization"].startswith("Bearer ")


def test_v1_chat_completions_messages_kosong_400(client):
    r = client.post(
        "/v1/chat/completions",
        headers={"Authorization": "Bearer test-key"},
        json={"messages": []},
    )
    assert r.status_code == 400
    assert "messages" in r.json()["error"]["message"]

