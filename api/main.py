"""Layanan inferensi FastAPI - Analisis Sentimen Ulasan RS Batam.

Hanya memuat model terlatih dan memprediksi. TIDAK ada endpoint retrain
(aturan di web/AGENTS.md).

Jalankan dari root repo:
    uvicorn api.main:app --reload --port 8000
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .model_service import SentimenModel

MAKS_BATCH = 1000
MAKS_PANJANG = 5000
PESAN_KOSONG = "Ulasan tidak memuat kata yang dapat dianalisis."

_state: dict[str, SentimenModel] = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    _state["model"] = SentimenModel()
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
    return _state["model"]


@app.get("/health")
def health():
    return {"status": "ok", "kelas": _model().kelas}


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
