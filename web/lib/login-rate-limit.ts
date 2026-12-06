// Rate limit login in-memory: cukup untuk satu instance. Kalau deploy multi-instance,
// ganti Map ini dengan Redis/DB.
// shortcut: hitungan hilang saat server restart / multi-instance, pindah ke Redis bila scale-out.
//
// F8 (diterima): bucket per username bersifat global. Penyerang bisa mengunci akun
// selama 2 menit dengan 5 percobaan gagal. Trade-off ini diterima untuk skala aplikasi.

const JENDELA_MS = 2 * 60_000;
const MAKS_GAGAL_PER_AKUN = 5;
const MAKS_GAGAL_PER_IP = 25;

// XFF hanya dipercaya bila aplikasi memang di belakang reverse proxy milik sendiri
// yang selalu menambahkan entri terakhir. Default false.
const TRUST_PROXY = process.env.TRUST_PROXY === "true";

type Catatan = { gagal: number; mulai: number; kunciSampai: number };

const perAkun = new Map<string, Catatan>();
const perIp = new Map<string, Catatan>();

function normalisasiUsername(username: string): string {
  return username.trim().toLowerCase();
}

function ambil(map: Map<string, Catatan>, key: string): Catatan {
  const sekarang = Date.now();
  const lama = map.get(key);
  if (!lama || (sekarang - lama.mulai > JENDELA_MS && lama.kunciSampai < sekarang)) {
    const baru: Catatan = { gagal: 0, mulai: sekarang, kunciSampai: 0 };
    map.set(key, baru);
    return baru;
  }
  return lama;
}

export function sisaKunci(ip: string | null, username: string): number {
  const sekarang = Date.now();
  const akun = ambil(perAkun, normalisasiUsername(username)).kunciSampai;
  const ipKunci = ip ? ambil(perIp, ip).kunciSampai : 0;
  return Math.max(0, Math.ceil((Math.max(akun, ipKunci) - sekarang) / 1000));
}

export function catatGagal(ip: string | null, username: string): void {
  const sekarang = Date.now();
  const akun = ambil(perAkun, normalisasiUsername(username));
  akun.gagal += 1;
  if (akun.gagal >= MAKS_GAGAL_PER_AKUN) akun.kunciSampai = sekarang + JENDELA_MS;

  if (!ip) return;
  const ipCat = ambil(perIp, ip);
  ipCat.gagal += 1;
  if (ipCat.gagal >= MAKS_GAGAL_PER_IP) ipCat.kunciSampai = sekarang + JENDELA_MS;
}

export function catatSukses(ip: string | null, username: string): void {
  perAkun.delete(normalisasiUsername(username));
  if (ip) perIp.delete(ip);
}

// Tanpa TRUST_PROXY, IP diabaikan sepenuhnya: bucket hanya per username.
export function ipDari(request: Request): string | null {
  if (!TRUST_PROXY) return null;

  const diteruskan = request.headers.get("x-forwarded-for");
  if (!diteruskan) return null;
  // Entri terakhir adalah yang ditambahkan proxy tepercaya, bukan dari client.
  const entri = diteruskan.split(",");
  return entri[entri.length - 1]?.trim() || null;
}
