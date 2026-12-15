import { RUMAH_SAKIT, type Ulasan } from "./data";

export type BarisCsvValid = Omit<Ulasan, "sentimen" | "keyakinan">;

// ===== Parser CSV minimal (baris terquoted sederhana) =====
function parseCsv(text: string): string[][] {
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
    else if (c === ",") {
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

  const rows = parseCsv(isi);
  if (rows.length < 2) return { ok: false, error: MSG_FORMAT };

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

  for (const r of rows.slice(1)) {
    const nama_tempat = (r[iT] ?? "").trim();
    const bintang = Number((r[iB] ?? "").trim());
    const teks = (r[iU] ?? "").trim();
    if (
      !nama_tempat ||
      !Number.isFinite(bintang) ||
      bintang < 1 ||
      bintang > 5 ||
      !teks
    ) {
      return { ok: false, error: MSG_FORMAT };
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
  const cocok = RUMAH_SAKIT.find(
    (r) => r.nama.toLowerCase() === nama.trim().toLowerCase()
  );
  return cocok ? cocok.id : "RS-999";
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
