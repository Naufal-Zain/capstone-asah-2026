"""Shim OpenAI-compatible minimal.

Beberapa klien (Open WebUI, Chatbox, Continue, OpenAI SDK, dsb.) melakukan
probe `GET /v1/models` sebelum bisa dipakai. Service ini bukan server LLM,
tetapi shim ini membuat klien tersebut tidak 404 dan meneruskan permintaan
chat ke Groq memakai API key yang sudah tersimpan di server.

Endpoint:
    GET  /v1/models
    GET  /v1/models/{model_id}
    POST /v1/chat/completions   (mendukung stream=true)

Autentikasi: `X-API-Key` atau `Authorization: Bearer <AI_SERVICE_KEY>`.
Model yang diminta klien selalu dipetakan ke `OPENAI_COMPAT_MODEL`
(default: `GROQ_MODEL`), supaya klien yang menghardcode nama model tetap jalan.
"""
from __future__ import annotations

import logging
import os

import httpx
from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse, StreamingResponse

from . import auth, llm

logger = logging.getLogger(__name__)

router = APIRouter()


def _model_id() -> str:
    return os.getenv("OPENAI_COMPAT_MODEL") or os.getenv(
        "GROQ_MODEL", "llama-3.3-70b-versatile"
    )


def _model_card(model_id: str) -> dict:
    return {
        "id": model_id,
        "object": "model",
        "created": 0,
        "owned_by": "capstone-ai-service",
    }


def _error(pesan: str, status: int, tipe: str = "invalid_request_error") -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"error": {"message": pesan, "type": tipe, "code": None}},
    )


def _upstream_response(r: httpx.Response) -> JSONResponse:
    try:
        body = r.json()
    except ValueError:
        body = {
            "error": {
                "message": (r.text or "").strip()[:200] or "Groq tidak mengembalikan JSON",
                "type": "upstream_error",
                "code": None,
            }
        }
    return JSONResponse(content=body, status_code=r.status_code)


def _get_headers() -> dict[str, str] | JSONResponse:
    try:
        return llm.request_headers()
    except llm.LLMUnavailable as e:
        if "Batas" in str(e):
            return _error(str(e), 429, "rate_limit_error")
        return _error(str(e), 503, "service_unavailable")


@router.get("/v1/models", dependencies=[Depends(auth.verify_api_key_or_bearer)])
def list_models():
    """Daftar model yang bisa dipakai klien OpenAI-compatible."""
    return {"object": "list", "data": [_model_card(_model_id())]}


@router.get("/v1/models/{model_id}", dependencies=[Depends(auth.verify_api_key_or_bearer)])
def get_model(model_id: str):
    if model_id != _model_id():
        return _error(f"Model '{model_id}' tidak ditemukan", 404, "model_not_found")
    return _model_card(model_id)


@router.post("/v1/chat/completions", dependencies=[Depends(auth.verify_api_key_or_bearer)])
async def chat_completions(request: Request):
    """Teruskan chat completion ke Groq (format OpenAI)."""
    try:
        payload = await request.json()
    except ValueError:
        return _error("Body harus berupa JSON", 400)

    if not isinstance(payload, dict):
        return _error("Body harus berupa objek JSON", 400)

    messages = payload.get("messages")
    if not isinstance(messages, list) or not messages:
        return _error("Field 'messages' wajib berupa array dan tidak boleh kosong", 400)

    payload["model"] = _model_id()
    stream = bool(payload.get("stream"))
    timeout = llm.timeout_seconds()

    headers = _get_headers()
    if isinstance(headers, JSONResponse):
        return headers

    if stream:
        return await _stream_completion(payload, headers, timeout)

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            r = await client.post(llm.GROQ_URL, json=payload, headers=headers)
    except httpx.TimeoutException:
        return _error("Groq timeout", 504, "timeout_error")
    except httpx.HTTPError as e:
        return _error(f"Gagal menghubungi Groq: {type(e).__name__}", 502, "upstream_error")

    if r.status_code >= 400:
        logger.warning("Groq menolak /v1/chat/completions: %s %s", r.status_code, llm.error_detail(r))
    return _upstream_response(r)


async def _stream_completion(payload: dict, headers: dict, timeout: float):
    client = httpx.AsyncClient(timeout=timeout)
    req = client.build_request("POST", llm.GROQ_URL, json=payload, headers=headers)
    try:
        r = await client.send(req, stream=True)
    except httpx.TimeoutException:
        await client.aclose()
        return _error("Groq timeout", 504, "timeout_error")
    except httpx.HTTPError as e:
        await client.aclose()
        return _error(f"Gagal menghubungi Groq: {type(e).__name__}", 502, "upstream_error")

    if r.status_code >= 400:
        await r.aread()
        hasil = _upstream_response(r)
        await r.aclose()
        await client.aclose()
        return hasil

    async def iterator():
        try:
            async for chunk in r.aiter_raw():
                yield chunk
        finally:
            await r.aclose()
            await client.aclose()

    return StreamingResponse(
        iterator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
