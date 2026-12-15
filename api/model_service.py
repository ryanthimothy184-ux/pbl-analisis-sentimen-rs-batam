"""Memuat artefak model terlatih dan menjalankan inferensi (tanpa retrain)."""

from __future__ import annotations

import os
import pickle
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .preprocessing import preprocess

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = Path(os.getenv("MODEL_PATH", ROOT / "models" / "model.pkl"))
TFIDF_PATH = Path(os.getenv("TFIDF_PATH", ROOT / "models" / "tfidf.pkl"))


@dataclass
class Prediksi:
    sentimen: str          # POSITIF | NETRAL | NEGATIF
    keyakinan: float       # 0-100 (%), softmax dari skor LinearSVC
    skor: dict[str, float]  # keyakinan per kelas (%)
    teks_bersih: str


class SentimenModel:
    def __init__(self, model_path: Path = MODEL_PATH, tfidf_path: Path = TFIDF_PATH):
        # Artefak ini dihasilkan sendiri oleh tim dari notebook training (tepercaya).
        with open(model_path, "rb") as f:
            self.clf = pickle.load(f)
        with open(tfidf_path, "rb") as f:
            self.tfidf = pickle.load(f)
        self.kelas = [str(k).upper() for k in self.clf.classes_]

    def predict(self, teks_list: list[str]) -> list[Prediksi]:
        bersih = [preprocess(t) for t in teks_list]
        hasil: list[Prediksi | None] = [None] * len(bersih)
        idx_valid = [i for i, b in enumerate(bersih) if b]
        if idx_valid:
            X = self.tfidf.transform([bersih[i] for i in idx_valid])
            if hasattr(self.clf, "predict_proba"):
                p = self.clf.predict_proba(X)
            else:
                d = self.clf.decision_function(X)
                e = np.exp(d - d.max(axis=1, keepdims=True))
                p = e / e.sum(axis=1, keepdims=True)
            for row, i in enumerate(idx_valid):
                k = int(p[row].argmax())
                hasil[i] = Prediksi(
                    sentimen=self.kelas[k],
                    keyakinan=round(float(p[row][k]) * 100, 1),
                    skor={c: round(float(p[row][j]) * 100, 1) for j, c in enumerate(self.kelas)},
                    teks_bersih=bersih[i],
                )
        return hasil  # type: ignore[return-value]  (None = teks kosong setelah preprocessing)
