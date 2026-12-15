import { NextRequest, NextResponse } from "next/server";
import { cekSesiApi, panggilFastApi, type PrediksiModel } from "@/lib/fastapi";

const MAKS_PANJANG = 5000;

export async function POST(request: NextRequest) {
  const authError = await cekSesiApi(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const ulasan =
    typeof (body as { ulasan?: unknown })?.ulasan === "string"
      ? (body as { ulasan: string }).ulasan.trim()
      : "";

  if (!ulasan) {
    return NextResponse.json(
      { error: "Teks ulasan wajib diisi." },
      { status: 400 }
    );
  }
  if (ulasan.length > MAKS_PANJANG) {
    return NextResponse.json(
      { error: `Panjang ulasan maksimal ${MAKS_PANJANG} karakter.` },
      { status: 400 }
    );
  }

  const hasil = await panggilFastApi<PrediksiModel>("/predict", { ulasan });
  if (!hasil.ok) {
    return NextResponse.json({ error: hasil.detail }, { status: hasil.status });
  }

  return NextResponse.json(hasil.data);
}
