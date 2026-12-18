import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { asc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { ulasan as tabelUlasan } from "@/lib/schema";
import { cekSesiApi } from "@/lib/fastapi";
import type { Sentimen, Ulasan } from "@/lib/data";

const MAKS_TOTAL = 5000;
const MAKS_PANJANG = 5000;
const UKURAN_CHUNK = 500;
const SENTIMEN: string[] = ["POSITIF", "NETRAL", "NEGATIF"];

function hashUlasan(namaTempat: string, teks: string): string {
  return createHash("sha256")
    .update(`${namaTempat.trim().toLowerCase()}|${teks.trim().toLowerCase()}`)
    .digest("hex");
}

// Validasi ulang di server: data dari peramban tidak boleh dipercaya begitu saja.
function periksa(item: unknown): Ulasan | null {
  if (typeof item !== "object" || item === null) return null;
  const u = item as Record<string, unknown>;
  if (typeof u.id_tempat !== "string" || u.id_tempat.length === 0 || u.id_tempat.length > 20) return null;
  if (typeof u.nama_tempat !== "string" || !u.nama_tempat.trim() || u.nama_tempat.length > 150) return null;
  if (typeof u.ulasan !== "string" || !u.ulasan.trim() || u.ulasan.length > MAKS_PANJANG) return null;
  if (typeof u.sentimen !== "string" || !SENTIMEN.includes(u.sentimen)) return null;
  if (typeof u.bintang !== "number" || !(u.bintang >= 1 && u.bintang <= 5)) return null;
  if (typeof u.keyakinan !== "number" || !(u.keyakinan >= 0 && u.keyakinan <= 100)) return null;
  if (typeof u.bulan !== "number" || !Number.isInteger(u.bulan) || u.bulan < 0 || u.bulan > 11) return null;
  const kk: unknown[] = Array.isArray(u.kata_kunci) ? u.kata_kunci : [];
  if (kk.length > 10 || kk.some((k) => typeof k !== "string" || k.length > 50)) return null;
  return {
    id_tempat: u.id_tempat,
    nama_tempat: u.nama_tempat.trim(),
    bintang: u.bintang,
    ulasan: u.ulasan.trim(),
    sentimen: u.sentimen as Sentimen,
    keyakinan: Math.round(u.keyakinan),
    bulan: u.bulan,
    kata_kunci: kk as string[],
  };
}

// MariaDB mengembalikan kolom JSON sebagai teks, MySQL sebagai larik: tangani keduanya.
function ambilKataKunci(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((k): k is string => typeof k === "string");
  if (typeof v === "string") {
    try {
      return ambilKataKunci(JSON.parse(v));
    } catch {
      return [];
    }
  }
  return [];
}

export async function GET(request: NextRequest) {
  const authError = await cekSesiApi(request);
  if (authError) return authError;

  try {
    const baris = await db.select().from(tabelUlasan).orderBy(asc(tabelUlasan.id)).limit(100000);
    const hasil: Ulasan[] = baris.map((b) => ({
      id_tempat: b.idTempat,
      nama_tempat: b.namaTempat,
      bintang: b.bintang,
      ulasan: b.teks,
      sentimen: b.sentimen as Sentimen,
      keyakinan: b.keyakinan,
      bulan: b.bulan,
      kata_kunci: ambilKataKunci(b.kataKunci),
    }));
    return NextResponse.json({ ulasan: hasil });
  } catch {
    return NextResponse.json(
      { error: "Data tersimpan tidak dapat dimuat dari database." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = await cekSesiApi(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const raw = (body as { ulasan?: unknown })?.ulasan;
  if (!Array.isArray(raw) || raw.length === 0) {
    return NextResponse.json({ error: "Daftar ulasan tidak boleh kosong." }, { status: 400 });
  }
  if (raw.length > MAKS_TOTAL) {
    return NextResponse.json(
      { error: `Maksimal ${MAKS_TOTAL} ulasan per permintaan.` },
      { status: 400 }
    );
  }

  const unik = new Map<string, Ulasan>();
  for (let i = 0; i < raw.length; i++) {
    const v = periksa(raw[i]);
    if (!v) {
      return NextResponse.json({ error: `Data ke-${i + 1} tidak valid.` }, { status: 400 });
    }
    const h = hashUlasan(v.nama_tempat, v.ulasan);
    if (!unik.has(h)) unik.set(h, v);
  }

  const daftar = Array.from(unik, ([hash, v]) => ({
    hash,
    idTempat: v.id_tempat,
    namaTempat: v.nama_tempat,
    bintang: v.bintang,
    teks: v.ulasan,
    sentimen: v.sentimen,
    keyakinan: v.keyakinan,
    bulan: v.bulan,
    kataKunci: v.kata_kunci,
  }));

  try {
    const hitung = () =>
      db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(tabelUlasan);
    const [sebelum] = await hitung();

    for (let i = 0; i < daftar.length; i += UKURAN_CHUNK) {
      await db
        .insert(tabelUlasan)
        .values(daftar.slice(i, i + UKURAN_CHUNK))
        .onDuplicateKeyUpdate({ set: { id: sql`id` } });
    }

    const [sesudah] = await hitung();
    const baru = sesudah.n - sebelum.n;
    return NextResponse.json({ baru, duplikat: raw.length - baru });
  } catch {
    return NextResponse.json(
      { error: "Hasil klasifikasi gagal disimpan ke database." },
      { status: 500 }
    );
  }
}
