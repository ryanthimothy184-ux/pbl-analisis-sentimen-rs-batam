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


def pulihkan_cache_regex() -> None:
    """Kembalikan batas cache regex Python ke bawaan CPython (512).

    ``numpy.f2py.crackfortran`` (ikut terimpor lewat scikit-learn saat model
    di-unpickle) menurunkan ``re._MAXCACHE`` menjadi 50. Sastrawi memakai
    puluhan pola regex berbeda, jadi cache sekecil itu terus dibuang dan
    regex dikompilasi ulang terus-menerus — stemming menjadi sangat lambat.
    """
    if re._MAXCACHE < 512:  # type: ignore[attr-defined]
        re._MAXCACHE = 512  # type: ignore[attr-defined]

from Sastrawi.Stemmer.Cache.ArrayCache import ArrayCache
from Sastrawi.Stemmer.CachedStemmer import CachedStemmer
from Sastrawi.Stemmer.Context.Removal import Removal
from Sastrawi.Stemmer.Context.Visitor.AbstractDisambiguatePrefixRule import (
    AbstractDisambiguatePrefixRule,
)
from Sastrawi.Stemmer.Context.Visitor.RemoveDerivationalSuffix import RemoveDerivationalSuffix
from Sastrawi.Stemmer.Context.Visitor.RemoveInflectionalParticle import RemoveInflectionalParticle
from Sastrawi.Stemmer.Context.Visitor.RemoveInflectionalPossessivePronoun import (
    RemoveInflectionalPossessivePronoun,
)
from Sastrawi.Stemmer.Context.Visitor.RemovePlainPrefix import RemovePlainPrefix
from Sastrawi.Stemmer.Stemmer import Stemmer
from Sastrawi.Stemmer.StemmerFactory import StemmerFactory

RESOURCES = Path(__file__).parent / "resources"


class _KamusCepat:
    """Kamus kata dasar Sastrawi dengan pencarian O(1).

    ArrayDictionary bawaan Sastrawi menyimpan ~30 ribu kata dasar di ``list``
    dan ``contains()`` memakai ``word in list`` (pencarian linear). Akibatnya
    satu kata bisa butuh puluhan milidetik sampai >1 detik. ``frozenset``
    membuat pencarian konstan tanpa mengubah hasil stemming sedikit pun.
    """

    def __init__(self, kata: list[str]):
        self._kata = frozenset(kata)

    def contains(self, word: str) -> bool:
        return word in self._kata

    def count(self) -> int:
        return len(self._kata)


def _hapus_bagian(kata: str, bagian: str) -> str:
    """Setara ``re.sub(bagian, '', kata, 1)`` untuk string huruf kecil a-z.

    Sastrawi memanggil ``re.sub`` dengan pola dinamis (kata hasil lepasan
    afiks). Pola yang terus berubah membuat cache regex Python (512 entri)
    meleset dan regex dikompilasi ulang ratusan ribu kali — stemming jadi
    lambat. Karena ``bagian`` selalu huruf a-z murni, penggantian literal
    memberi hasil yang identik.
    """
    if not bagian:
        return kata
    return kata.replace(bagian, "", 1)


def _buat_visit_afiks(jenis: str):
    """Pabrik method ``visit`` pengganti untuk visitor afiks Sastrawi."""

    def visit(self, context) -> None:
        hasil = self.remove(context.current_word)
        if hasil != context.current_word:
            removed_part = _hapus_bagian(context.current_word, hasil)
            context.add_removal(Removal(self, context.current_word, hasil, removed_part, jenis))
            context.current_word = hasil

    return visit


def _visit_prefix_disambiguator(self, context) -> None:
    """Pengganti ``AbstractDisambiguatePrefixRule.visit`` tanpa regex dinamis."""
    hasil = None
    for disambiguator in self.disambiguators:
        hasil = disambiguator.disambiguate(context.current_word)
        if context.dictionary.contains(hasil):
            break
    if not hasil:
        return
    removed_part = _hapus_bagian(context.current_word, hasil)
    context.add_removal(Removal(self, context.current_word, hasil, removed_part, "DP"))
    context.current_word = hasil


def _pasang_visit_cepat() -> None:
    RemoveDerivationalSuffix.visit = _buat_visit_afiks("DS")
    RemoveInflectionalParticle.visit = _buat_visit_afiks("P")
    RemoveInflectionalPossessivePronoun.visit = _buat_visit_afiks("PP")
    RemovePlainPrefix.visit = _buat_visit_afiks("DP")
    AbstractDisambiguatePrefixRule.visit = _visit_prefix_disambiguator


_pasang_visit_cepat()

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


def _buat_stemmer() -> CachedStemmer:
    """Stemmer Sastrawi dengan kamus kata dasar ber-lookup cepat (set)."""
    kamus = _KamusCepat(StemmerFactory().get_words())
    return CachedStemmer(ArrayCache(), Stemmer(kamus))


_stemmer = _buat_stemmer()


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
