# Analisis Sentimen Ulasan Google Maps Rumah Sakit di Kota Batam

![Version](https://img.shields.io/github/v/tag/ryanthimothy184-ux/pbl-analisis-sentimen-rs-batam)

## 📌 Deskripsi Proyek

Projek ini menganalisis sentimen ulasan Google Maps terhadap pelayanan rumah sakit di Kota Batam menggunakan pendekatan *Natural Language Processing* (NLP) dan *Machine Learning*. Data ulasan melewati tahap *preprocessing*, lalu diklasifikasikan menjadi tiga kategori sentimen: **Positif**, **Netral**, atau **Negatif**. Hasilnya berupa distribusi sentimen pengguna yang dapat menjadi bahan evaluasi berbasis data bagi manajemen rumah sakit.

Proyek ini dikembangkan untuk memenuhi mata kuliah **IF314 Proyek Inovasi Agile** di Program Studi Teknik Informatika, Politeknik Negeri Batam (2026).

---

## 🎯 Tujuan & Ruang Lingkup

* **Akuisisi Data Ulasan:** Mengumpulkan ulasan publik Google Maps rumah sakit di Kota Batam menggunakan *scraper* otomatis (Apify / Playwright) di luar aplikasi utama.
* **Pra-pemrosesan & Pelabelan:** Membersihkan teks ulasan (*cleaning*, *case folding*, normalisasi kata tidak baku, *stopword removal*, dan *stemming* bahasa Indonesia) serta melabeli sentimen secara terstruktur.
* **Pemodelan Klasifikasi Sentimen:**
  * **Model Baseline:** Ekstraksi fitur **TF-IDF** (*unigram* & *bigram*) dengan algoritma **Linear SVM**, *Logistic Regression*, dan *Multinomial Naïve Bayes* (target `F1-macro ≥ 0,65`).
* **Aplikasi Web & Dashboard:** Menyediakan antarmuka web bagi admin/analis untuk menguji klasifikasi teks satuan maupun unggah berkas CSV, memfilter hasil per rumah sakit/sentimen, melihat *word cloud* keluhan, serta mengekspor laporan dalam format PDF.

---

## ⚙️ Alur Kerja Sistem

1. **Akuisisi Data:** Pengumpulan ulasan publik rumah sakit di Batam (kolom: `nama_tempat`, `bintang`, `ulasan`) tanpa menyimpan nama akun *reviewer*.
2. **Pipeline Data & Model:** Pra-pemrosesan teks $\rightarrow$ Pembagian data *stratified* (70% latih, 15% validasi, 15% uji) $\rightarrow$ Ekstraksi fitur & pelatihan model $\rightarrow$ Evaluasi (*Accuracy*, *Precision*, *Recall*, *F1-macro*, *Confusion Matrix*) $\rightarrow$ Penyimpanan artefak model.
3. **Aplikasi Web:** Autentikasi pengguna $\rightarrow$ Input ulasan (teks/CSV) $\rightarrow$ Inferensi model $\rightarrow$ Penyimpanan ke PostgreSQL $\rightarrow$ Visualisasi *dashboard* & ekspor laporan PDF.

---

## 🛠️ Teknologi yang Digunakan

| Kategori | Teknologi / Pustaka | Kegunaan |
| :--- | :--- | :--- |
| **Bahasa Pemrograman** | Python 3.11 | Pengembangan *pipeline* data, pemodelan, dan aplikasi |
| **Pengolahan Data** | `pandas`, `numpy` | Manipulasi dan pembersihan dataset tabular |
| **NLP Bahasa Indonesia** | `PySastrawi`, `difflib` | *Stemming*, *stopword removal*, dan koreksi *typo* label |
| **Machine Learning** | `scikit-learn`, `imbalanced-learn` | Ekstraksi fitur TF-IDF, SVM, evaluasi metrik, dan SMOTE |
| **Web & Database** | Streamlit / Web App, PostgreSQL | Antarmuka *dashboard* analitik dan penyimpanan hasil |

---

## 📁 Struktur Repositori

```text
sentimen-analisis/
├── .github/workflows/       # CI: pytest api saat push/PR
├── api/                     # Backend FastAPI (inferensi): main.py, preprocessing.py, model_service.py, tests/
├── data/
│   ├── raw/                 # Ulasan mentah hasil scraping (immutable)
│   ├── processed/           # Dataset bersih & berlabel untuk modeling
│   └── testing/             # Data uji terpisah
├── dokumentasi/             # Laporan kemajuan, RPP, slide, bedah proyek, scrapping_data_opsi.md
├── models/                  # Artefak model terlatih (baseline_model.joblib)
├── notebooks/               # Jupyter/Colab: eksplorasi, preprocessing, check_typo, training
├── scripts/                 # start-api / stop-api (.bat + .ps1)
├── src/                     # Kode reusable pelatihan offline (model_training.py)
├── web/                     # Frontend Next.js (App Router)
├── requirements.txt         # Dependensi pelatihan offline & inferensi (sklearn 1.6.1)
├── VERSION                  # Versi rilis proyek
└── README.md                # Dokumentasi utama repositori
```

---

## 🚀 Cara Menjalankan

Proyek ini terdiri dari tiga bagian yang berdiri sendiri: **backend inferensi (FastAPI)**, **frontend (Next.js)**, dan **pelatihan model offline (Python)**.

### 1. Backend Inferensi — FastAPI (port 8000)

Jalankan dari root repo:

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r api/requirements.txt

uvicorn api.main:app --reload --port 8000           # atau: python api/main.py
```

Dokumentasi interaktif: <http://localhost:8000/docs>

Di Windows bisa tanpa mengingat perintah: `scripts\start-api.bat`, atau `scripts\start-api.ps1 -Reload`.

### 2. Frontend — Next.js (port 3000)

```bash
cd web
pnpm install
pnpm dev
```

Buka <http://localhost:3000>. Migrasi database (Drizzle + MySQL) dijelaskan di `web/backend-auth.md`.

### 3. Pelatihan Model — offline

```bash
pip install -r requirements.txt
python src/model_training.py
```

Artefak hasil pelatihan disimpan di `models/`. Detail endpoint dan konfigurasi API ada di `api/README.md`.

> **Catatan:** `scikit-learn` harus **1.6.1** (versi saat `models/baseline_model.joblib` dilatih). Versi lain memunculkan `InconsistentVersionWarning`.
