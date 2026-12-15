// Tipe data, daftar rumah sakit, dan ringkasan statistik.
// Seluruh ulasan berasal dari hasil klasifikasi model FastAPI (tidak ada data dummy).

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

interface Ringkasan {
  total: number;
  positif: number;
  netral: number;
  negatif: number;
  skorKepuasan: number; // % positif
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
  const kwMap = new Map<string, number>();
  for (const u of ulasan) {
    perSentimen[u.sentimen]++;
    // Kata kunci keluhan hanya dihitung dari ulasan yang diklasifikasi NEGATIF.
    if (u.sentimen === "NEGATIF") {
      for (const k of u.kata_kunci) kwMap.set(k, (kwMap.get(k) ?? 0) + 1);
    }
  }
  return {
    total: ulasan.length,
    positif: perSentimen.POSITIF,
    netral: perSentimen.NETRAL,
    negatif: perSentimen.NEGATIF,
    skorKepuasan: Math.round((perSentimen.POSITIF / total) * 100),
    kataKunciCounts: DAFTAR_KW.map((k) => ({
      kata: k,
      jumlah: kwMap.get(k) ?? 0,
    })),
  };
}

export function formatAngka(angka: number): string {
  return angka.toLocaleString("id-ID");
}
