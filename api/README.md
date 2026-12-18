# API Inferensi (FastAPI)

Layanan yang memuat `models/model.pkl` (**LogisticRegression**) dan `models/tfidf.pkl`
(TF-IDF 1–2 gram, `min_df=2`, `sublinear_tf=True`, 12.710 fitur), menjalankan
preprocessing yang sama dengan notebook, lalu mengembalikan sentimen.
**Tidak ada endpoint retrain** (sesuai `web/AGENTS.md`).

## Menjalankan (dari root repo)

```bash
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r api/requirements.txt

# Cara 1 (disarankan):
uvicorn api.main:app --reload --port 8000

# Cara 2 (langsung, tanpa uvicorn di PATH):
python api/main.py
```

Dokumentasi interaktif: http://localhost:8000/docs

### Skrip bantu (Windows)

Dari root repo, tanpa perlu mengingat perintah:

```powershell
.\start-api.bat            # klik dua kali juga bisa
.\start-api.ps1 -Reload    # auto-restart saat kode berubah
.\stop-api.bat             # hentikan server di port 8000
.\start-api.ps1 -Port 8001 # port lain bila 8000 dipakai
```

Server yang dijalankan lewat skrip ini hidup selama jendela terminalnya terbuka.

> `python api/main.py` wajib dijalankan dari root repo (lokasi folder `api/` dan `models/`).
> Variabel `API_HOST` (default `127.0.0.1`) dan `API_PORT` (default `8000`) bisa diatur.
>
> `scikit-learn` harus **1.6.1** (versi saat model dilatih). Versi lain memunculkan
> `InconsistentVersionWarning` dan hasil bisa tidak valid.

## Endpoint

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/health` | Cek layanan, daftar kelas, jenis model, dan jumlah fitur |
| POST | `/predict` | Satu ulasan: `{"ulasan": "..."}` |
| POST | `/predict/batch` | Maks 1000 ulasan: `{"ulasan": ["...", "..."]}` |

Contoh respons `/health`:

```json
{"status": "ok",
 "kelas": ["NEGATIF", "NETRAL", "POSITIF"],
 "model": "LogisticRegression",
 "jumlah_fitur": 12710}
```

Contoh respons `/predict`:

```json
{"sentimen": "NEGATIF", "keyakinan": 66.6,
 "skor": {"NEGATIF": 66.6, "NETRAL": 16.6, "POSITIF": 16.8}}
```

- `sentimen`: `POSITIF` / `NETRAL` / `NEGATIF` (sama dengan tipe `Sentimen` di `web/lib/data.ts`).
- `keyakinan`: persen 0-100 dari `predict_proba` (LogisticRegression), jadi ini
  probabilitas model yang sebenarnya. Untuk model tanpa `predict_proba`, dipakai
  softmax dari `decision_function` sebagai perkiraan.
- Ulasan yang kosong setelah preprocessing: `/predict` -> HTTP 422; `/predict/batch` ->
  item tersebut berisi `error`, item lain tetap diproses.
- Jika model gagal dimuat, endpoint mengembalikan HTTP 503 (bukan error 500 acak).

## Konfigurasi (environment variable)

| Variabel | Default | Fungsi |
| --- | --- | --- |
| `CORS_ORIGINS` | `http://localhost:3000` | Origin web yang diizinkan (pisahkan dengan koma) |
| `MODEL_PATH` | `models/model.pkl` | Lokasi model (relatif dihitung dari root repo) |
| `TFIDF_PATH` | `models/tfidf.pkl` | Lokasi TF-IDF (relatif dihitung dari root repo) |
| `API_HOST` | `127.0.0.1` | Host saat dijalankan via `python api/main.py` |
| `API_PORT` | `8000` | Port saat dijalankan via `python api/main.py` |

Di `web/.env.local` isi `FASTAPI_URL=http://127.0.0.1:8000`.

## Tes

```bash
pip install -r api/requirements-dev.txt
python -m pytest api -q
```
