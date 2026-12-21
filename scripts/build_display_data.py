#!/usr/bin/env python3
"""Bangun dataset tampilan web (data/display) dari data mentah + label model.

Web sebaiknya menampilkan teks ulasan yang masih utuh dan mudah dibaca, bukan
teks hasil stopword-removal + stemming yang dipakai untuk training. Script ini:

  1. Membaca semua CSV di data/raw/ (kolom: nama_tempat, bintang, review/ulasan).
  2. Membaca CSV berlabel di data/processed/ (kolom: nama_tempat, bintang,
     review, label).
  3. Membangun lookup label dari processed: (nama_tempat, bintang) -> mayoritas
     label, dengan fallback ke (nama_tempat) -> mayoritas label, lalu fuzzy
     nama RS untuk alias.
  4. Untuk setiap baris raw, ambil label lewat lookup di atas, lalu tulis teks
     ASLI yang hanya dibersihkan ringan (html entity, spasi berlebih) + label,
     dedup.

Skema output sama dengan CSV processed (nama_tempat,bintang,review,label)
sehingga bisa langsung dipakai scripts/import_ulasan.py ke tabel `ulasan`.

Contoh:
    .venv/bin/python scripts/build_display_data.py
"""

from __future__ import annotations

import argparse
import csv
import html
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

RAW_DIR = ROOT / "data" / "raw"
PROCESSED = ROOT / "data" / "processed" / "reviews_labeling_full-v3.csv"
OUT = ROOT / "data" / "display" / "reviews_display.csv"

KOLOM_TEKS = ("review", "ulasan")
KOLOM_TEMPAT = ("nama_tempat", "rumah_sakit", "tempat")
KOLOM_BINTANG = ("bintang", "rating", "star")
KOLOM_LABEL = ("label", "sentimen")


def _bersih_ringan(teks: str) -> str:
    """Bersihkan tanpa merusak kalimat: entity HTML, spasi berlebih, dsb."""
    t = html.unescape(teks or "")
    t = t.replace("\u200b", "").replace("\ufeff", "")
    # Buang potongan terjemahan bawaan Google Maps:
    # "(Diterjemahkan oleh Google) <terjemahan> (Asli) <asli>" -> "<terjemahan>"
    m = re.search(r"\(diterjemahkan oleh google\)\s*(.+?)\s*\(asli\)", t, flags=re.I | re.S)
    if m:
        t = m.group(1)
    else:
        t = re.sub(r"\(diterjemahkan oleh google\)\s*", "", t, flags=re.I)
    t = re.sub(r"\s+", " ", t).strip()
    return t


def _norm_tempat(nama: str) -> str:
    """Normalisasi nama RS agar alias bisa di-cocokkan (lowercase, hapus karakter
    non-alfanumerik, hapus kata pembuka umum)."""
    n = nama.lower()
    n = re.sub(r"[^a-z0-9]", "", n)
    for ganti in ("rumahsakit", "rs", "batam", "batamkota", "poldakepri"):
        n = n.replace(ganti, "")
    return n.strip()


def _ambil(row: dict, kandidat: tuple[str, ...]) -> str:
    for k in kandidat:
        if k in row and row[k] is not None:
            return str(row[k]).strip()
    return ""


def baca_processed(path: Path):
    """Kembalikan dua lookup:
      - (nama_tempat, bintang) -> Counter(label)
      - nama_tempat -> Counter(label)
    """
    pasangan: dict[tuple[str, str], Counter] = defaultdict(Counter)
    per_tempat: dict[str, Counter] = defaultdict(Counter)
    with open(path, encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            tempat = _ambil(row, KOLOM_TEMPAT)
            bintang = _ambil(row, KOLOM_BINTANG)
            label = _ambil(row, KOLOM_LABEL).upper()
            if not tempat or not label:
                continue
            pasangan[(tempat, bintang)][label] += 1
            per_tempat[tempat][label] += 1
    return pasangan, per_tempat


def baca_raw(raw_dir: Path) -> list[dict[str, str]]:
    """Semua baris mentah dari seluruh CSV di raw_dir (kolom diseragamkan)."""
    baris: list[dict[str, str]] = []
    for path in sorted(raw_dir.glob("*.csv")):
        with open(path, encoding="utf-8-sig", newline="") as fh:
            reader = csv.DictReader(fh)
            for row in reader:
                teks = _ambil(row, KOLOM_TEKS)
                tempat = _ambil(row, KOLOM_TEMPAT)
                if not teks or not tempat:
                    continue
                baris.append(
                    {
                        "nama_tempat": tempat,
                        "bintang": _ambil(row, KOLOM_BINTANG),
                        "review": _bersih_ringan(teks),
                    }
                )
    return baris


def cari_label(tempat: str, bintang: str, pasangan, per_tempat) -> str | None:
    """Cari label: (tempat, bintang) exact -> mayoritas, lalu tempat exact ->
    mayoritas, lalu fuzzy nama tempat (alias)."""
    kunci = (tempat, bintang)
    if kunci in pasangan:
        return pasangan[kunci].most_common(1)[0][0]
    if tempat in per_tempat:
        return per_tempat[tempat].most_common(1)[0][0]
    norm = _norm_tempat(tempat)
    for tnama, counter in per_tempat.items():
        if _norm_tempat(tnama) == norm:
            return counter.most_common(1)[0][0]
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description="Bangun dataset tampilan web dari raw + label.")
    parser.add_argument("--raw-dir", type=Path, default=RAW_DIR)
    parser.add_argument("--processed", type=Path, default=PROCESSED)
    parser.add_argument("--out", type=Path, default=OUT)
    args = parser.parse_args()

    pasangan, per_tempat = baca_processed(args.processed)
    total_label = sum(c.total() for c in per_tempat.values())
    print(f"Processed: {len(per_tempat)} RS unik, {total_label} baris berlabel")

    raw_rows = baca_raw(args.raw_dir)
    print(f"Raw    : {len(raw_rows)} baris (sebelum dedup)")

    seen: set[tuple[str, str]] = set()
    hasil: list[dict[str, str]] = []
    n_label = n_nolabel = 0

    for row in raw_rows:
        tempat = row["nama_tempat"]
        teks_asli = row["review"]
        k = (tempat, teks_asli)
        if k in seen:
            continue
        seen.add(k)

        label = cari_label(tempat, row["bintang"], pasangan, per_tempat)
        if label is None:
            n_nolabel += 1
            continue
        n_label += 1

        hasil.append(
            {
                "nama_tempat": tempat,
                "bintang": row["bintang"],
                "review": teks_asli,
                "label": label,
            }
        )

    args.out.parent.mkdir(parents=True, exist_ok=True)
    with open(args.out, "w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=["nama_tempat", "bintang", "review", "label"])
        writer.writeheader()
        writer.writerows(hasil)

    print(f"Output : {len(hasil)} ulasan -> {args.out}")
    print(f"Label  : dapat={n_label} tanpa_label={n_nolabel}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
