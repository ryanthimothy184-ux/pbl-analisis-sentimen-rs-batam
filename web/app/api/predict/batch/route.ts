import { NextRequest, NextResponse } from "next/server";
import {
  cekSesiApi,
  panggilFastApi,
  type PrediksiBatchItem,
} from "@/lib/fastapi";

const MAKS_CHUNK_FASTAPI = 1000;
const MAKS_TOTAL_PER_REQUEST = 5000;
const MAKS_PANJANG_ULASAN = 5000;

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
    return NextResponse.json(
      { error: "Daftar ulasan tidak boleh kosong." },
      { status: 400 }
    );
  }
  if (raw.length > MAKS_TOTAL_PER_REQUEST) {
    return NextResponse.json(
      { error: `Maksimal ${MAKS_TOTAL_PER_REQUEST} ulasan per permintaan batch.` },
      { status: 400 }
    );
  }

  const daftar: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string" || item.length > MAKS_PANJANG_ULASAN) {
      return NextResponse.json(
        { error: `Setiap ulasan harus berupa teks maksimal ${MAKS_PANJANG_ULASAN} karakter.` },
        { status: 400 }
      );
    }
    daftar.push(item);
  }

  const semuaHasil: PrediksiBatchItem[] = [];
  for (let i = 0; i < daftar.length; i += MAKS_CHUNK_FASTAPI) {
    const chunk = daftar.slice(i, i + MAKS_CHUNK_FASTAPI);
    const res = await panggilFastApi<PrediksiBatchItem[]>("/predict/batch", {
      ulasan: chunk,
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.detail }, { status: res.status });
    }
    semuaHasil.push(...res.data);
  }

  return NextResponse.json({ hasil: semuaHasil });
}
