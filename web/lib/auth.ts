import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { eq } from "drizzle-orm";
import { randomBytes, scrypt, scryptSync, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "./db";
import { users } from "./schema";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: string,
  keylen: number
) => Promise<Buffer>;

const PANJANG_KUNCI = 64;

const AUTH_SECRET = process.env.AUTH_SECRET;
if (!AUTH_SECRET || AUTH_SECRET.length < 32) {
  throw new Error(
    "AUTH_SECRET wajib diisi dan minimal 32 karakter. Hasilkan: openssl rand -base64 32"
  );
}

// Hash dummy valid agar jalur "username tidak ada" tetap membayar biaya scrypt
// yang sama dengan jalur "username ada, sandi salah" (menutup timing oracle F2).
const DUMMY_SALT = randomBytes(16).toString("hex");
const DUMMY_HASH = `scrypt$${DUMMY_SALT}$${scryptSync(
  randomBytes(32).toString("hex"),
  DUMMY_SALT,
  PANJANG_KUNCI
).toString("hex")}`;

// Format hash: scrypt$<saltHex>$<hashHex>. Salt acak per akun.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const kunci = await scryptAsync(password, salt, PANJANG_KUNCI);
  return `scrypt$${salt}$${kunci.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  tersimpan: string
): Promise<boolean> {
  const [algo, salt, hashHex] = tersimpan.split("$");
  if (algo !== "scrypt" || !salt || !/^[0-9a-f]+$/i.test(hashHex ?? "")) {
    return false;
  }
  const hash = Buffer.from(hashHex, "hex");
  if (hash.length !== PANJANG_KUNCI) return false;
  const kunci = await scryptAsync(password, salt, hash.length);
  return timingSafeEqual(hash, kunci);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: AUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 },
  pages: { signIn: "/masuk" },
  providers: [
    Credentials({
      name: "Akun admin/analis",
      credentials: {
        username: { label: "Nama pengguna", type: "text" },
        password: { label: "Kata sandi", type: "password" },
      },
      async authorize(credentials) {
        const username =
          typeof credentials?.username === "string"
            ? credentials.username.trim()
            : "";
        const password =
          typeof credentials?.password === "string" ? credentials.password : "";
        if (!username || !password || username.length > 64 || password.length > 200) {
          return null;
        }

        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.username, username))
          .limit(1);
        if (!user) {
          // Tetap verifikasi terhadap hash dummy agar waktu respons setara.
          await verifyPassword(password, DUMMY_HASH);
          return null;
        }

        const cocok = await verifyPassword(password, user.passwordHash);
        if (!cocok) return null;

        return {
          id: String(user.id),
          name: user.username,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
});
