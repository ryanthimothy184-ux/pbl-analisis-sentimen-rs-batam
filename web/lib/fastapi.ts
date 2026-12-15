import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import type { Sentimen } from "./data";

export interface PrediksiModel {
  sentimen: Sentimen;
  keyakinan: number;
  skor: Record<Sentimen, number>;
}

export interface PrediksiBatchItem {
  sentimen: Sentimen | null;
  keyakinan: number | null;
  skor: Record<Sentimen, number> | null;
  error?: string | null;
}

const TIMEOUT_MS = 30_000;

/** Memastikan request API memiliki sesi JWT Auth.js yang valid (defense-in-depth). */
export async function cekSesiApi(request: NextRequest): Promise<NextResponse | null> {
  const secret = process.env.AUTH_SECRET;
  const secureCookie =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const token = secret
    ? await getToken({ req: request, secret, secureCookie })
    : null;

  if (!token) {
    return NextResponse.json(
      { error: "Sesi tidak valid atau telah berakhir. Silakan masuk kembali." },
      { status: 401 }
    );
  }
  return null;
}

function ambilFastApiBaseUrl(): string | null {
  const raw = process.env.FASTAPI_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return raw.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/** Meneruskan permintaan JSON ke layanan inferensi FastAPI. */
export async function panggilFastApi<T>(
  path: string,
  payload: unknown
): Promise<{ ok: true; data: T } | { ok: false; status: number; detail: string }> {
  const baseUrl = ambilFastApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      status: 503,
      detail: "FASTAPI_URL belum dikonfigurasi di server web.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: controller.signal,
    });

    const body = (await res.json().catch(() => null)) as
      | { detail?: unknown }
      | T
      | null;

    if (!res.ok) {
      const detailObj = body as { detail?: unknown } | null;
      const detail =
        typeof detailObj?.detail === "string"
          ? detailObj.detail
          : "Permintaan ke layanan model gagal diproses.";
      return { ok: false, status: res.status, detail };
    }

    if (body === null) {
      return {
        ok: false,
        status: 502,
        detail: "Respons layanan model tidak valid.",
      };
    }

    return { ok: true, data: body as T };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      status: isTimeout ? 504 : 503,
      detail: isTimeout
        ? "Layanan model FastAPI melebihi batas waktu respons."
        : "Layanan model FastAPI tidak dapat dihubungi. Pastikan server FastAPI berjalan.",
    };
  } finally {
    clearTimeout(timer);
  }
}
