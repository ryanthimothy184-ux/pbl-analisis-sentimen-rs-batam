#!/usr/bin/env python3
"""Impor hasil klasifikasi CSV ke MySQL tabel `ulasan` (batch insert + dedup SHA-256).

Hash = SHA-256(nama_tempat.lower().strip() | teks.lower().strip()) — identik dengan
fungsi hashUlasan() di web/app/api/ulasan/route.ts, sehingga baris yang sudah ada
di database (atau duplikat di dalam berkas itu sendiri) tidak diinsert ulang.

Kolom CSV yang dibaca: nama_tempat, bintang, review (atau ulasan), dan
label (atau sentimen). label bernilai positif/netral/positif (case-insensitive)
dan disimpan uppercase (POSITIF/NETRAL/NEGATIF).

keyakinan dan bulan tidak tersedia di CSV hasil klasifikasi, jadi diisi nilai
default (konfigurable). id_tempat diturunkan dari nama tempat secara otomatis
(slug + hash pendek, replikasi idUntukNama() di web/lib/csv.ts) sehingga RS
baru tidak butuh daftar statis dan tidak ada fallback RS-999. kata_kunci
diekstrak dari teks dengan aturan yang sama di web/lib/csv.ts.

Contoh (jalankan dari root repo):
    python scripts/import_ulasan.py data/processed/reviews_labeling_full-v3.csv
    DATABASE_URL=mysql://sentimen:pass@127.0.0.1:3306/sentimen_rs \
        python scripts/import_ulasan.py data/testing/reviews_ready_train.csv --batch-size 500
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlparse, unquote

import pymysql

ROOT = Path(__file__).resolve().parent.parent

# Selaras dengan idUntukNama() di web/lib/csv.ts: ID diturunkan dari nama
# tempat (slug + hash pendek) sehingga RS baru tidak perlu dicatat di daftar
# statis dan tidak akan mendapat fallback RS-999. Maks 20 karakter agar muat
# kolom id_tempat (varchar 20) di DB.
def _hash_id(s: str) -> int:
    """Replikasi hashId() di web/lib/csv.ts (aritmetika 32-bit JS, hasil unsigned)."""
    h = 0
    for ch in s:
        h = (h * 31 + ord(ch)) % (1 << 32)
    return h


def id_untuk_nama(nama_tempat: str) -> str:
    """Replikasi idUntukNama() di web/lib/csv.ts (maks 20 karakter)."""
    t = nama_tempat.strip()
    slug = re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")
    return f"rs-{slug[:12]}-{str(_hash_id(t))[-4:]}"[:20]

SENTIMEN_VALID = {"POSITIF", "NETRAL", "NEGATIF"}

MAKS_PANJANG_TEKS = 5000
UKURAN_BATCH_DEFAULT = 500
KEYAKINAN_DEFAULT = 50

MSG_FORMAT = "Format berkas tidak sesuai. Gunakan CSV dengan kolom nama_tempat, bintang, dan review/ulasan."

# Selaras dengan ekstrakKataKunci() di web/lib/csv.ts.
def ekstrak_kata_kunci(teks: str) -> list[str]:
    t = f" {teks.lower()} "
    kw: list[str] = []
    if ("lama" in t or "antre" in t) and "antre lama" not in kw:
        kw.append("antre lama")
    if ("tidak ramah" in t or "kurang ramah" in t or "judes" in t or "ketus" in t) and "tidak ramah" not in kw:
        kw.append("tidak ramah")
    if ("obat" in t or "farmasi" in t) and "obat" not in kw:
        kw.append("obat")
    if "mahal" in t and "mahal" not in kw:
        kw.append("mahal")
    return kw


def hash_ulasan(nama_tempat: str, teks: str) -> str:
    return hashlib.sha256(
        f"{nama_tempat.strip().lower()}|{teks.strip().lower()}".encode("utf-8")
    ).hexdigest()


def parse_db_url(url: str | None) -> dict:
    """Ubah DATABASE_URL (mysql://user:pass@host:port/db) menjadi kwargs pymysql."""
    if not url:
        return {}
    parsed = urlparse(url)
    return {
        "host": parsed.hostname or "127.0.0.1",
        "port": parsed.port or 3306,
        "user": unquote(parsed.username) if parsed.username else "root",
        "password": unquote(parsed.password) if parsed.password else "",
        "database": parsed.path.lstrip("/") if parsed.path else "sentimen_rs",
        "charset": "utf8mb4",
        "autocommit": True,
    }


def ambil_db_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if url:
        return url
    env_file = ROOT / "web" / ".env.local"
    if env_file.is_file():
        try:
            from dotenv import load_dotenv  # type: ignore

            load_dotenv(env_file, override=False)
            url = os.getenv("DATABASE_URL", "").strip()
        except Exception:
            url = ""
    return url or "mysql://root@127.0.0.1:3306/sentimen_rs"


def baca_csv(path: Path):
    """Mengembalikan (baris_valid, skipped) dengan setiap baris berisi
    hash, id_tempat, nama_tempat, bintang, teks, sentimen, keyakinan, bulan, kata_kunci."""
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        header = [h.strip().lower() for h in (reader.fieldnames or [])]
        kolom_teks = "review" if "review" in header else ("ulasan" if "ulasan" in header else None)
        kolom_label = "label" if "label" in header else ("sentimen" if "sentimen" in header else None)
        if "nama_tempat" not in header or "bintang" not in header or kolom_teks is None:
            return [], [("header", MSG_FORMAT)]

        from datetime import date

        bulan = date.today().month - 1
        baris_valid = []
        skipped = []
        for n, row in enumerate(reader, start=2):
            nama_tempat = (row.get("nama_tempat") or "").strip()
            try:
                bintang = int(float((row.get("bintang") or "").strip()))
            except ValueError:
                skipped.append((n, "bintang bukan angka 1-5"))
                continue
            teks = (row.get(kolom_teks) or "").strip()
            sentimen_raw = (row.get(kolom_label) or "").strip().upper() if kolom_label else ""

            if not nama_tempat:
                skipped.append((n, "nama_tempat kosong")); continue
            if bintang < 1 or bintang > 5:
                skipped.append((n, f"bintang {bintang} di luar 1-5")); continue
            if not teks:
                skipped.append((n, "ulasan kosong")); continue
            if len(teks) > MAKS_PANJANG_TEKS:
                skipped.append((n, f"ulasan melebihi {MAKS_PANJANG_TEKS} karakter")); continue
            if sentimen_raw not in SENTIMEN_VALID:
                skipped.append((n, f"sentimen '{sentimen_raw}' tidak valid")); continue

            baris_valid.append({
                "hash": hash_ulasan(nama_tempat, teks),
                "id_tempat": id_untuk_nama(nama_tempat),
                "nama_tempat": nama_tempat,
                "bintang": bintang,
                "teks": teks,
                "sentimen": sentimen_raw,
                "keyakinan": KEYAKINAN_DEFAULT,
                "bulan": bulan,
                "kata_kunci": ekstrak_kata_kunci(teks),
                "baris": n,
            })
    return baris_valid, skipped


def impor(csv_path: Path, db_url: str, batch_size: int, keyakinan: int | None,
          bulan: int | None, dry_run: bool) -> int:
    baris, skipped = baca_csv(csv_path)
    for b in baris:
        if keyakinan is not None:
            b["keyakinan"] = keyakinan
        if bulan is not None:
            b["bulan"] = bulan

    # Dedup di dalam berkas: pertahankan kemunculan pertama per hash.
    unik: dict[str, dict] = {}
    duplikat_dalam_file = 0
    for b in baris:
        if b["hash"] in unik:
            duplikat_dalam_file += 1
        else:
            unik[b["hash"]] = b
    baris = list(unik.values())

    kwargs = parse_db_url(db_url)
    sudah_ada: set[str] = set()
    baru = 0
    gagal_koneksi = None

    try:
        conn = pymysql.connect(**kwargs)
    except pymysql.MySQLError as exc:
        print(f"GAGAL terhubung ke MySQL: {exc}")
        print(f"  URL: {db_url.split('@')[-1] if '@' in db_url else db_url}")
        return 1

    with conn:
        with conn.cursor() as cur:
            cur.execute("SELECT hash FROM ulasan")
            sudah_ada = {r[0] for r in cur.fetchall()}

        baru_baris = [b for b in baris if b["hash"] not in sudah_ada]
        duplikat_db = len(baris) - len(baru_baris)

        if not dry_run and baru_baris:
            sql = (
                "INSERT INTO ulasan "
                "(hash, id_tempat, nama_tempat, bintang, teks, sentimen, keyakinan, bulan, kata_kunci) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) "
                "ON DUPLICATE KEY UPDATE id=id"
            )
            for i in range(0, len(baru_baris), batch_size):
                chunk = baru_baris[i : i + batch_size]
                values = [
                    (
                        b["hash"], b["id_tempat"], b["nama_tempat"], b["bintang"],
                        b["teks"], b["sentimen"], b["keyakinan"], b["bulan"],
                        json.dumps(b["kata_kunci"], ensure_ascii=False),
                    )
                    for b in chunk
                ]
                with conn.cursor() as cur:
                    cur.executemany(sql, values)
            baru = len(baru_baris)
        elif dry_run:
            baru = len(baru_baris)

    total = len(baris)
    print(f"File        : {csv_path}")
    print(f"Total baris : {total}")
    print(f"Baru        : {baru}")
    print(f"Duplikat DB : {duplikat_db}")
    print(f"Duplikat file: {duplikat_dalam_file}")
    print(f"Dilewati    : {len(skipped)}")
    if skipped:
        print("Detail skip :")
        for n, alasan in skipped[:10]:
            print(f"  baris {n}: {alasan}")
        if len(skipped) > 10:
            print(f"  ... dan {len(skipped) - 10} lagi")
    if dry_run:
        print("Mode dry-run: tidak ada data yang diinsert.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Impor CSV hasil klasifikasi ke tabel ulasan (dedup SHA-256).")
    parser.add_argument("csv", help="Path berkas CSV hasil klasifikasi.")
    parser.add_argument("--db-url", default=None, help="DATABASE_URL MySQL (default: env DATABASE_URL atau web/.env.local).")
    parser.add_argument("--batch-size", type=int, default=UKURAN_BATCH_DEFAULT, help="Jumlah baris per INSERT.")
    parser.add_argument("--keyakinan-default", type=int, default=KEYAKINAN_DEFAULT, help="Nilai keyakinan default untuk semua baris.")
    parser.add_argument("--bulan", type=int, default=None, help="Bulan 0-11 (default: bulan ini).")
    parser.add_argument("--dry-run", action="store_true", help="Hitung saja tanpa insert ke database.")
    args = parser.parse_args()

    csv_path = Path(args.csv)
    if not csv_path.is_file():
        print(f"Berkas tidak ditemukan: {csv_path}")
        return 1

    db_url = args.db_url or ambil_db_url()
    return impor(csv_path, db_url, args.batch_size, args.keyakinan_default, args.bulan, args.dry_run)


if __name__ == "__main__":
    sys.exit(main())
