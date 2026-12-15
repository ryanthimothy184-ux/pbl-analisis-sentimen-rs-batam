# API Inferensi (FastAPI)

Layanan yang memuat `models/model.pkl` (LinearSVC) dan `models/tfidf.pkl` (TF-IDF),
menjalankan preprocessing yang sama dengan notebook, lalu mengembalikan sentimen.
**Tidak ada endpoint retrain** (sesuai `web/AGENTS.md`).

## Menjalankan (dari root repo)

```bash
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r api/requirements.txt
uvicorn api.main:app --reload --port 8000
```

Dokumentasi interaktif: http://localhost:8000/docs

> `scikit-learn` harus **1.6.1** (versi saat model dilatih). Versi lain memunculkan
> `InconsistentVersionWarning` dan hasil bisa tidak valid.

## Endpoint

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/health` | Cek layanan + daftar kelas |
| POST | `/predict` | Satu ulasan: `{"ulasan": "..."}` |
| POST | `/predict/batch` | Maks 1000 ulasan: `{"ulasan": ["...", "..."]}` |

Contoh respons `/predict`:

```json
{"sentimen": "NEGATIF", "keyakinan": 66.6,
 "skor": {"NEGATIF": 66.6, "NETRAL": 16.6, "POSITIF": 16.8}}
```

- `sentimen`: `POSITIF` / `NETRAL` / `NEGATIF` (sama dengan tipe `Sentimen` di `web/lib/data.ts`).
- `keyakinan`: persen 0-100, dihitung softmax dari `decision_function` LinearSVC. Ini
  **estimasi kepercayaan relatif, bukan probabilitas terkalibrasi**.
- Ulasan yang kosong setelah preprocessing: `/predict` -> HTTP 422; `/predict/batch` ->
  item tersebut berisi `error`, item lain tetap diproses.

## Konfigurasi (environment variable)

| Variabel | Default | Fungsi |
| --- | --- | --- |
| `CORS_ORIGINS` | `http://localhost:3000` | Origin web yang diizinkan (pisahkan dengan koma) |
| `MODEL_PATH` | `models/model.pkl` | Lokasi model |
| `TFIDF_PATH` | `models/tfidf.pkl` | Lokasi TF-IDF |

Di `web/.env.local` isi `FASTAPI_URL=http://localhost:8000`.

## Tes

```bash
pip install -r api/requirements-dev.txt
python -m pytest api -q
```
