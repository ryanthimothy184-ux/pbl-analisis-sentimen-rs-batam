# -*- coding: utf-8 -*-
"""
Membuat daftar kata benda (NOUN) dan kata kerja (VERB) dari kosakata ulasan,
dipakai dashboard untuk menyaring "Kata dominan di ulasan negatif".

Cara kerja (Python + machine learning):
1. Mengunduh korpus berlabel kelas kata UD Indonesian-GSD (Universal Dependencies).
2. Membuat kamus kata -> kelas kata dari korpus tersebut.
3. Melatih pengklasifikasi (Logistic Regression, fitur awalan dan akhiran kata) untuk
   menebak kelas kata yang tidak ada di kamus (kata baku maupun kata tidak baku).
4. Memberi label seluruh kosakata ulasan, lalu menyimpan kata benda dan kata kerja ke JSON.

Pemakaian (dari folder projek utama):
    pip install pandas scikit-learn openpyxl
    python notebook/buat_kata_benda_kerja.py --data data/processed/reviews_labeling_full-v3.csv --keluar web/lib/kata_benda_kerja.json
"""
import argparse, collections, json, os, re, sys, urllib.request
import numpy as np
import pandas as pd
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import LogisticRegression

UD = "https://raw.githubusercontent.com/UniversalDependencies/UD_Indonesian-GSD/master/id_gsd-ud-{}.conllu"
# Koreksi manual untuk kata khas ulasan rumah sakit yang sering salah ditebak (boleh ditambah).
PAKSA_BENDA = {"suster", "bpjs", "igd", "apotek", "apotik", "farmasi", "resepsionis", "satpam", "poli", "klinik", "ruangan", "kamar", "parkir", "toilet", "administrasi", "pendaftaran", "antrian", "antrean"}
PAKSA_KERJA = {"antri", "antre", "mengantri", "menunggu", "menjawab", "dilayani", "diabaikan", "dicuekin", "disuruh"}
BUKAN = {"banget", "bener", "ketus", "judes", "jutek", "lambat", "lelet", "cuek", "sekali", "lagi", "terus", "kecewa"}
KELAS = {"NOUN": "BENDA", "VERB": "KERJA", "PROPN": "NAMA", "ADJ": "SIFAT", "ADV": "KETERANGAN"}  # sisanya: LAIN


def unduh(cache):
    os.makedirs(cache, exist_ok=True)
    jalur = {}
    for s in ("train", "dev", "test"):
        p = os.path.join(cache, f"id_gsd-ud-{s}.conllu")
        if not os.path.exists(p):
            print("Mengunduh korpus", s, "...")
            urllib.request.urlretrieve(UD.format(s), p)
        jalur[s] = p
    return jalur


def baca_conllu(path):
    out = []
    for baris in open(path, encoding="utf8"):
        k = baris.rstrip("\n").split("\t")
        if len(k) >= 4 and k[0].isdigit():
            out.append((k[1].lower(), k[2].lower(), KELAS.get(k[3], "LAIN")))
    return out


def fitur(w):
    f = {"len": min(len(w), 12), "bias": 1}
    for n in (1, 2, 3, 4):
        if len(w) > n:
            f[f"s{n}={w[-n:]}"] = 1
            f[f"p{n}={w[:n]}"] = 1
    f["kata=" + w] = 1
    return f


def bangun_kamus(token):
    kamus = collections.defaultdict(collections.Counter)
    for form, lemma, k in token:
        kamus[form][k] += 1
        kamus[lemma][k] += 0.5       # kata dasar (hasil stemming) ikut dipelajari
    return {w: c.most_common(1)[0][0] for w, c in kamus.items() if w.isalpha()}


def latih(kamus):
    kata = list(kamus)
    vec = DictVectorizer()
    X = vec.fit_transform([fitur(w) for w in kata])
    clf = LogisticRegression(max_iter=1000, C=2.0)
    clf.fit(X, [kamus[w] for w in kata])
    return vec, clf


def tebak(kata, kamus, vec, clf):
    if kata in kamus:
        return kamus[kata]
    return clf.predict(vec.transform([fitur(kata)]))[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True, help="CSV atau XLSX berisi kolom teks ulasan (review/ulasan)")
    ap.add_argument("--keluar", default="kata_benda_kerja.json")
    ap.add_argument("--cache", default=".cache_ud")
    a = ap.parse_args()

    jalur = unduh(a.cache)
    train, dev, test = (baca_conllu(jalur[s]) for s in ("train", "dev", "test"))

    # evaluasi jujur: latih dari train+dev, uji pada test (kata yang belum pernah dilihat dihitung terpisah)
    kamus = bangun_kamus(train + dev)
    vec, clf = latih(kamus)
    benar = oov_benar = oov = total = 0
    bn_benar = bn_total = 0
    for form, _, k in test:
        if not form.isalpha(): continue
        p = tebak(form, kamus, vec, clf); total += 1; benar += p == k
        if form not in kamus:
            oov += 1; oov_benar += p == k
        ya = k in ("BENDA", "KERJA"); bn_total += 1; bn_benar += (p in ("BENDA", "KERJA")) == ya
    print(f"Akurasi kelas kata (korpus uji): {benar/total:.1%} | kata baru: {oov_benar/max(oov,1):.1%} dari {oov} kata")
    print(f"Akurasi 'benda/kerja atau bukan': {bn_benar/bn_total:.1%}")

    # model akhir memakai seluruh korpus
    kamus = bangun_kamus(train + dev + test)
    vec, clf = latih(kamus)

    df = pd.read_excel(a.data) if a.data.lower().endswith((".xlsx", ".xls")) else pd.read_csv(a.data)
    kol = next(c for c in df.columns if c.lower() in ("review", "ulasan", "teks"))
    vocab = collections.Counter()
    for t in df[kol].astype(str):
        vocab.update(w for w in re.split(r"[^a-z]+", t.lower()) if len(w) >= 3)
    kata = sorted(vocab)
    X = [tebak(w, kamus, vec, clf) for w in kata]
    benda = [w for w, k in zip(kata, X) if (k == "BENDA" or w in PAKSA_BENDA) and w not in BUKAN and w not in PAKSA_KERJA]
    kerja = [w for w, k in zip(kata, X) if (k == "KERJA" or w in PAKSA_KERJA) and w not in BUKAN and w not in PAKSA_BENDA]
    json.dump({"benda": benda, "kerja": kerja}, open(a.keluar, "w", encoding="utf8"), ensure_ascii=False)
    print(f"Kosakata {len(kata)} kata -> benda {len(benda)}, kerja {len(kerja)}. Disimpan ke {a.keluar}")


if __name__ == "__main__":
    sys.exit(main())