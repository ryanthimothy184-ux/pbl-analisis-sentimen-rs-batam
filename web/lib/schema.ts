import { char, int, json, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

// Akun admin/analis untuk login web. Tanpa tabel session: Auth.js memakai JWT.
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).notNull().default("analis"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Hasil klasifikasi ulasan dari CSV. `hash` (nama_tempat + teks) mencegah ulasan ganda.
export const ulasan = mysqlTable("ulasan", {
  id: int("id").autoincrement().primaryKey(),
  hash: char("hash", { length: 64 }).notNull().unique(),
  idTempat: varchar("id_tempat", { length: 20 }).notNull(),
  namaTempat: varchar("nama_tempat", { length: 150 }).notNull(),
  bintang: int("bintang").notNull(),
  teks: text("teks").notNull(),
  sentimen: varchar("sentimen", { length: 10 }).notNull(),
  keyakinan: int("keyakinan").notNull(),
  bulan: int("bulan").notNull(), // 0 = Januari
  kataKunci: json("kata_kunci").$type<string[]>().notNull(),
  dibuatPada: timestamp("dibuat_pada").notNull().defaultNow(),
});
