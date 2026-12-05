import { RUMAH_SAKIT, type Sentimen, type Ulasan } from "./data";

// ===== Parser CSV minimal (baris terquoted sederhana) =====
export function parseCsv(text: string): string[][] {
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

// Validasi + klasifikasi berkas CSV sesuai FR-02/FR-03.
export function validasiCsv(
  nama: string,
  isi: string
): { ok: true; ulasan: Ulasan[]; jumlah: number } | { ok: false; error: string } {
  if (!nama.toLowerCase().endsWith(".csv")) return { ok: false, error: MSG_FORMAT };

  const rows = parseCsv(isi);
  if (rows.length < 2) return { ok: false, error: MSG_FORMAT };

  // Header harus persis 3 kolom sesuai kontrak FR-02.
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const wajib = ["nama_tempat", "bintang", "ulasan"];
  if (
    header.length !== 3 ||
    wajib.some((w) => !header.includes(w))
  ) {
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

  const ulasan: Ulasan[] = [];
  for (const r of rows.slice(1)) {
    const namaTempat = (r[iT] ?? "").trim();
    const bintang = Number((r[iB] ?? "").trim());
    const teks = (r[iU] ?? "").trim();
    if (
      !namaTempat ||
      !Number.isFinite(bintang) ||
      bintang < 1 ||
      bintang > 5 ||
      !teks
    ) {
      return { ok: false, error: MSG_FORMAT };
    }
    const hariIni = new Date();
    const kl = klasifikasiTeks(teks);
    ulasan.push({
      hospitalId: idUntukNama(namaTempat),
      hospital: namaTempat,
      bintang,
      teks,
      sentimen: kl.sentimen,
      keyakinan: kl.keyakinan,
      bulan: hariIni.getMonth(),
      kataKunci: kl.kataKunci,
    });
  }
  return { ok: true, ulasan, jumlah: ulasan.length };
}

function idUntukNama(nama: string): string {
  const cocok = RUMAH_SAKIT.find(
    (r) => r.nama.toLowerCase() === nama.trim().toLowerCase()
  );
  return cocok ? cocok.id : "RS-999";
}

// ===== Klasifikasi kata-kunci (dummy, jujur: bukan model nyata) =====
const KATA_POSITIF = ["cepat", "ramah", "bersih", "lancar", "memuaskan"];
const KATA_NEGATIF = ["lama", "mahal", "buruk", "tidak ramah", "tidak ", "kurang "];

export function klasifikasiTeks(teks: string): {
  sentimen: Sentimen;
  keyakinan: number;
  kataKunci: string[];
} {
  const t = " " + teks.toLowerCase() + " ";
  const pos = KATA_POSITIF.filter((k) => t.includes(k));
  const neg = KATA_NEGATIF.filter((k) => t.includes(k));
  const kw: string[] = [];
  if (t.includes("lama")) kw.push("antre lama");
  if (t.includes("ramah")) kw.push("tidak ramah");
  const sentimen: Sentimen =
    neg.length > pos.length ? "NEGATIF" : pos.length > 0 ? "POSITIF" : "NETRAL";
  // keyakinan = bobot jumlah kata kunci, dekoratif (data ilustrasi)
  const keyakinan = Math.min(
    95,
    Math.max(45, 52 + (sentimen === "NETRAL" ? 0 : 8 * (pos.length + neg.length)))
  );
  return { sentimen, keyakinan, kataKunci: kw };
}
