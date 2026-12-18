# AGENTS.md — Panduan Pengembangan & Integrasi Sistem
**Proyek:** Analisis Sentimen Ulasan Google Maps Rumah Sakit di Kota Batam (PBLIF3-PD12)

---

## 1. Prinsip Arsitektur & Batasan Ruang Lingkup
Repositori ini menerapkan pemisahan penuh (*decoupled architecture*) antara **pelatihan model (offline)** dan **layanan aplikasi produksi (online)**:
* **Pelatihan Model Offline (`notebooks/`, `src/model_training.py`):** Seluruh proses *scraping*, pelabelan, *training*, *tuning*, dan evaluasi model **TF-IDF + SVM** dilakukan **di luar aplikasi** (menggunakan Google Colab / Jupyter Notebook) hingga menghasilkan artefak terlatih (`models/baseline_model.joblib`: `Pipeline(TfidfVectorizer ngram=1,2 → LinearSVC C=1.0)`). **Aplikasi web maupun FastAPI dilarang keras memiliki fitur atau endpoint untuk melatih ulang (*retrain*) model.**
* **Backend Inferensi (`api/` atau `src/`):** Layanan **FastAPI** hanya bertugas memuat artefak `.joblib` yang sudah dilatih, menjalankan *preprocessing* teks masuk, dan mengembalikan hasil prediksi ke *frontend*.
* **Frontend Web (`web/`):** Aplikasi **Next.js (App Router)** sebagai antarmuka pengguna (Admin/Analis) yang berkomunikasi dengan FastAPI melalui HTTP REST API.
* **Database:** PostgreSQL untuk penyimpanan akun pengguna dan riwayat hasil prediksi.

> **Aturan Bawaan Next.js:** Jangan menghapus blok `<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
