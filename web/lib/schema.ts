import { int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

// Akun admin/analis untuk login web. Tanpa tabel session: Auth.js memakai JWT.
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).notNull().default("analis"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
