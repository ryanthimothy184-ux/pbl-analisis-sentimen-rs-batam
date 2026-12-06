import { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";
import {
  catatGagal,
  catatSukses,
  ipDari,
  sisaKunci,
} from "@/lib/login-rate-limit";

const { GET, POST: authPost } = handlers;

export { GET };

// Bungkus POST hanya untuk callback credentials agar bisa membatasi percobaan login.
export async function POST(request: Request) {
  const url = new URL(request.url);

  if (!url.pathname.endsWith("/callback/credentials")) {
    return authPost(request as NextRequest);
  }

  const mentah = await request.text();
  const ip = ipDari(request);
  const username =
    new URLSearchParams(mentah).get("username")?.trim().slice(0, 64) || "-";

  const tunggu = sisaKunci(ip, username);
  if (tunggu > 0) {
    console.warn(`[auth] rate-limited username=${username} ip=${ip ?? "-"}`);
    return Response.json(
      { url: `${url.origin}/masuk?error=RateLimited` },
      { status: 429, headers: { "Retry-After": String(tunggu) } }
    );
  }

  const respons = await authPost(
    new NextRequest(request.url, {
      method: request.method,
      headers: request.headers,
      body: mentah,
    })
  );

  const setCookie = respons.headers.get("set-cookie") ?? "";
  if (setCookie.includes("authjs.session-token")) {
    catatSukses(ip, username);
  } else {
    console.warn(`[auth] gagal login username=${username} ip=${ip ?? "-"}`);
    catatGagal(ip, username);
  }

  return respons;
}
