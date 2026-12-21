import { asc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ulasan as tabelUlasan } from "@/lib/schema";
import { cekSesiApi } from "@/lib/fastapi";
import type { Sentimen, Ulasan } from "@/lib/data";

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
