# Backend Autentikasi Admin/Analis

Dokumen ini menjelaskan autentikasi nyata untuk aplikasi web (`web/`): MySQL + Drizzle ORM +
Auth.js v5 (Credentials, strategi JWT) + hash `scrypt` dari `node:crypto`. Model ML tidak
disentuh pada pekerjaan ini.

## 0. Menjalankan MySQL XAMPP

Database proyek ini berjalan di MySQL/MariaDB bawaan XAMPP, port **3306**:

```bash
sudo /opt/lampp/lampp startmysql   # nyalakan MySQL saja
sudo /opt/lampp/lampp status        # cek status Apache/MySQL/ProFTPD
sudo /opt/lampp/lampp stopmysql     # matikan
```

Apache tidak diperlukan untuk backend ini (hanya perlu bila membuka phpMyAdmin).

Cek bisa diakses:

```bash
mysql -h127.0.0.1 -P3306 -uroot -e 'SELECT VERSION();'
```

- XAMPP secara default memakai user `root` **tanpa password**. Bila password root
  sudah diatur, sesuaikan `DATABASE_URL` menjadi
  `mysql://root:PASSWORD@127.0.0.1:3306/sentimen_rs`.
- Port diatur di `/opt/lampp/etc/my.cnf` (`port = 3306`). Bila diubah, sesuaikan
  juga `DATABASE_URL` di `web/.env.local`.
- Bila MySQL lain sudah memakai port 3306, matikan dulu atau ubah port salah satu.

### Memindahkan data dari MariaDB sistem (3307) — sekali jalan

```bash
# dump dari MariaDB sistem lama
mysqldump -h127.0.0.1 -P3307 -uroot --databases sentimen_rs > /tmp/sentimen_rs.sql
# import ke MySQL XAMPP
mysql -h127.0.0.1 -P3306 -uroot < /tmp/sentimen_rs.sql
mysql -h127.0.0.1 -P3306 -uroot sentimen_rs -e 'SELECT id,username,role FROM users;'
```

Lalu pastikan `DATABASE_URL` di `web/.env.local` sudah port 3306, dan verifikasi
login (bagian 8) ulang.

## 1. Arsitektur

```
Browser
  ├─ GET /                → proxy.ts verifikasi JWT → redirect /masuk bila tidak valid
  ├─ /masuk               → form Login (UI sama seperti sebelumnya)
  ├─ POST signIn()        → /api/auth/callback/credentials
  │                          └─ authorize(): SELECT users WHERE username = ?
  │                             verifyPassword() = scrypt + timingSafeEqual
  └─ Cookie authjs.session-token (JWT, HttpOnly, SameSite=Lax)
```

- **Auth.js v5** (`next-auth@5.0.0-beta.32`) dengan Credentials provider dan `session.strategy = "jwt"`
  sehingga tidak ada tabel session.
- **Drizzle ORM + mysql2** untuk akses MySQL. Pool dibuat singleton di `web/lib/db.ts`.
- **Hash password** memakai `scrypt` bawaan Node (tanpa dependency native), format
  `scrypt$<saltHex>$<hashHex>` (salt 16 byte, hash 64 byte).
- **proxy.ts** memverifikasi JWT Auth.js dengan `getToken()` (dekripsi + cek `exp`), tanpa query
  DB, lalu redirect ke `/masuk` bila token tidak ada/palsu/kedaluwarsa.
- Tampilan (Login, Header, menu, layar Uji/Unggah/Hasil/Dashboard, CSS) tidak diubah.
  Perubahan frontend hanya wiring: submit login ke `signIn`, sesi halaman, dan tombol keluar
  ke `signOut`.

## 2. Skema Tabel `users`

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | `INT` | PK, AUTO_INCREMENT |
| `username` | `VARCHAR(64)` | UNIQUE, NOT NULL |
| `password_hash` | `VARCHAR(255)` | NOT NULL, format `scrypt$salt$hash` |
| `role` | `VARCHAR(20)` | NOT NULL, DEFAULT `'analis'` |
| `created_at` | `TIMESTAMP` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |

Nilai role yang dipakai: `admin` (dibuat oleh seed) dan `analis` (default untuk akun baru).
Dokumentasi ini memilih `'analis'` sebagai default karena peran utama aplikasi adalah analis;
admin adalah peran istimewa yang diberikan lewat seed/SQL.

Migrasi awal: `web/drizzle/0000_chunky_obadiah_stane.sql`. Riwayat migrasi dicatat Drizzle di
tabel `__drizzle_migrations`.

## 3. Environment Variables

Salin `web/.env.example` menjadi `web/.env.local` (sudah di-gitignore, jangan di-commit):

```dotenv
DATABASE_URL=mysql://root@127.0.0.1:3306/sentimen_rs
AUTH_SECRET=<openssl rand -base64 32>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=Admin#12345
FASTAPI_URL=
```

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | ya | Koneksi MySQL, server-only. Jangan pakai `NEXT_PUBLIC_`. |
| `AUTH_SECRET` | ya | Kunci enkripsi JWT Auth.js, minimal 32 karakter acak. |
| `ADMIN_USERNAME` | untuk seed | Username akun admin. |
| `ADMIN_PASSWORD` | untuk seed | Password akun admin, minimal 8 karakter. |
| `FASTAPI_URL` | tidak | Alamat layanan inferensi (belum dipakai di scope ini). |

Variabel Supabase lama sudah dihapus dari `.env.example`.

## 4. Migrasi Database dan Seed

Prasyarat: MySQL XAMPP aktif (lihat bagian 0, `mysql -h127.0.0.1 -P3306 -uroot -e 'SELECT 1'`).

```bash
cd web
pnpm install

# 1) Buat file migrasi dari web/lib/schema.ts (hanya jika schema berubah)
pnpm db:generate

# 2) Terapkan migrasi. drizzle-kit membaca DATABASE_URL dari environment.
set -a && . ./.env.local && set +a
pnpm db:migrate

# 3) Seed akun admin (idempoten; username sama akan di-update)
pnpm db:seed
```

`pnpm db:seed` menjalankan `scripts/seed-admin.mjs` dengan `--env-file-if-exists=.env.local`.
Fallback yang didokumentasikan bila env tidak diisi:

- `ADMIN_USERNAME=admin`
- `ADMIN_PASSWORD=Admin#12345`

Seed memakai `INSERT ... ON DUPLICATE KEY UPDATE`, jadi menjalankannya ulang akan mereset
password admin ke nilai env saat itu dan memastikan `role='admin'`.

## 5. Cara Login

1. Buka `/` (atau langsung `/masuk`).
2. Isi **Nama pengguna** dan **Kata sandi** (label dan tampilan tetap seperti desain awal).
3. Berhasil → cookie `authjs.session-token` dibuat dan diarahkan ke `/`.
4. Gagal → pesan generik “Nama pengguna atau kata sandi salah.” (tanpa membocorkan apakah
   username ada).
5. Tombol **Keluar** memanggil `signOut()` sehingga cookie sesi dihapus dan kembali ke `/masuk`.

## 6. Menambah Akun Analis/Admin

Seed hanya membuat satu admin. Untuk akun tambahan, buat hash dengan helper yang sama lalu
`INSERT`:

```bash
cd web
set -a && . ./.env.local && set +a

HASH=$(node -e '
const { randomBytes, scryptSync } = require("node:crypto");
const salt = randomBytes(16).toString("hex");
const hash = scryptSync(process.argv[1], salt, 64).toString("hex");
process.stdout.write(`scrypt$${salt}$${hash}`);
' 'SandiAnalis#123')

mysql -h127.0.0.1 -P3306 -uroot sentimen_rs -e \
  "INSERT INTO users (username, password_hash, role) VALUES ('analis1', '$HASH', 'analis');"
```

Ganti `role` menjadi `admin` bila akun tersebut perlu peran admin. Jangan pernah menyimpan
password plaintext.

## 7. Catatan Keamanan

- `AUTH_SECRET`, `DATABASE_URL`, dan kredensial seed adalah **server-only**. Jangan pakai
  prefiks `NEXT_PUBLIC_`, jangan commit `web/.env.local`.
- Password disimpan sebagai hash `scrypt` + salt acak per akun; verifikasi memakai
  `timingSafeEqual`.
- Login gagal selalu mengembalikan pesan generik dan tidak membedakan username tidak ada vs
  password salah. Saat username tidak ditemukan, `authorize()` tetap menjalankan
  `verifyPassword()` terhadap `DUMMY_HASH` agar waktu respons setara (menutup timing oracle).
- **Rate limiting login** ada di `web/lib/login-rate-limit.ts` (in-memory):
  - Bucket utama adalah **username ternormalisasi** (`trim` + `toLowerCase`), global per akun:
    5 gagal dalam 2 menit → kunci 2 menit (HTTP 429 + `Retry-After`). `Admin` dan `admin`
    memakai bucket yang sama.
  - Bucket per-IP (25 gagal / 2 menit) **hanya aktif bila `TRUST_PROXY=true`**. Saat aktif,
    `X-Forwarded-For` hanya dibaca dari entri **terakhir** (yang ditambahkan reverse proxy),
    bukan entri pertama dari client.
  - `TRUST_PROXY` default `false`; set `true` hanya jika aplikasi berada di belakang reverse
    proxy milik sendiri yang selalu meng-append `X-Forwarded-For`. Tanpa proxy seperti itu,
    header tersebut diabaikan sepenuhnya.
  - Login sukses mereset hitungan. Hitungan hilang saat server restart dan tidak dibagi
    antar-instance; pindah ke Redis/DB bila deploy multi-instance.
- **Verifikasi sesi di proxy**: `web/proxy.ts` memakai `getToken()` dari `next-auth/jwt` dengan
  `AUTH_SECRET`, sehingga cookie palsu/kedaluwarsa ditolak `307` ke `/masuk` (bukan `200`).
  Proxy tidak melakukan query DB; otorisasi data tetap harus di server.
- **Masa sesi JWT 24 jam** (`session.maxAge = 60 * 60 * 24`). Logout menghapus cookie di client,
  tetapi token lama secara stateless masih valid sampai `exp` — tidak ada denylist/session table.
  Ini keterbatasan yang diterima; jendela replay dipersempit dari default 30 hari menjadi 24 jam.
- **Security headers** di `next.config.ts` untuk semua path: `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
  CSP sengaja belum ditambahkan agar HMR `next dev` tidak rusak; tinjau ulang saat produksi.
- **F4 (diterima)**: role `admin`/`analis` disimpan di JWT/sesi tetapi belum ditegakkan di UI
  maupun route. Semua akun yang login memiliki akses fitur yang sama. Risiko ini diterima
  pemilik produk; jika kelak ada fitur khusus admin, tegakkan role di server (bukan menyembunyikan
  tombol di client).
- **F8 (diterima)**: karena bucket bersifat global per username, penyerang dapat mengunci akun
  selama 2 menit dengan 5 percobaan gagal. Trade-off ini diterima untuk skala aplikasi.
- Rate limit in-memory hilang saat restart dan tidak cocok untuk multi-instance (Info-1).

## 8. Cara Testing

### Build

```bash
cd web
pnpm build
```

Hasil: lolos (`✓ Compiled successfully`, TypeScript lolos, route `/`, `/masuk`,
`/api/auth/[...nextauth]`, dan Proxy terdaftar).

### Uji end-to-end dengan curl

Jalankan `pnpm dev --port 3010`, lalu:

```bash
# 1) Halaman terlindungi tanpa cookie → redirect ke /masuk
curl -s -o /dev/null -D - http://localhost:3010/ | grep -Ei '^(HTTP|location)'
# HTTP/1.1 307 Temporary Redirect
# location: /masuk

# 2) Halaman login tetap bisa diakses
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3010/masuk   # 200

# 3) Ambil CSRF + cookie
curl -s -c /tmp/cj.txt http://localhost:3010/api/auth/csrf

# 4) Login salah (tidak menghasilkan cookie sesi)
CSRF=$(curl -s -c /tmp/cj_salah.txt http://localhost:3010/api/auth/csrf \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).csrfToken')
curl -s -o /dev/null -D - -b /tmp/cj_salah.txt -c /tmp/cj_salah.txt \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode "csrfToken=$CSRF" \
  --data-urlencode 'username=admin' \
  --data-urlencode 'password=salah-sekali' \
  --data-urlencode 'callbackUrl=http://localhost:3010/' \
  http://localhost:3010/api/auth/callback/credentials
# HTTP/1.1 302 Found
# location: http://localhost:3010/masuk?error=CredentialsSignin&code=credentials

# 5) Login benar → cookie authjs.session-token
CSRF2=$(curl -s -c /tmp/cj_benar.txt http://localhost:3010/api/auth/csrf \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).csrfToken')
curl -s -o /dev/null -D - -b /tmp/cj_benar.txt -c /tmp/cj_benar.txt \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode "csrfToken=$CSRF2" \
  --data-urlencode 'username=admin' \
  --data-urlencode 'password=Admin#12345' \
  --data-urlencode 'callbackUrl=http://localhost:3010/' \
  http://localhost:3010/api/auth/callback/credentials

# 6) Sesi valid
curl -s -b /tmp/cj_benar.txt http://localhost:3010/api/auth/session
# {"user":{"name":"admin","id":"1","role":"admin"},"expires":"..."}

# 7) Halaman utama dengan cookie
curl -s -o /dev/null -w '%{http_code}\n' -b /tmp/cj_benar.txt http://localhost:3010/  # 200
```

### Verifikasi database dan hash

```bash
mysql -h127.0.0.1 -P3306 -uroot sentimen_rs -e \
  'SHOW TABLES; SELECT id,username,role FROM users;'
```

Hash tidak boleh berupa plaintext:

```bash
mysql -h127.0.0.1 -P3306 -uroot sentimen_rs -e \
  "SELECT username, LEFT(password_hash, 15) AS prefix, LENGTH(password_hash) AS len FROM users;"
# admin | scrypt$... | 168
```

## 9. Struktur File Terkait

```
web/
├─ app/
│  ├─ api/auth/[...nextauth]/route.ts   # handler GET/POST Auth.js
│  ├─ masuk/page.tsx                    # halaman form login
│  ├─ layout.tsx                        # dibungkus SessionProvider
│  └─ page.tsx                          # sesi nyata + signOut
├─ components/screens/Login.tsx         # wiring signIn credentials (tampilan tetap)
├─ lib/auth.ts                          # Auth.js config + scrypt helper
├─ lib/providers.tsx                    # SessionProvider (client)
├─ lib/db.ts                            # pool mysql2 + Drizzle singleton
├─ lib/schema.ts                        # tabel users
├─ proxy.ts                             # proteksi rute (verifikasi JWT)
├─ drizzle.config.ts
├─ drizzle/                             # migrasi SQL
├─ scripts/seed-admin.mjs
└─ types/next-auth.d.ts
```
