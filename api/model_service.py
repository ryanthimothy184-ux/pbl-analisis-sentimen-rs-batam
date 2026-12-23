"""Memuat artefak model terlatih dan menjalankan inferensi (tanpa retrain)."""

from __future__ import annotations

import os
import pickle
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.pipeline import Pipeline

from .preprocessing import preprocess, pulihkan_cache_regex

ROOT = Path(__file__).resolve().parent.parent


def _path_artefak(nama_env: str, bawaan: Path) -> Path:
    """Path dari environment variable; path relatif dihitung dari root repo.

    Tanpa ini, path relatif mengikuti CWD sehingga `python api/main.py`,
    `uvicorn` dari folder lain, atau pytest bisa memuat file yang salah.
    """
    nilai = os.getenv(nama_env, "").strip()
    if not nilai:
        return bawaan
    path = Path(nilai).expanduser()
    return path if path.is_absolute() else (ROOT / path)


MODEL_PATH = _path_artefak("MODEL_PATH", ROOT / "models" / "baseline_model.joblib")
TFIDF_PATH = _path_artefak("TFIDF_PATH", ROOT / "models" / "tfidf.pkl")


def _muat_pickle(path: Path, label: str) -> Any:
    if not path.is_file():
        raise RuntimeError(
            f"Artefak {label} tidak ditemukan di {path}. "
            "Pastikan file model sudah ada atau atur MODEL_PATH/TFIDF_PATH."
        )
    try:
        with open(path, "rb") as f:
            return pickle.load(f)
    except (pickle.UnpicklingError, EOFError, ValueError) as exc:
        # .joblib disimpan via joblib.dump (kompresi), bukan plain pickle.
        try:
            import joblib

            return joblib.load(path)
        except Exception as exc2:
            raise RuntimeError(
                f"Gagal memuat artefak {label} dari {path}: {exc2}. "
                "Pastikan scikit-learn sama dengan versi saat model dilatih "
                "(lihat api/requirements.txt)."
            ) from exc2


@dataclass
class Prediksi:
    sentimen: str          # POSITIF | NETRAL | NEGATIF
    keyakinan: float       # 0-100 (%), dari predict_proba (fallback: softmax decision_function)
    skor: dict[str, float]  # keyakinan per kelas (%)
    teks_bersih: str


class SentimenModel:
    def __init__(self, model_path: Path = MODEL_PATH, tfidf_path: Path = TFIDF_PATH):
        # Artefak ini dihasilkan sendiri oleh tim dari notebook training (tepercaya).
        self.clf = _muat_pickle(model_path, "model")
        self.tfidf = _muat_pickle(tfidf_path, "TFIDF") if tfidf_path.is_file() else None
        self._is_pipeline = isinstance(self.clf, Pipeline)
        if self._is_pipeline:
            final = self.clf.named_steps.get("svm") or list(self.clf.named_steps.values())[-1]
            kelas_src = getattr(final, "classes_", final.classes_)
        else:
            if not hasattr(self.clf, "predict") or self.tfidf is None or not hasattr(self.tfidf, "transform"):
                raise RuntimeError(
                    f"Artefak model di {model_path} dan {tfidf_path} tidak lengkap: "
                    f"estimator {type(self.clf).__name__}, vektorisasi {type(self.tfidf).__name__}."
                )
            kelas_src = self.clf.classes_
        pulihkan_cache_regex()
        self.kelas = [str(k).upper() for k in kelas_src]

    @property
    def nama_model(self) -> str:
        """Nama kelas estimator, mis. ``LogisticRegression``."""
        if self._is_pipeline:
            final = self.clf.named_steps.get("svm") or list(self.clf.named_steps.values())[-1]
            return type(final).__name__
        return type(self.clf).__name__

    @property
    def jumlah_fitur(self) -> int | None:
        if self._is_pipeline:
            final = self.clf.named_steps.get("svm") or list(self.clf.named_steps.values())[-1]
            coef = getattr(final, "coef_", None)
            return int(coef.shape[1]) if coef is not None else None
        kosakata = getattr(self.tfidf, "vocabulary_", None)
        if kosakata is not None:
            return len(kosakata)
        return getattr(self.tfidf, "max_features", None)

    def _probabilitas(self, X) -> np.ndarray:
        """Probabilitas per kelas, selalu 2 dimensi (baris = ulasan)."""
        if hasattr(self.clf, "predict_proba"):
            return np.asarray(self.clf.predict_proba(X), dtype=float)

        # Model tanpa predict_proba (mis. LinearSVC): pendekatan softmax.
        # Pipeline (joblib) menerima teks mentah dan sudah punya tfidf internal.
        d = np.asarray(self.clf.decision_function(X), dtype=float)
        if d.ndim == 1:  # model biner: satu skor per baris
            d = np.column_stack([-d, d])
        e = np.exp(d - d.max(axis=1, keepdims=True))
        return e / e.sum(axis=1, keepdims=True)

    def predict(self, teks_list: list[str]) -> list[Prediksi]:
        bersih = [preprocess(t) for t in teks_list]
        hasil: list[Prediksi | None] = [None] * len(bersih)
        idx_valid = [i for i, b in enumerate(bersih) if b]
        if idx_valid:
            teks_valid = [bersih[i] for i in idx_valid]
            if self._is_pipeline:
                p = self._probabilitas(teks_valid)
            else:
                X = self.tfidf.transform(teks_valid)
                p = self._probabilitas(X)
            for row, i in enumerate(idx_valid):
                k = int(p[row].argmax())
                hasil[i] = Prediksi(
                    sentimen=self.kelas[k],
                    keyakinan=round(float(p[row][k]) * 100, 1),
                    skor={c: round(float(p[row][j]) * 100, 1) for j, c in enumerate(self.kelas)},
                    teks_bersih=bersih[i],
                )
        return hasil  # type: ignore[return-value]  (None = teks kosong setelah preprocessing)
