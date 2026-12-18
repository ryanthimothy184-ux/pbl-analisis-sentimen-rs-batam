# Bedah Struktur Proyek, Alur & Akurasi Model, serta Implementasi ke Website

Dokumen ini merangkum hasil inspeksi menyeluruh terhadap repositori **Analisis Sentimen Ulasan Google Maps Rumah Sakit di Kota Batam** (`VERSION: 1.1.0`), mencakup struktur direktori, *pipeline* data & pemodelan *machine learning*, evaluasi akurasi model, serta status implementasinya pada aplikasi web.

---

## 1. Struktur Repositori

Secara arsitektur, proyek ini dirancang *decoupled* antara pelatihan model *offline* (`notebook/` → `models/`) dan aplikasi web (`web/`):

```text
pbl-analisis-sentimen-rs-batam/
├── api/                        # Disiapkan untuk layanan inferensi backend (saat ini hanya .gitkeep)
├── src/                        # Disiapkan untuk modul skrip ML/inferensi (saat ini hanya .gitkeep)
├── data/
│   ├── raw/                    # Dataset hasil scraping mentah
│   ├── processed/              # Dataset hasil preprocessing & pelabelan
│   └── testing/                # Dataset siap latih tahap awal (reviews_ready_train.csv)
├── models/
│   ├── model.pkl               # Artefak model terlatih (LinearSVC)
│   └── tfidf.pkl               # Artefak vectorizer (TfidfVectorizer)
├── notebook/
│   ├── scrapping_data_opsi.ipynb
│   ├── preprocessing_batam_reviews_1_0(1).ipynb
│   ├── preprocessing_batam_reviews_v4.ipynb
│   ├── check_typo.ipynb
│   └── sentiment_analysis_train(1).ipynb
├── dokumentasi/                # RPP, slide presentasi, laporan PDF, dan dokumentasi
├── web/                        # Aplikasi web Next.js 16 (App Router) + Drizzle + MySQL
│   ├── app/                    # Routing halaman (/, /masuk) dan Auth API (/api/auth/[...nextauth])
│   ├── components/             # Header, komponen UI, dan 5 layar utama (Login, Uji, Unggah, Hasil, Dashboard)
│   ├── drizzle/                # Migrasi SQL tabel users
│   ├── lib/                    # Auth.js, koneksi MySQL, schema Drizzle, rate limiter, corpus dummy, parser CSV
│   ├── scripts/                # Seed akun admin (seed-admin.mjs)
│   ├── proxy.ts                # Guard verifikasi JWT di level request
│   ├── AGENTS.md               # Aturan arsitektur proyek
│   └── backend-auth.md         # Dokumentasi setup MySQL + Auth.js v5
├── README.md
├── scrapping_data_opsi.md
└── VERSION                     # 1.1.0
```

---

## 2. Alur Data & Pelatihan Model (*Offline ML Pipeline*)

Seluruh proses *scraping*, pembersihan data, pelabelan, hingga pelatihan model dilakukan di luar aplikasi web menggunakan Google Colab / Jupyter Notebook.

### A. Akuisisi Data (`notebook/scrapping_data_opsi.ipynb`)
- Menggunakan aktor Apify `compass/crawler-google-places` dengan parameter bahasa Indonesia (`language: "id"`).
- Mengambil ulasan Google Maps rumah sakit di Kota Batam dengan kolom utama `nama_tempat`, `bintang`, dan `review`/`ulasan`.
- Rincian file di `data/raw/`:
  - `raw_data-review_rs.csv`: **6.528 baris** (`nama_tempat`, `bintang`, `review`).
  - `output_rumahsakit_batam_reviews_age.csv`: **452 baris** (`nama_tempat`, `bintang`, `ulasan`).
  - `reviews(4).csv`: **75 baris** (`nama_tempat`, `nama_user`, `bintang`, `review`).

### B. Pra-pemrosesan Teks (`notebook/preprocessing_batam_reviews_v4.ipynb`)
Pipeline pada notebook v4 memproses `raw_data-review_rs.csv` (6.528 baris) melalui tahapan berikut:
1. **Penghapusan Kolom Identitas:** Membuang kolom seperti `nama_user`, `nama`, `user`, `username`, `reviewer` jika ada.
2. **Pembersihan Awal:** Menangani *HTML entities*, artefak Google Translate, URL, nomor telepon, huruf berulang, serta *masking* nama dokter/perawat.
3. **Regex & Lowercase:** Menyeragamkan ke huruf kecil dan menyisakan karakter `[a-z\s]`.
4. **Filter Ulasan Kosong:** Membuang 99 baris kosong/emoji/placeholder (ukuran data: `6.528 → 6.429`).
5. **Penanganan Kata Kasar:** Mengganti kata umpatan menjadi token `umpatan` agar sinyal negatif tetap terjaga.
6. **Normalisasi Kata Tidak Baku:** Mengubah slang/singkatan menggunakan kamus `NORMALISASI` (misal `gercep → cepat`, `bgt → banget`, `ga/gak/gk → tidak`).
7. **Stopword Removal:** Menggunakan daftar stopword Indonesia NLTK (746 kata) sambil **mempertahankan kata negasi & penguat sentimen** (`tidak`, `tak`, `bukan`, `belum`, `jangan`, `kurang`, `tanpa`, `baik`, `lama`, `sangat`, `paling`, `lebih`, `sekali`).
8. **Stemming (`PySastrawi`):** Stemming per kata unik dengan kamus `PENGECUALIAN_STEM` untuk mencegah pemotongan kata penting (misalnya `perawat`, `petugas`, `pasien`).
9. **Filter Kosong Pasca-Preprocessing:** Membuang 5 baris yang menjadi kosong (`6.429 → 6.424` baris pada `preprocessing_batam_reviews_v4.ipynb`; `6.423` baris pada versi `1_0(1)` dan dataset berlabel).

### C. Pelabelan & Perbaikan Typo (`notebook/check_typo.ipynb`, `data/processed/`)
- `check_typo.ipynb` membersihkan nilai kolom `label` menggunakan `difflib.get_close_matches(..., n=1, cutoff=0.7)` ke tiga kelas valid: `positif`, `netral`, `negatif`.
- Dataset berlabel final `data/processed/reviews_labeling_full-v3.csv` terdiri dari **6.423 baris** (`nama_tempat`, `bintang`, `review`, `label`) dengan distribusi kelas:
  - `positif`: **5.006** (77,9%)
  - `negatif`: **1.250** (19,5%)
  - `netral`: **167** (2,6%)

### D. Pelatihan & Ekspor Model (`notebook/sentiment_analysis_train(1).ipynb`)
1. Memuat `reviews_labeling_full-v3.csv` (6.423 baris).
2. Ekstraksi fitur dengan `TfidfVectorizer(max_features=5000)` (`ngram_range=(1, 1)` / unigram, `lowercase=True`, `norm='l2'`).
3. Pembagian data dengan `train_test_split(X_vec, y, test_size=0.2, random_state=0)` menghasilkan **1.285 data uji**.
4. Pelatihan klasifikasi menggunakan `LinearSVC()` (parameter default: `C=1.0`, `class_weight=None`, `loss='squared_hinge'`, `penalty='l2'`).
5. Penyimpanan artefak ke `models/model.pkl` (120.646 byte) dan `models/tfidf.pkl` (180.517 byte) menggunakan `pickle` pada `scikit-learn 1.6.1`.

---

## 3. Evaluasi Akurasi & Temuan Teknis Model

Hasil evaluasi `LinearSVC` pada 1.285 data uji di `notebook/sentiment_analysis_train(1).ipynb`:

| Kelas | Precision | Recall | F1-Score | Support |
| :--- | :---: | :---: | :---: | :---: |
| `negatif` | 0.86 | 0.87 | 0.86 | 253 |
| `netral` | 0.00 | 0.00 | 0.00 | 37 |
| `positif` | 0.95 | 0.98 | 0.97 | 995 |
| **Accuracy** | — | — | **0.93** (`0.9315`) | **1.285** |
| **Macro Avg** | 0.60 | 0.62 | **0.61** | 1.285 |
| **Weighted Avg** | 0.91 | 0.93 | 0.92 | 1.285 |

### Temuan Kritis pada Model Saat Ini
1. **Ketimpangan Kelas (*Class Imbalance*) pada Kelas `netral`:**
   - Kelas `netral` hanya berjumlah 167 dari 6.423 data (2,6%) dan `LinearSVC` tidak memakai `class_weight='balanced'` maupun teknik oversampling (SMOTE) pada split latih.
   - Akibatnya, F1-score kelas `netral` bernilai **`0.00`** dan **Macro F1 hanya `0.61`** — belum memenuhi target **`F1-macro ≥ 0,65`** yang ditetapkan di `README.md`.
   - Terlihat pada uji manual di notebook: kalimat netral *"Pelayanan rumah sakit standar ga buruk sama ga terlalu bagus"* diprediksi `negatif`, dan *"Pelayanan standar seperti rumah sakit pada umumnya..."* diprediksi `positif`.
2. **Potensi *Data Leakage* saat Vektorisasi TF-IDF:**
   - `tfidf.fit_transform(X)` dijalankan terhadap **seluruh dataset** sebelum `train_test_split`, bukan `fit_transform` pada `X_train` saja lalu `transform` pada `X_test`.
3. **Konfigurasi N-gram & Preprocessing Inferensi:**
   - `tfidf.pkl` saat ini hanya menggunakan unigram (`ngram_range=(1, 1)`), berbeda dari spesifikasi `README.md` (unigram & bigram).
   - Fungsi `predict_sentiment(text)` di notebook langsung meneruskan teks mentah ke `tfidf.transform([text])` tanpa menjalankan kembali fungsi normalisasi slang, stopword removal, dan stemming `PySastrawi` seperti saat pra-pemrosesan data latih.
4. **Peringatan Versi Scikit-learn:**
   - Artefak `.pkl` dibuat dengan `scikit-learn 1.6.1`; ketika dibuka di lingkungan lokal dengan `scikit-learn 1.7.2`, muncul `InconsistentVersionWarning`.

---

## 4. Status Implementasi Model ke Website (`web/`)

**Kesimpulan utama: Model ML nyata (`models/model.pkl` dan `models/tfidf.pkl`) BELUM terhubung ke aplikasi web.**

### A. Fitur yang Sudah Berjalan Nyata (Autentikasi & Database)
- **Framework:** Next.js `16.4.6` (App Router), React `19.3.0`, TypeScript.
- **Autentikasi:** Auth.js v5 (`next-auth@5.0.0-beta.32`) dengan `Credentials` provider dan strategi sesi `JWT` (`maxAge` 24 jam).
- **Database:** MySQL melalui `drizzle-orm` + `mysql2` (`web/lib/db.ts`, `web/lib/schema.ts`), saat ini baru memiliki satu tabel: `users` (`id`, `username`, `password_hash`, `role`, `created_at`).
- **Keamanan Login:**
  - Password di-hash menggunakan `node:crypto` `scrypt` (salt 16 byte, key 64 byte) dan diverifikasi dengan `timingSafeEqual`, dilengkapi *dummy hash verification* untuk mencegah *timing oracle* (`web/lib/auth.ts`).
  - *Rate limiter* in-memory di `web/app/api/auth/[...nextauth]/route.ts` dan `web/lib/login-rate-limit.ts` (maksimum 5 gagal per akun / 25 per IP dalam jendela 2 menit).
  - Guard JWT di `web/proxy.ts` yang mengalihkan request tanpa token valid ke `/masuk`.

### B. Fitur yang Masih Simulasi / *Frontend-Only* (Belum Pakai Model ML)
- **Klasifikasi Teks & CSV (`web/lib/csv.ts`):**
  - Baik halaman **Uji Ulasan** (`web/components/screens/UjiUlasan.tsx`) maupun **Unggah CSV** (`web/components/screens/UnggahCsv.tsx`) memanggil fungsi lokal `klasifikasiTeks(teks)`.
  - `klasifikasiTeks` adalah pencocokan kata kunci statis (*hardcoded*) berbasis daftar `KATA_POSITIF` (`["cepat", "ramah", "bersih", "lancar", "memuaskan"]`) dan `KATA_NEGATIF` (`["lama", "mahal", "buruk", "tidak ramah", "tidak ", "kurang "]`), dengan skor keyakinan dekoratif antara `45%–95%`.
  - Di UI sendiri sudah dicantumkan catatan eksplisit: *"Hasil klasifikasi kata kunci — contoh hasil simulasi, bukan model nyata."* dan *"Berkas diproses murni di peramban — tidak dikirim ke server."*
- **Korpus Dashboard & Hasil (`web/lib/data.ts`, `web/app/page.tsx`):**
  - Data awal pada layar **Hasil** (`Hasil.tsx`) dan **Dashboard** (`Dashboard.tsx`) bukan berasal dari database, melainkan digenerate secara deterministik di memori browser oleh `buatCorpus(602)` menggunakan PRNG LCG (`seed = 20261031`).
  - Data hasil unggahan CSV hanya ditambahkan ke state React lokal (`tambahan` di `web/app/page.tsx`) dan akan hilang saat halaman dimuat ulang.
  - Tombol **Ekspor PDF** di `Dashboard.tsx` memanggil `window.print()`.

---

## 5. Kesenjangan (*Gap*) Antara Rencana Arsitektur dan Implementasi Saat Ini

| Komponen | Rencana di `README.md` / `web/AGENTS.md` | Kondisi Aktual di Repositori |
| :--- | :--- | :--- |
| **Layanan Inferensi** | FastAPI di `api/` atau `src/` memuat model terlatih | Folder `api/` dan `src/` kosong (`.gitkeep`); `FASTAPI_URL` di `web/.env.example` belum dipakai |
| **Artefak Model** | `models/baseline_svm_tfidf.joblib` (unigram & bigram, `F1-macro ≥ 0,65`) | `models/model.pkl` & `models/tfidf.pkl` (unigram saja, `F1-macro = 0.61`, `netral F1 = 0.00`) |
| **Database** | PostgreSQL untuk akun pengguna & riwayat hasil prediksi | MySQL (XAMPP) via Drizzle ORM, baru berisi tabel `users` |
| **Klasifikasi Web** | Web mengirim ulasan/CSV ke FastAPI → simpan hasil ke DB | Seluruh klasifikasi & penyimpanan masih berjalan *in-memory* di browser dengan aturan kata kunci dummy |
