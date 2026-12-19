import { type Ulasan } from "./data";

export type BarisCsvValid = Omit<Ulasan, "sentimen" | "keyakinan">;

export const MAKS_UKURAN_BYTE = 20 * 1024 * 1024; // 20 MB
export const MAKS_BARIS = 20000;
const MAKS_PANJANG_ULASAN = 5000; // selaras dengan batas di /api/predict/batch

// ===== Parser CSV minimal (baris terquoted sederhana) =====
function parseCsv(text: string, pemisah: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === pemisah) {
      cur.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      cur.push(field);
      field = "";
      if (cur.some((v) => v.trim() !== "")) rows.push(cur);
      cur = [];
    } else field += c;
  }
  if (field !== "" || cur.length > 0) {
    cur.push(field);
    if (cur.some((v) => v.trim() !== "")) rows.push(cur);
  }
  return rows;
}

const MSG_FORMAT =
  "Format berkas tidak sesuai. Gunakan CSV dengan kolom nama_tempat, bintang, dan ulasan.";
const MSG_IDENTITAS = "Berkas memuat data identitas pengguna dan ditolak.";

// Validasi struktur berkas CSV sesuai kontrak FR-02 sebelum dikirim ke FastAPI.
export function parseCsvUlasan(
  nama: string,
  isi: string
):
  | { ok: true; baris: BarisCsvValid[]; jumlah: number }
  | { ok: false; error: string } {
  if (!nama.toLowerCase().endsWith(".csv")) return { ok: false, error: MSG_FORMAT };
  if (isi.length > MAKS_UKURAN_BYTE) {
    return { ok: false, error: "Ukuran berkas melebihi 20 MB." };
  }

  // Excel sering menambah BOM di awal berkas dan memakai titik koma di Indonesia.
  const bersih = isi.replace(/^\uFEFF/, "");
  const barisPertama = bersih.split(/\r?\n/, 1)[0] ?? "";
  const pemisah = barisPertama.includes(";") && !barisPertama.includes(",") ? ";" : ",";

  const rows = parseCsv(bersih, pemisah);
  if (rows.length < 2) return { ok: false, error: MSG_FORMAT };
  if (rows.length - 1 > MAKS_BARIS) {
    return { ok: false, error: `Maksimal ${MAKS_BARIS} ulasan per berkas.` };
  }

  // Header harus persis 3 kolom sesuai kontrak FR-02.
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const wajib = ["nama_tempat", "bintang", "ulasan"];
  if (header.length !== 3 || wajib.some((w) => !header.includes(w))) {
    // Kolom identitas pengguna tertangkap sebelum ditolak format lain.
    const identitas = header.find((h) =>
      /^(nama_user|namauser|nama user|email|nik|no_telp|telepon|phone)$/.test(h)
    );
    return { ok: false, error: identitas ? MSG_IDENTITAS : MSG_FORMAT };
  }

  const idx = (col: string) => header.indexOf(col);
  const iT = idx("nama_tempat");
  const iB = idx("bintang");
  const iU = idx("ulasan");

  const bulanIni = new Date().getMonth();
  const baris: BarisCsvValid[] = [];

  for (let n = 1; n < rows.length; n++) {
    const r = rows[n];
    const nama_tempat = (r[iT] ?? "").trim();
    const bintang = Number((r[iB] ?? "").trim());
    const teks = (r[iU] ?? "").trim();
    const lokasi = `Data ke-${n}`;

    if (!nama_tempat) return { ok: false, error: `${lokasi}: nama_tempat kosong.` };
    if (!Number.isFinite(bintang) || bintang < 1 || bintang > 5) {
      return { ok: false, error: `${lokasi}: bintang harus berupa angka 1–5.` };
    }
    if (!teks) return { ok: false, error: `${lokasi}: teks ulasan kosong.` };
    if (teks.length > MAKS_PANJANG_ULASAN) {
      return {
        ok: false,
        error: `${lokasi}: teks ulasan melebihi ${MAKS_PANJANG_ULASAN} karakter.`,
      };
    }

    baris.push({
      id_tempat: idUntukNama(nama_tempat),
      nama_tempat,
      bintang,
      ulasan: teks,
      bulan: bulanIni,
      kata_kunci: ekstrakKataKunci(teks),
    });
  }

  return { ok: true, baris, jumlah: baris.length };
}

function idUntukNama(nama: string): string {
  const slug = nama.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const hash = String(hashId(nama)).slice(-4);
  // ID diturunkan dari nama tempat secara otomatis (slug + hash pendek),
  // jadi RS baru tidak perlu dicatat di daftar statis dan tidak akan
  // mendapat fallback RS-999. Maks 20 karakter agar muat kolom id_tempat (varchar 20) di DB.
  return `rs-${slug.slice(0, 12)}-${hash}`.slice(0, 20);
}

function hashId(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return h >>> 0;
}

export function ekstrakKataKunci(teks: string): string[] {
  const t = ` ${teks.toLowerCase()} `;
  const kw: string[] = [];
  if (t.includes("lama") || t.includes("antre")) kw.push("antre lama");
  if (
    t.includes("tidak ramah") ||
    t.includes("kurang ramah") ||
    t.includes("judes") ||
    t.includes("ketus")
  ) {
    kw.push("tidak ramah");
  }
  if (t.includes("obat") || t.includes("farmasi")) kw.push("obat");
  if (t.includes("mahal")) kw.push("mahal");
  return kw;
}
