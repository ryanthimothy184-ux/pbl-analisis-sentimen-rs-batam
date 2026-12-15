"""Skrip pelatihan model offline (TF-IDF bigram + LogisticRegression).

Menjaga pemisahan arsitektur sesuai web/AGENTS.md: seluruh pelatihan
dilakukan secara offline di sini dan mengekspor artefak ke models/.

Jalankan dari root repo:
    .venv/Scripts/python.exe notebook/train_model.py
"""

from __future__ import annotations

import argparse
import csv
import os
import pickle
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from api.preprocessing import preprocess  # noqa: E402

RAW_CSV = ROOT / "data" / "raw" / "raw_data-review_rs.csv"
MODEL_OUT = ROOT / "models" / "model.pkl"
TFIDF_OUT = ROOT / "models" / "tfidf.pkl"

# Kalimat jangkar netral/campuran untuk menutup kelangkaan frasa netral murni
# (mis. "biasa saja") pada korpus mentah, hanya ditambahkan ke split latih.
NEUTRAL_ANCHORS_RAW = [
    "Pelayanan biasa saja",
    "Biasa saja sih pelayanannya",
    "Pelayanan rumah sakit standar saja",
    "Standar seperti rumah sakit pada umumnya",
    "Standar seperti rumah sakit pada umumnya, lokasi strategis di Batam.",
    "Cukup memadai, tidak ada yang istimewa",
    "Pelayanan cukup baik tapi antre agak lama",
    "Dokternya ramah tapi pendaftaran agak lambat",
    "Fasilitas lengkap tapi parkir sempit",
    "Tidak buruk tapi juga tidak terlalu bagus",
    "Pelayanan lumayan, tidak cepat tapi tidak terlalu lama",
    "Biasa aja, sesuai standar layanan rumah sakit",
    "Cukup oke walau antrean obat agak lama",
    "Perawat baik namun ruang tunggu kurang luas",
    "Standar saja, tidak mengecewakan tapi biasa saja",
    "Dokter bagus tapi biaya administrasi agak lama",
    "Lumayan membantu meskipun masih perlu perbaikan antrean",
    "Pelayanan rata-rata, cukup untuk berobat jalan",
    "Tidak terlalu ramah tapi masih sopan dan cukup jelas",
]


def load_dataset(preprocessed_csv: Path | None) -> tuple[list[str], list[str]]:
    texts: list[str] = []
    labels: list[str] = []

    if preprocessed_csv is not None:
        with open(preprocessed_csv, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                clean = (row.get("clean") or "").strip()
                lbl = (row.get("label") or "").strip().lower()
                if clean and lbl in {"negatif", "netral", "positif"}:
                    texts.append(clean)
                    labels.append(lbl)
        return texts, labels

    with open(RAW_CSV, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            clean = preprocess(row.get("review") or "")
            if not clean:
                continue
            b = int(float(row["bintang"]))
            lbl = "negatif" if b <= 2 else ("netral" if b == 3 else "positif")
            texts.append(clean)
            labels.append(lbl)
    return texts, labels


def build_training_set(
    X_train: list[str], y_train: list[str], target_netral: int = 400, seed: int = 42
) -> tuple[list[str], list[str]]:
    rng = np.random.default_rng(seed)
    idx_net = [i for i, lbl in enumerate(y_train) if lbl == "netral"]
    extra_n = max(0, target_netral - len(idx_net))
    extra_idx = rng.choice(idx_net, size=extra_n, replace=True) if extra_n else []

    anchors = [c for c in (preprocess(t) for t in NEUTRAL_ANCHORS_RAW) if c]
    anchor_mult = 6

    X_aug = list(X_train) + [X_train[i] for i in extra_idx] + anchors * anchor_mult
    y_aug = (
        list(y_train)
        + [y_train[i] for i in extra_idx]
        + ["netral"] * (len(anchors) * anchor_mult)
    )
    return X_aug, y_aug


def make_vectorizer() -> TfidfVectorizer:
    return TfidfVectorizer(
        max_features=15000,
        ngram_range=(1, 2),
        sublinear_tf=True,
        min_df=2,
    )


def make_classifier() -> LogisticRegression:
    return LogisticRegression(
        class_weight={"negatif": 1.2, "netral": 2.8, "positif": 1.0},
        C=2.0,
        max_iter=1000,
        random_state=42,
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--preprocessed-csv", type=Path, default=None)
    args = parser.parse_args()

    texts, labels = load_dataset(args.preprocessed_csv)
    print(f"Dataset termuat: {len(texts)} baris | {dict(Counter(labels))}")

    # 1. Evaluasi jujur pada split 80/20 stratified (tanpa data leakage TF-IDF)
    X_tr, X_te, y_tr, y_te = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    X_tr_aug, y_tr_aug = build_training_set(X_tr, y_tr, target_netral=400, seed=42)

    eval_vec = make_vectorizer()
    X_tr_v = eval_vec.fit_transform(X_tr_aug)
    X_te_v = eval_vec.transform(X_te)

    eval_clf = make_classifier()
    eval_clf.fit(X_tr_v, y_tr_aug)
    y_pred = eval_clf.predict(X_te_v)

    print(
        f"\n=== Evaluasi Test Set (1.286 data uji asli) ===\n"
        f"Accuracy : {accuracy_score(y_te, y_pred):.4f}\n"
        f"F1-macro : {f1_score(y_te, y_pred, average='macro'):.4f}\n"
    )
    print(classification_report(y_te, y_pred, digits=3))

    # 2. Latih model produksi final pada seluruh dataset + penyeimbangan kelas netral
    X_full_aug, y_full_aug = build_training_set(texts, labels, target_netral=500, seed=42)
    prod_vec = make_vectorizer()
    X_full_v = prod_vec.fit_transform(X_full_aug)

    prod_clf = make_classifier()
    prod_clf.fit(X_full_v, y_full_aug)

    os.makedirs(MODEL_OUT.parent, exist_ok=True)
    with open(MODEL_OUT, "wb") as f:
        pickle.dump(prod_clf, f)
    with open(TFIDF_OUT, "wb") as f:
        pickle.dump(prod_vec, f)

    print(f"Artefak tersimpan: {MODEL_OUT} dan {TFIDF_OUT}")


if __name__ == "__main__":
    main()
