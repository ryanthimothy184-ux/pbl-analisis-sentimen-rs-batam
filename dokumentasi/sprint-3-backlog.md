# Sprint 3: Penguatan kualitas, perbandingan antar rumah sakit, dan pemasangan (v3.0)

Dokumen ini memuat Sprint Backlog Sprint 3. Bentuk kalimat dan kolom mengikuti Tabel 4.1 (Sprint Backlog Sprint 1) pada laporan: kalimat perintah yang diakhiri tujuan dengan kata "agar", lalu PIC, SP, dan status akhir.

- **Sprint goal:** penguatan kualitas, perbandingan antar rumah sakit, dan pemasangan model ke aplikasi web (rilis v3.0, Tabel 2.4).
- **Minggu:** 11–13 (tanggal mulai dan selesai: [isi sesuai papan Siap PBL]).
- **Peran:** PO [Nama] dan SM [Nama] (rotasi sesuai Tabel 2.1).
- **Catatan pengisian:** kolom PIC dan angka SP di bawah adalah usulan. Sesuaikan PIC dengan pembagian kerja tim dan SP dengan hasil planning poker.

## Sprint Backlog Sprint 3

| ID | User Story (ringkas) | PIC | SP | Status Akhir |
| --- | --- | --- | --- | --- |
| EN-08 | Melatih ulang model TF-IDF bigram dan Logistic Regression melalui skrip offline `notebook/train_model.py` agar artefak model terbaru (`models/model.pkl` dan `models/tfidf.pkl`) siap dipasang pada layanan inferensi. | [Nama] | 5 | Selesai, 15 Des |
| EN-09 | Membangun layanan inferensi FastAPI (`/health`, `/predict`, `/predict/batch`) yang hanya memuat model terlatih dan tanpa endpoint retrain agar aplikasi web dapat memanggil model melalui HTTP REST (DoD: sesuai aturan `web/AGENTS.md`). | [Nama] | 8 | Selesai, 14 Des |
| EN-10 | Menambahkan pengujian otomatis pada API inferensi agar perubahan layanan dapat diverifikasi (DoD: 5 tes pada `api/tests` lulus). | [Nama] | 3 | Selesai, 15 Des |
| US-04 | Menghubungkan halaman Uji Ulasan ke model melalui route `/api/predict` agar admin atau analis memperoleh label sentimen dan tingkat keyakinan dari model, bukan dari simulasi kata kunci. | [Nama] | 5 | Selesai, 14 Des |
| US-05 | Menghubungkan halaman Unggah CSV ke model melalui route `/api/predict/batch` (per 500 ulasan) agar seluruh ulasan pada berkas CSV diklasifikasikan oleh model. | [Nama] | 5 | Selesai, 14 Des |
| EN-11 | Mengamankan route API prediksi dengan pemeriksaan sesi login agar hanya admin atau analis yang dapat memanggil model. | [Nama] | 3 | Selesai, 14 Des |
| US-06 | Menampilkan Dashboard dan Daftar Hasil hanya dari hasil klasifikasi model, tanpa data dummy, dan menampilkan pesan kosong bila belum ada berkas diunggah agar angka yang tampil dapat dipertanggungjawabkan. | [Nama] | 5 | Selesai, 15 Des |
| EN-12 | Mencatat hasil evaluasi model terbaru (accuracy, precision, recall, F1-macro per kelas, dan confusion matrix pada data uji) agar kesesuaian dengan target F1-macro ≥ 0,75 dan recall negatif ≥ 0,80 dapat diperiksa. | [Nama] | 3 | To Do |
| US-07 | Menyimpan hasil klasifikasi ke basis data agar riwayat klasifikasi tidak hilang saat halaman dimuat ulang. | [Nama] | 8 | To Do |
| US-08 | Menangani ulasan yang terlalu pendek atau tidak bermakna agar ulasan tersebut ditandai "Belum yakin, coba ulasan lain" dan tidak diberi label yang menyesatkan. | [Nama] | 3 | To Do |
| US-09 | Menampilkan perbandingan distribusi sentimen antar rumah sakit pada Dashboard agar analis dapat membandingkan kualitas layanan tiap rumah sakit. | [Nama] | 5 | To Do |
| EN-13 | Menyelaraskan README, `web/AGENTS.md`, dan `api/README.md` dengan model (Logistic Regression), format artefak (`.pkl`), dan basis data (MySQL) yang dipakai agar dokumentasi sesuai dengan sistem. | [Nama] | 2 | To Do |

Carry-over dari Sprint 2: [isi bila ada].

## Acceptance Criteria item yang belum selesai

Format Given–When–Then, sama seperti Tabel 2.2.

| ID | Acceptance Criteria |
| --- | --- |
| EN-12 | Given model terbaru, When evaluasi dijalankan pada data uji yang tidak dipakai saat pelatihan, Then metrik per kelas dan confusion matrix tercatat, serta F1-macro dan recall kelas negatif dibandingkan dengan target. |
| US-07 | Given admin sudah mengunggah berkas CSV, When klasifikasi selesai, Then hasil tersimpan di basis data dan tetap tampil pada Dashboard dan Daftar Hasil setelah halaman dimuat ulang. |
| US-08 | Given ulasan "asdfgh" atau ulasan di bawah ambang keyakinan, When dianalisis, Then aplikasi menampilkan pesan "Belum yakin, coba ulasan lain" dan tidak menampilkan label sentimen yang meyakinkan. |
| US-09 | Given hasil klasifikasi dari lebih dari satu rumah sakit, When analis membuka Dashboard, Then distribusi POSITIF, NETRAL, dan NEGATIF tiap rumah sakit dapat dibandingkan berdampingan. |
| EN-13 | Given perubahan model dan basis data, When dokumentasi diperiksa, Then tidak ada lagi penyebutan LinearSVC, `.joblib`, atau PostgreSQL yang tidak sesuai dengan sistem. |

## Catatan Sprint Planning

- Ruang lingkup (Tabel 1.2) tidak memuat analisis berdasarkan tanggal. Karena itu filter periode dan grafik tren 12 bulan dihapus dari Dashboard pada US-06, sebab berkas CSV tidak memiliki kolom tanggal.
- Pengujian penerimaan UT-03 (Sprint 1) menguji ulasan "Biasa saja" dengan hasil "Belum yakin". Model terbaru mengklasifikasikan ulasan itu sebagai NETRAL dengan keyakinan 96,5%, sehingga kriteria UT-03 perlu ditinjau ulang pada US-08.
