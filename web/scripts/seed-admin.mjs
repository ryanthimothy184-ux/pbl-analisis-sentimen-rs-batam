import { randomBytes, scryptSync } from "node:crypto";
import { createConnection } from "mysql2/promise";

// Seed akun admin. Idempoten: username yang sama akan diperbarui, bukan duplikat.
const url = process.env.DATABASE_URL ?? "mysql://root@127.0.0.1:3306/sentimen_rs";
const username = (process.env.ADMIN_USERNAME ?? "admin").trim();
const password = process.env.ADMIN_PASSWORD;

if (!password) {
  throw new Error("ADMIN_PASSWORD wajib diisi (minimal 8 karakter).");
}
if (!/^[A-Za-z0-9._-]{3,64}$/.test(username)) {
  throw new Error(
    "ADMIN_USERNAME minimal 3 karakter, maksimal 64, hanya huruf/angka/._-"
  );
}
if (password.length < 8) {
  throw new Error("ADMIN_PASSWORD minimal 8 karakter.");
}

const salt = randomBytes(16).toString("hex");
const hash = scryptSync(password, salt, 64).toString("hex");
const passwordHash = `scrypt$${salt}$${hash}`;

const conn = await createConnection(url);
try {
  await conn.execute(
  `INSERT INTO users (username, password_hash, role)
   VALUES (?, ?, 'admin')
   ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = 'admin'`,
  [username, passwordHash]
);
console.log(`Akun admin siap: ${username}`);
} finally {
  await conn.end();
}
