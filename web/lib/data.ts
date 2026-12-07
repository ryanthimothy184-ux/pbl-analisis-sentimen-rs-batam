// Korpus dummy 602 ulasan — deterministik (LCG) agar aman dari hydration mismatch.
// Seluruh angka dikap "data ilustrasi".

export type Sentimen = "POSITIF" | "NETRAL" | "NEGATIF";
type KataKunci = "antre lama" | "tidak ramah" | "obat" | "mahal";

export interface Ulasan {
  id_tempat: string;
  nama_tempat: string;
  bintang: number; // 1-5
  ulasan: string;
  sentimen: Sentimen;
  keyakinan: number; // 45-95 (%)
  bulan: number; // 0 = Januari
  kata_kunci: string[];
}

export const RUMAH_SAKIT = [
  { id: "RS-001", nama: "RSUD Embung Fatimah" },
  { id: "RS-002", nama: "RS Awal Bros Batam" },
  { id: "RS-003", nama: "RS Graha Hermine" },
] as const;

export const BULAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const TEKS_POSITIF = [
  "Pelayanan cepat dan ramah, dokter menjelaskan tindakannya dengan jelas.",
  "Ruangan bersih, petugas sigap membantu sampai selesai.",
  "Antrean online berjalan lancar, tidak menunggu terlalu lama.",
];

const TEKS_NETRAL = [
  "Biasa saja.",
  "Pelayanan cukup memadai, tidak membekas.",
  "Fasilitas lengkap, tapi parkir sempit.",
];

const TEKS_NEGATIF: Array<{ teks: string; kata_kunci: string[] }> = [
  { teks: "Antre obat lama sekali, petugas tidak ramah.", kata_kunci: ["antre lama", "tidak ramah"] },
  { teks: "Antre obat lama sekali dan kurang ramah.", kata_kunci: ["antre lama"] },
  { teks: "Harga obat mahal padahal pasien banyak menunggu.", kata_kunci: ["mahal", "obat"] },
  { teks: "Petugas tidak ramah saat dimintai tolong di farmasi.", kata_kunci: ["tidak ramah"] },
];

// LCG deterministik: s = (s*1664525 + 1013904223) mod 2^32
function buatRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buatCorpus(jumlah = 602): Ulasan[] {
  const rng = buatRng(20261031);
  const hasil: Ulasan[] = [];
  for (let i = 0; i < jumlah; i++) {
    const r1 = rng();
    const rs = r1 < 0.5 ? 0 : r1 < 0.8 ? 1 : 2; // ~301/181/120
    const r2 = rng();
    const sentimen: Sentimen =
      r2 < 0.45 ? "POSITIF" : r2 < 0.7 ? "NETRAL" : "NEGATIF";
    const bintang =
      sentimen === "POSITIF" ? (r2 * 1000) % 1 < 0.6 ? 5 : 4
      : sentimen === "NETRAL" ? (r2 * 1000) % 1 < 0.6 ? 3 : 4
      : (r2 * 1000) % 1 < 0.6 ? 1 : 2;
    const keyakinan = 48 + Math.floor(rng() * 48); // 48..95
    const bulan = Math.floor(rng() * 12);
    let teks: string;
    let kata_kunci: string[] = [];
    if (sentimen === "POSITIF") {
      teks = TEKS_POSITIF[Math.floor(rng() * TEKS_POSITIF.length)];
    } else if (sentimen === "NETRAL") {
      teks = TEKS_NETRAL[Math.floor(rng() * TEKS_NETRAL.length)];
    } else {
      const p = TEKS_NEGATIF[Math.floor(rng() * TEKS_NEGATIF.length)];
      teks = p.teks;
      kata_kunci = p.kata_kunci;
    }
    hasil.push({
      id_tempat: RUMAH_SAKIT[rs].id,
      nama_tempat: RUMAH_SAKIT[rs].nama,
      bintang,
      ulasan: teks,
      sentimen,
      keyakinan,
      bulan,
      kata_kunci,
    });
  }
  return hasil;
}

interface Ringkasan {
  total: number;
  positif: number;
  netral: number;
  negatif: number;
  skorKepuasan: number; // % positif
  perBulan: number[]; // 12
  kataKunciCounts: Array<{ kata: string; jumlah: number }>;
}

const DAFTAR_KW: KataKunci[] = ["antre lama", "tidak ramah", "obat", "mahal"];

export function buatRingkasan(ulasan: Ulasan[]): Ringkasan {
  const total = ulasan.length || 1;
  const perSentimen: Record<Sentimen, number> = {
    POSITIF: 0,
    NETRAL: 0,
    NEGATIF: 0,
  };
  const perBulan = Array<number>(12).fill(0);
  const kwMap = new Map<string, number>();
  for (const u of ulasan) {
    perSentimen[u.sentimen]++;
    perBulan[u.bulan]++;
    for (const k of u.kata_kunci) kwMap.set(k, (kwMap.get(k) ?? 0) + 1);
  }
  return {
    total: ulasan.length,
    positif: perSentimen.POSITIF,
    netral: perSentimen.NETRAL,
    negatif: perSentimen.NEGATIF,
    skorKepuasan: Math.round((perSentimen.POSITIF / total) * 100),
    perBulan,
    kataKunciCounts: DAFTAR_KW.map((k) => ({
      kata: k,
      jumlah: kwMap.get(k) ?? 0,
    })),
  };
}

export function formatAngka(angka: number): string {
  return angka.toLocaleString("id-ID");
}
