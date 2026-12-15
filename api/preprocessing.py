"""Preprocessing teks untuk inferensi.

Mengikuti urutan pada notebook/preprocessing_batam_reviews_v4.ipynb supaya
input saat inferensi sama dengan data saat model dilatih:

  pembersihan awal -> lowercase + hanya a-z -> kata kasar -> normalisasi
  -> stopword removal -> stemming Sastrawi
"""

from __future__ import annotations

import html
import re
from functools import lru_cache
from pathlib import Path

from Sastrawi.Stemmer.StemmerFactory import StemmerFactory

RESOURCES = Path(__file__).parent / "resources"

BUKAN_NAMA = (
    r"(?:Umum|Gigi|Spesialis|Anak|Bedah|Jaga|Kandungan|Saraf|Mata|Jantung|Paru|"
    r"Kulit|Penyakit|Obgyn|Sp|Ugd|Igd|Poli|Ahli|Muda|Senior)"
)
POLA_DR = re.compile(r"\b((?i:drg|dr))\.?\s*(?!" + BUKAN_NAMA + r"\b)[A-Z][a-z]+")
POLA_NAKES = re.compile(
    r"\b((?i:dokter|suster|sus|bidan|perawat|ners))\s+(?!" + BUKAN_NAMA + r"\b)[A-Z][a-z]+"
)

KATA_KASAR = {
    "anjing", "bangsat", "bajingan", "goblok", "tolol", "bego", "brengsek",
    "kampret", "sialan", "sial", "babi", "asu", "tai", "jancok", "kontol", "memek",
}

NORMALISASI = {
    "gercep": "cepat", "gercap": "cepat", "sat": "cepat", "set": "cepat",
    "bgt": "banget", "bngt": "banget", "bgs": "bagus", "bgus": "bagus",
    "ga": "tidak", "gak": "tidak", "gk": "tidak", "tdk": "tidak", "nggak": "tidak",
    "br": "bener", "ngak": "tidak", "tak": "tidak", "g": "tidak",
    "yg": "yang", "dgn": "dengan", "dg": "dengan", "sy": "saya", "sya": "saya",
    "klo": "kalau", "kalo": "kalau", "klw": "kalau", "udh": "sudah", "uda": "sudah",
    "udah": "sudah", "blm": "belum", "krn": "karena", "karna": "karena", "tp": "tapi",
    "jutek": "ketus", "judes": "ketus", "cetus": "ketus", "lelet": "lambat",
    "ngaret": "lambat", "rs": "rumah sakit", "rsu": "rumah sakit", "dr": "dokter",
    "drg": "dokter", "sus": "suster", "ugd": "igd",
    "trimakasih": "terima kasih", "makasih": "terima kasih", "thanks": "terima kasih",
    "recommended": "rekomendasi", "rekomended": "rekomendasi", "rekomen": "rekomendasi",
    "rekom": "rekomendasi", "recomended": "rekomendasi", "direkom": "direkomendasi",
    "helpfull": "membantu", "helpful": "membantu", "best": "terbaik", "good": "bagus",
    "ramahh": "ramah", "baguss": "bagus", "nyaa": "nya", "cbaik": "baik",
    "aja": "saja", "standart": "standar", "standard": "standar",
    "is": "", "the": "",
}

# Negasi/penguat/penanda netral-kontras yang sengaja TIDAK dibuang sebagai stopword.
PERTAHANKAN = {
    "tidak", "tak", "bukan", "belum", "jangan", "kurang", "sangat", "banget",
    "tanpa", "baik", "lama", "sekali", "paling", "lebih",
    "biasa", "saja", "cukup", "standar", "lumayan", "tapi", "tetapi", "namun",
    "agak", "sedikit", "terlalu", "rata",
}
TAMBAHAN = {"nama", "nya"}

PENGECUALIAN_STEM = {
    "perawat": "perawat", "perawatnya": "perawat", "penangannya": "penanganan",
    "penanganan": "penanganan", "pengunjung": "pengunjung",
    "memadai": "memadai", "standar": "standar", "biasa": "biasa",
    "lumayan": "lumayan", "terlalu": "terlalu",
}


def _muat_stopword() -> frozenset[str]:
    berkas = RESOURCES / "stopwords_id_nltk.txt"
    kata = {w.strip() for w in berkas.read_text(encoding="utf-8").splitlines() if w.strip()}
    return frozenset((kata - PERTAHANKAN) | TAMBAHAN)


STOP_WORDS = _muat_stopword()
_stemmer = StemmerFactory().create_stemmer()


@lru_cache(maxsize=50_000)
def _stem(kata: str) -> str:
    return PENGECUALIAN_STEM.get(kata) or _stemmer.stem(kata)


def bersihkan_awal(teks: str) -> str:
    t = html.unescape(teks)
    if "(Diterjemahkan oleh Google)" in t and "(Asli)" in t:
        t = t.split("(Asli)", 1)[1]
    t = re.sub(r"https?://\S+|www\.\S+", " ", t)
    t = re.sub(r"(?:\+?62|0)8\d{8,11}", " ", t)
    t = POLA_DR.sub(r"\1 <nama>", t)
    t = POLA_NAKES.sub(r"\1 <nama>", t)
    t = re.sub(r"([a-zA-Z])\1{2,}", r"\1", t)
    return t.strip()


def _normalisasi(teks: str) -> str:
    kata = []
    for w in teks.split():
        w = re.sub(r"([hs])\1+$", r"\1", w)
        kata.append(NORMALISASI.get(w, w))
    return " ".join(" ".join(kata).split())


def preprocess(teks: str) -> str:
    """Kembalikan teks siap-TF-IDF. String kosong bila tidak ada kata bermakna."""
    t = bersihkan_awal(teks).lower()
    t = re.sub(r"[^a-z\s]", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    t = " ".join("umpatan" if w in KATA_KASAR else w for w in t.split())
    t = _normalisasi(t)
    t = " ".join(w for w in t.split() if w not in STOP_WORDS)
    return " ".join(_stem(w) for w in t.split())
