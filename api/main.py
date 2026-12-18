"""Layanan inferensi FastAPI - Analisis Sentimen Ulasan RS Batam.

Hanya memuat model terlatih dan memprediksi. TIDAK ada endpoint retrain
(aturan di web/AGENTS.md).

Dua cara menjalankan (dari root repo):
    uvicorn api.main:app --reload --port 8000
    python api/main.py
"""

from __future__ import annotations

import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Dukung `python api/main.py` (skrip) sekaligus `uvicorn api.main:app` (paket).
# Saat dijalankan sebagai skrip, root repo belum ada di sys.path sehingga
# `import api` gagal; tambahkan root repo lebih dulu.
if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from api.model_service import SentimenModel  # noqa: E402

MAKS_BATCH = 1000
MAKS_PANJANG = 5000
PESAN_KOSONG = "Ulasan tidak memuat kata yang dapat dianalisis."

_state: dict[str, SentimenModel] = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        _state["model"] = SentimenModel()
    except RuntimeError as exc:
        # Biarkan uvicorn berhenti dengan pesan yang jelas, bukan traceback acak.
        raise RuntimeError(f"Gagal menyiapkan layanan inferensi: {exc}") from exc
    yield
    _state.clear()


app = FastAPI(title="API Analisis Sentimen RS Batam", version="1.0.0", lifespan=lifespan)

origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class UlasanIn(BaseModel):
    ulasan: str = Field(..., max_length=MAKS_PANJANG)


class BatchIn(BaseModel):
    ulasan: list[str] = Field(..., min_length=1, max_length=MAKS_BATCH)


class HasilOut(BaseModel):
    sentimen: str
    keyakinan: float
    skor: dict[str, float]


class HasilBatchItem(BaseModel):
    sentimen: str | None
    keyakinan: float | None
    skor: dict[str, float] | None
    error: str | None = None


def _model() -> SentimenModel:
    model = _state.get("model")
    if model is None:
        raise HTTPException(
            status_code=503,
            detail="Model belum siap. Pastikan artefak model berhasil dimuat.",
        )
    return model


@app.get("/health")
def health():
    model = _model()
    return {
        "status": "ok",
        "kelas": model.kelas,
        "model": model.nama_model,
        "jumlah_fitur": model.jumlah_fitur,
    }


@app.post("/predict", response_model=HasilOut)
def predict(body: UlasanIn):
    hasil = _model().predict([body.ulasan])[0]
    if hasil is None:
        raise HTTPException(status_code=422, detail=PESAN_KOSONG)
    return HasilOut(sentimen=hasil.sentimen, keyakinan=hasil.keyakinan, skor=hasil.skor)


@app.post("/predict/batch", response_model=list[HasilBatchItem])
def predict_batch(body: BatchIn):
    if any(len(t) > MAKS_PANJANG for t in body.ulasan):
        raise HTTPException(status_code=422, detail=f"Panjang ulasan maksimal {MAKS_PANJANG} karakter.")
    out = []
    for h in _model().predict(body.ulasan):
        if h is None:
            out.append(HasilBatchItem(sentimen=None, keyakinan=None, skor=None, error=PESAN_KOSONG))
        else:
            out.append(HasilBatchItem(sentimen=h.sentimen, keyakinan=h.keyakinan, skor=h.skor))
    return out


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("API_HOST", "127.0.0.1")
    port = int(os.getenv("API_PORT", "8000"))
    try:
        uvicorn.run("api.main:app", host=host, port=port)
    except (OSError, SystemExit) as exc:
        # Kasus paling umum: port sudah dipakai instance lain (mis. server lama
        # masih hidup). Beri petunjuk alih-alih traceback mentah.
        alasan = getattr(exc, "strerror", None) or "port kemungkinan sudah dipakai proses lain"
        raise SystemExit(
            f"Gagal menjalankan API di http://{host}:{port} ({alasan}).\n"
            f"Cek proses yang memakai port: netstat -ano | findstr :{port}\n"
            f"Atau pakai port lain: set API_PORT=8001  (PowerShell: $env:API_PORT=8001)"
        ) from exc
