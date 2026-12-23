// Memuat dataset ulasan tetap ke database SEKALI saja (pengganti fitur Unggah CSV).
// Tiap ulasan diklasifikasi oleh model FastAPI, lalu disimpan ke tabel `ulasan`.
//
// Pakai (dari folder web, FastAPI dan MySQL harus menyala):
//   node --env-file=.env.local scripts/muat-data.mjs "<alamat csv>" --coba   (uji 5 ulasan, tanpa simpan)
//   node --env-file=.env.local scripts/muat-data.mjs "<alamat csv>"          (muat semua)
// Aman dijalankan ulang: ulasan yang sudah tersimpan dilewati.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import mysql from "mysql2/promise";

const UKURAN_CHUNK = 200;
const MAKS_PANJANG = 5000;

function parseCsv(text, sep) {
  const rows = [];
  let cur = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === sep) { cur.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      cur.push(field); field = "";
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

function kataKunci(teks) {
  const t = ` ${teks.toLowerCase()} `;
  const kw = [];
  if (t.includes("lama") || t.includes("antre")) kw.push("antre lama");
  if (["tidak ramah", "kurang ramah", "judes", "ketus"].some((k) => t.includes(k))) kw.push("tidak ramah");
  if (t.includes("obat") || t.includes("farmasi")) kw.push("obat");
  if (t.includes("mahal")) kw.push("mahal");
  return kw;
}

const hashUlasan = (nama, teks) =>
  createHash("sha256").update(`${nama.trim().toLowerCase()}|${teks.trim().toLowerCase()}`).digest("hex");

const berkas = process.argv[2];
const coba = process.argv.includes("--coba");
if (!berkas) { console.error("Sebutkan alamat berkas CSV."); process.exit(1); }

const dbUrl = process.env.DATABASE_URL;
const apiUrl = process.env.FASTAPI_URL?.trim().replace(/\/+$/, "");
if (!apiUrl) { console.error("FASTAPI_URL belum diisi di .env.local."); process.exit(1); }
if (!dbUrl && !coba) { console.error("DATABASE_URL belum diisi di .env.local."); process.exit(1); }

const isi = readFileSync(berkas, "utf8").replace(/^\uFEFF/, "");
const barisPertama = isi.split(/\r?\n/, 1)[0] ?? "";
const sep = barisPertama.includes(";") && !barisPertama.includes(",") ? ";" : ",";
const rows = parseCsv(isi, sep);
const header = rows[0].map((h) => h.trim().toLowerCase());
const iT = header.indexOf("nama_tempat"), iB = header.indexOf("bintang");
// Kolom teks boleh bernama "ulasan" atau "review".
const iU = header.indexOf("ulasan") >= 0 ? header.indexOf("ulasan") : header.indexOf("review");
if (iT < 0 || iB < 0 || iU < 0) {
  console.error("Kolom wajib: nama_tempat, bintang, ulasan (atau review).");
  console.error("Kolom yang ditemukan:", header.join(" | "));
  process.exit(1);
}

const bulan = new Date().getMonth();
let data = [];
const lihat = new Set();
for (const r of rows.slice(1)) {
  const nama = (r[iT] ?? "").trim();
  const bintang = Number((r[iB] ?? "").trim());
  const teks = (r[iU] ?? "").trim();
  if (!nama || !teks || teks.length > MAKS_PANJANG || !(bintang >= 1 && bintang <= 5)) continue;
  const hash = hashUlasan(nama, teks);
  if (lihat.has(hash)) continue;
  lihat.add(hash);
  data.push({ hash, nama, bintang, teks });
}

// Nomor rumah sakit berdasarkan urutan nama (RS-001, RS-002, ...).
const daftarNama = [...new Set(data.map((d) => d.nama))].sort();
const idRs = new Map(daftarNama.map((n, i) => [n, `RS-${String(i + 1).padStart(3, "0")}`]));

let koneksi = null;
if (!coba) {
  koneksi = await mysql.createConnection({ uri: dbUrl });
  const [ada] = await koneksi.query("SELECT hash FROM ulasan");
  const sudah = new Set(ada.map((a) => a.hash));
  data = data.filter((d) => !sudah.has(d.hash));
  console.log(`${sudah.size} ulasan sudah ada di database dan dilewati.`);
}
if (coba) data = data.slice(0, 5);
console.log(`${data.length} ulasan akan diklasifikasi dari ${daftarNama.length} rumah sakit.`);

let tersimpan = 0, gagal = 0;
for (let i = 0; i < data.length; i += UKURAN_CHUNK) {
  const potong = data.slice(i, i + UKURAN_CHUNK);
  let hasil;
  try {
    const res = await fetch(`${apiUrl}/predict/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ulasan: potong.map((p) => p.teks) }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) throw new Error(`FastAPI membalas ${res.status}`);
    hasil = await res.json();
  } catch (e) {
    console.error(`Gagal memanggil FastAPI: ${e.message}. Pastikan FastAPI menyala.`);
    process.exit(1);
  }

  const nilai = [];
  potong.forEach((p, k) => {
    const h = hasil[k];
    if (!h || !h.sentimen || h.keyakinan === null || h.keyakinan === undefined) { gagal++; return; }
    nilai.push([p.hash, idRs.get(p.nama), p.nama.slice(0, 150), p.bintang, p.teks,
      h.sentimen, Math.round(h.keyakinan), bulan, JSON.stringify(kataKunci(p.teks))]);
  });

  if (coba) { console.log("Contoh hasil:", nilai.map((n) => [n[2], n[5], n[6]])); break; }
  if (nilai.length) {
    await koneksi.query(
      "INSERT INTO ulasan (hash,id_tempat,nama_tempat,bintang,teks,sentimen,keyakinan,bulan,kata_kunci) VALUES ? ON DUPLICATE KEY UPDATE id = id",
      [nilai]
    );
    tersimpan += nilai.length;
  }
  console.log(`Diproses ${Math.min(i + UKURAN_CHUNK, data.length)} / ${data.length}`);
}

if (koneksi) {
  const [[{ n }]] = await koneksi.query("SELECT COUNT(*) AS n FROM ulasan");
  console.log(`Selesai. ${tersimpan} ulasan baru disimpan, ${gagal} dilewati model. Total di database: ${n}.`);
  await koneksi.end();
} else {
  console.log("Mode uji selesai, tidak ada yang disimpan.");
}