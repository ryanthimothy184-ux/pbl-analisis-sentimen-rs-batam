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
