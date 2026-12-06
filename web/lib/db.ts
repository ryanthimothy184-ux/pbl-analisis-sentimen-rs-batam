import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";

// Singleton pool agar hot-reload Next dev tidak membuka koneksi baru terus-menerus.
const globalForDb = globalThis as unknown as { pool?: mysql.Pool };

function buatPool() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL belum diisi. Salin web/.env.example ke web/.env.local.");
  }
  return mysql.createPool({ uri: url, connectionLimit: 10 });
}

const pool = globalForDb.pool ?? buatPool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool);
