"use client";

import { useState, type CSSProperties } from "react";

export type Ulasan = {
  id: string | number;
  rumahSakit: string;
  teks: string;
  sentimen: "POSITIF" | "NETRAL" | "NEGATIF";
  keyakinan?: number; // 0 - 1
  bintang?: number; // 1 - 5
  tanggal?: string; // format YYYY-MM-DD, untuk tren
};

const LABEL = ["POSITIF", "NETRAL", "NEGATIF"] as const;
type Label = (typeof LABEL)[number];
const WARNA: Record<Label, string> = { POSITIF: "#1b5a1b", NETRAL: "#8a8a8a", NEGATIF: "#d60d0d" };
const NAMA: Record<Label, string> = { POSITIF: "Positif", NETRAL: "Netral", NEGATIF: "Negatif" };

// Tambahkan kata kunci sesuai isi data Anda
const ASPEK = [
  { nama: "Waktu tunggu", pola: /antr[ei]|antrian|menunggu|nunggu|lama|lambat|lelet|cepat/i,
    saran: "Evaluasi alur pendaftaran dan jam padat, lalu terapkan antrean online." },
  { nama: "Sikap petugas", pola: /ramah|judes|jutek|cuek|sopan|perawat|suster|petugas|satpam/i,
    saran: "Adakan pelatihan pelayanan dan pantau keluhan per unit." },
  { nama: "Dokter dan perawatan", pola: /dokter|diagnosa|diagnosis|periksa|rawat|tindakan/i,
    saran: "Tinjau jadwal dokter dan kejelasan penjelasan kepada pasien." },
  { nama: "Obat dan farmasi", pola: /\bobat|apotek|farmasi|resep/i,
    saran: "Periksa ketersediaan stok dan waktu penyiapan obat." },
  { nama: "Biaya dan administrasi", pola: /mahal|murah|biaya|bayar|administrasi|bpjs/i,
    saran: "Perjelas rincian biaya dan prosedur BPJS sejak pendaftaran." },
  { nama: "Fasilitas dan kebersihan", pola: /bersih|kotor|bau|toilet|kamar|parkir|fasilitas|panas|nyaman/i,
    saran: "Jadwalkan pemeriksaan kebersihan dan perbaikan fasilitas." },
];

const persen = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

function analisis(data: Ulasan[]) {
  const jumlah: Record<Label, number> = { POSITIF: 0, NETRAL: 0, NEGATIF: 0 };
  data.forEach((u) => jumlah[u.sentimen]++);

  // Satu ulasan bisa menyebut beberapa aspek
  const aspek = ASPEK.map((a) => {
    const kena = data.filter((u) => a.pola.test(u.teks));
    return {
      ...a,
      total: kena.length,
      pos: kena.filter((u) => u.sentimen === "POSITIF").length,
      neg: kena.filter((u) => u.sentimen === "NEGATIF").length,
    };
  }).filter((a) => a.total > 0);

  const masalah = aspek.filter((a) => a.neg > a.pos).sort((a, b) => b.neg - a.neg);
  const kekuatan = aspek.filter((a) => a.pos > a.neg).sort((a, b) => b.pos - a.pos);

  const pos = persen(jumlah.POSITIF, data.length);
  const neg = persen(jumlah.NEGATIF, data.length);
  // Skor bersih = % positif - % negatif
  const skor = pos - neg;
  const status = skor >= 20 ? "Baik" : skor > -20 ? "Perlu perhatian" : "Perlu perbaikan segera";

  return { jumlah, aspek, masalah, kekuatan, pos, neg, skor, status, total: data.length };
}

function hitungIrisan(jumlah: Record<Label, number>, total: number) {
  let posisi = 0;
  return LABEL.filter((l) => jumlah[l] > 0).map((l) => {
    const porsi = jumlah[l] / total;
    const mulai = posisi;
    posisi += porsi;
    return { label: l, porsi, mulai, akhir: posisi };
  });
}

function titikLingkaran(x: number) {
  return `${50 + 50 * Math.sin(2 * Math.PI * x)} ${50 - 50 * Math.cos(2 * Math.PI * x)}`;
}

function Donut({ jumlah, total, ukuran, tengah }: { jumlah: Record<Label, number>; total: number; ukuran: number; tengah: string }) {
  return (
    <svg viewBox="0 0 100 100" width={ukuran} height={ukuran} style={{ flexShrink: 0 }}>
      {hitungIrisan(jumlah, total).map(({ label: l, porsi, mulai, akhir }) => {
        if (porsi === 1) return <circle key={l} cx="50" cy="50" r="50" fill={WARNA[l]} />;
        return <path key={l} d={`M50 50 L${titikLingkaran(mulai)} A50 50 0 ${porsi > 0.5 ? 1 : 0} 1 ${titikLingkaran(akhir)} Z`} fill={WARNA[l]} />;
      })}
      <circle cx="50" cy="50" r="30" fill="#fff" />
      <text x="50" y="57" textAnchor="middle" fontSize="22" fontWeight="800" fill="#1f2933">{tengah}</text>
    </svg>
  );
}

const STATUS: Record<string, { fg: string; bg: string; bar: string }> = {
  "Baik": { fg: "#1b5a1b", bg: "#d9f5d0", bar: "#1b5a1b" },
  "Perlu perhatian": { fg: "#8a5300", bg: "#fff0c9", bar: "#e0a100" },
  "Perlu perbaikan segera": { fg: "#a30000", bg: "#fde0e0", bar: "#d60d0d" },
};

const kartu: CSSProperties = { background: "#fff", border: "1px solid #6b7280", borderRadius: 12, padding: 20 };
const grid: CSSProperties = { display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))" };

const KATA_ABAIKAN = new Set([
  "rumah", "sakit", "pasien", "orang", "kali", "lagi", "jadi", "bisa", "banget", "aja", "nya", "yang", "dari", "untuk", "dengan",
]);

// Kata yang paling sering muncul di ulasan NEGATIF (dihitung sekali per ulasan).
function kataDominan(data: Ulasan[], n = 10): Array<[string, number]> {
  const hitung = new Map<string, number>();
  for (const u of data) {
    if (u.sentimen !== "NEGATIF") continue;
    const unik = new Set(u.teks.toLowerCase().split(/[^a-z]+/).filter((k) => k.length >= 4 && !KATA_ABAIKAN.has(k)));
    unik.forEach((k) => hitung.set(k, (hitung.get(k) ?? 0) + 1));
  }
  return Array.from(hitung).sort((a, b) => b[1] - a[1]).slice(0, n);
}

// Peta panas: persentase ulasan NEGATIF pada tiap aspek, per rumah sakit.
function PetaAspek({ ulasan, daftarRS, onPilih }: { ulasan: Ulasan[]; daftarRS: string[]; onPilih: (nama: string) => void }) {
  const baris = daftarRS.map((nama) => {
    const dataRS = ulasan.filter((u) => u.rumahSakit === nama);
    return {
      nama,
      sel: ASPEK.map((a) => {
        const kena = dataRS.filter((u) => a.pola.test(u.teks));
        const neg = kena.filter((u) => u.sentimen === "NEGATIF").length;
        return { n: kena.length, pct: persen(neg, kena.length) };
      }),
    };
  });
  return (
    <section style={{ ...kartu, overflowX: "auto" }}>
      <h2>Peta keluhan per aspek</h2>
      <p>Angka adalah persen ulasan negatif pada aspek itu. Semakin merah, semakin banyak keluhan. Tanda – berarti kurang dari 3 ulasan. Klik nama rumah sakit untuk detail.</p>
      <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 3, fontSize: 13 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left" }}>Rumah sakit</th>
            {ASPEK.map((a) => <th key={a.nama} style={{ textAlign: "center", minWidth: 90 }}>{a.nama}</th>)}
          </tr>
        </thead>
        <tbody>
          {baris.map((b) => (
            <tr key={b.nama}>
              <td>
                <button onClick={() => onPilih(b.nama)} style={{ border: 0, background: "none", textAlign: "left", textDecoration: "underline", cursor: "pointer", padding: "4px 0" }}>
                  {b.nama}
                </button>
              </td>
              {b.sel.map((c, i) => (
                c.n < 3 ? (
                  <td key={i} style={{ textAlign: "center", color: "#8a8a8a", background: "#f1f3f5", borderRadius: 6 }}>–</td>
                ) : (
                  <td key={i} style={{ textAlign: "center", borderRadius: 6, padding: "6px 4px",
                    background: `rgba(214,13,13,${Math.min(0.85, 0.12 + (c.pct / 100) * 1.1)})`,
                    color: c.pct >= 50 ? "#fff" : "#1f2933" }}>
                    <b>{c.pct}%</b> <small>({c.n})</small>
                  </td>
                )
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function DashboardRS({ ulasan }: { ulasan: Ulasan[] }) {
  const daftarRS = Array.from(new Set(ulasan.map((u) => u.rumahSakit))).sort();
  const [pilihan, setPilihan] = useState("");
  const [filter, setFilter] = useState<Label | "SEMUA" | "CEK">("SEMUA");
  const [layar, setLayar] = useState<"awal" | "detail" | "ulasan">("awal");
  const [fBulan, setFBulan] = useState("Semua");
  const [fAspek, setFAspek] = useState("Semua");

  if (!daftarRS.length) return <p>Belum ada ulasan. Unggah CSV untuk melihat analisis.</p>;

  const rs = daftarRS.includes(pilihan) ? pilihan : daftarRS[0];
  const dataRS = ulasan.filter((u) => u.rumahSakit === rs);
  const opsiBulan = Array.from(new Set(dataRS.flatMap((u) => (u.tanggal ? [u.tanggal.slice(0, 7)] : [])))).sort();
  const aspekDipilih = ASPEK.find((a) => a.nama === fAspek);
  const dataAspek = dataRS.filter((u) => !aspekDipilih || aspekDipilih.pola.test(u.teks));
  const data = dataAspek.filter((u) => fBulan === "Semua" || u.tanggal?.startsWith(fBulan));
  const h = analisis(data);
  const perluCek = (u: Ulasan) => u.keyakinan != null && u.keyakinan < 0.6;
  const tampil = data.filter((u) => filter === "SEMUA" || (filter === "CEK" ? perluCek(u) : u.sentimen === filter));
  const buka = (f: Label | "SEMUA" | "CEK") => { setFilter(f); setLayar("ulasan"); };
  const bulan = opsiBulan;

  const bandingkan = daftarRS
    .map((nama) => ({ nama, ...analisis(ulasan.filter((u) => u.rumahSakit === nama)) }))
    .sort((a, b) => b.skor - a.skor);

  const adaYakin = ulasan.filter((u) => u.keyakinan != null);
  const rataYakin = adaYakin.length ? Math.round((adaYakin.reduce((j, u) => j + (u.keyakinan ?? 0), 0) / adaYakin.length) * 100) : 0;
  const semua = analisis(ulasan);
  const terbaik = bandingkan[0];
  const chips = [
    { label: "Positif", nilai: `${persen(semua.jumlah.POSITIF, semua.total)}%`, warna: WARNA.POSITIF },
    { label: "Netral", nilai: `${persen(semua.jumlah.NETRAL, semua.total)}%`, warna: WARNA.NETRAL },
    { label: "Negatif", nilai: `${persen(semua.jumlah.NEGATIF, semua.total)}%`, warna: WARNA.NEGATIF },
    { label: "Keyakinan model", nilai: `${rataYakin}%`, warna: "#0b7a74" },
  ];

  const tombol: CSSProperties = { padding: "10px 16px", borderRadius: 8, border: "1px solid #6b7280", background: "#baee55", cursor: "pointer", justifySelf: "start" };

  return (
    <div className="drs" style={{ display: "grid", gap: 16, color: "#1f2933", fontSize: 15, lineHeight: 1.6 }}>
      <style>{`.drs h1{font-size:24px;margin:0}.drs h2{font-size:18px;margin:0 0 12px}.drs h3{font-size:15px;margin:12px 0 4px}.drs p{margin:6px 0}.drs ol{margin:0;padding-left:20px}.drs button{font:inherit}.drs-card{transition:transform .15s,box-shadow .15s}.drs-card:hover{transform:translateY(-3px);box-shadow:0 8px 20px rgba(0,0,0,.12)}.drs-card:focus-visible{outline:3px solid #0b7a74}`}</style>
      {layar === "awal" && (<>
      <section style={{ background: "linear-gradient(135deg,#0c9d94,#22d6cc)", borderRadius: 20, padding: 28, display: "flex", flexWrap: "wrap", gap: 28, alignItems: "center", justifyContent: "space-between", color: "#04302d" }}>
        <div style={{ flex: "1 1 320px", display: "grid", gap: 16 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase" }}>Ringkasan sentimen</div>
            <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.2 }}>{ulasan.length} ulasan dari {daftarRS.length} rumah sakit</div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {chips.map((c) => (
              <div key={c.label} style={{ background: "rgba(255,255,255,.88)", borderRadius: 12, padding: "8px 16px" }}>
                <div style={{ fontSize: 12 }}>{c.label}</div>
                <div style={{ fontSize: 24, fontWeight: 800, color: c.warna }}>{c.nilai}</div>
              </div>
            ))}
          </div>
          <div>Skor bersih tertinggi: <b>{terbaik.nama}</b> ({terbaik.skor})</div>
        </div>
        <div style={{ background: "#fff", borderRadius: 20, padding: 16 }}>
          <Donut jumlah={semua.jumlah} total={semua.total} ukuran={170} tengah={String(semua.total)} />
        </div>
      </section>

      <h2 style={{ marginTop: 8 }}>Pilih rumah sakit</h2>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))" }}>
        {bandingkan.map((b, i) => {
          const st = STATUS[b.status];
          return (
            <button key={b.nama} className="drs-card" onClick={() => { setPilihan(b.nama); setFBulan("Semua"); setFAspek("Semua"); setLayar("detail"); }}
              style={{ ...kartu, padding: 0, overflow: "hidden", textAlign: "left", cursor: "pointer", borderTop: `6px solid ${st.bar}` }}>
              <div style={{ padding: 20, display: "grid", gap: 14 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span style={{ background: "#22d6cc", borderRadius: "50%", width: 30, height: 30, display: "grid", placeItems: "center", fontWeight: 800, flexShrink: 0 }}>{i + 1}</span>
                  <b style={{ fontSize: 17, flex: 1 }}>{b.nama}</b>
                  <span style={{ background: st.bg, color: st.fg, borderRadius: 99, padding: "2px 10px", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>{b.status}</span>
                </div>
                <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
                  <Donut jumlah={b.jumlah} total={b.total} ukuran={104} tengah={String(b.total)} />
                  <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
                    {LABEL.map((l) => (
                      <div key={l}><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: WARNA[l], marginRight: 8 }} />{NAMA[l]} <b>{b.jumlah[l]}</b> ({persen(b.jumlah[l], b.total)}%)</div>
                    ))}
                  </div>
                </div>
                <div style={{ background: b.masalah[0] ? "#fde8e8" : "#eef6ee", borderRadius: 10, padding: "8px 12px", fontSize: 14 }}>
                  {b.masalah[0] ? <>Keluhan utama: <b>{b.masalah[0].nama}</b></> : "Belum ada keluhan yang dominan"}
                </div>
                <div style={{ background: "#baee55", borderRadius: 10, padding: "10px 0", textAlign: "center", fontWeight: 700 }}>Lihat detail →</div>
              </div>
            </button>
          );
        })}
      </div>
      <PetaAspek ulasan={ulasan} daftarRS={daftarRS}
        onPilih={(nama) => { setPilihan(nama); setFBulan("Semua"); setFAspek("Semua"); setLayar("detail"); }} />
      </>)}

      {layar === "detail" && (<>
      <button style={tombol} onClick={() => setLayar("awal")}>← Kembali</button>
      <h1>{rs}</h1>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        {opsiBulan.length > 0 && (
          <label>Bulan{" "}
            <select value={fBulan} onChange={(e) => setFBulan(e.target.value)} style={{ padding: 8, borderRadius: 8 }}>
              {["Semua", ...opsiBulan].map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
        )}
        <label>Aspek{" "}
          <select value={fAspek} onChange={(e) => setFAspek(e.target.value)} style={{ padding: 8, borderRadius: 8 }}>
            {["Semua", ...ASPEK.map((a) => a.nama)].map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
      </div>
      {data.length === 0 && <p style={{ color: "#8a5300" }}>Tidak ada ulasan untuk filter ini. Ubah bulan atau aspek.</p>}
      <div style={grid}>
        <section style={kartu}>
          <h2>Distribusi sentimen</h2>
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
            <svg viewBox="0 0 100 100" width="180" height="180" style={{ flexShrink: 0 }}>
              {hitungIrisan(h.jumlah, h.total).map(({ label: l, porsi, mulai, akhir }) => {
                const sifat = { fill: WARNA[l], onClick: () => buka(l), style: { cursor: "pointer" } };
                const judul = <title>{`${NAMA[l]}: ${h.jumlah[l]} ulasan`}</title>;
                if (porsi === 1) return <circle key={l} cx="50" cy="50" r="50" {...sifat}>{judul}</circle>;
                return (
                  <path key={l} d={`M50 50 L${titikLingkaran(mulai)} A50 50 0 ${porsi > 0.5 ? 1 : 0} 1 ${titikLingkaran(akhir)} Z`} {...sifat}>
                    {judul}
                  </path>
                );
              })}
            </svg>
            <div>
              {LABEL.map((l) => (
                <button key={l} onClick={() => buka(l)}
                  style={{ display: "block", border: 0, background: "none", padding: 8, cursor: "pointer" }}>
                  <span style={{ display: "inline-block", width: 14, height: 14, background: WARNA[l], marginRight: 8 }} />
                  {NAMA[l]}: <b>{h.jumlah[l]}</b> ({persen(h.jumlah[l], h.total)}%)
                </button>
              ))}
            </div>
          </div>
        </section>

        <section style={kartu}>
          <h2>Kesimpulan: {h.status}</h2>
          <p>
            Dari {h.total} ulasan {rs}, {h.pos}% positif dan {h.neg}% negatif.{" "}
            {h.masalah[0] ? `Keluhan utama ada pada ${h.masalah[0].nama.toLowerCase()} (${h.masalah[0].neg} ulasan negatif). ` : "Belum ada aspek yang dominan dikeluhkan. "}
            {h.kekuatan[0] && `Kekuatan utama ada pada ${h.kekuatan[0].nama.toLowerCase()}.`}
          </p>
          {h.total < 30 && <p style={{ color: "#8a5300" }}>Data masih di bawah 30 ulasan, jadi kesimpulan ini belum kuat.</p>}
          {h.masalah.length > 0 && (
            <>
              <h3>Saran perbaikan (urut prioritas)</h3>
              <ol>{h.masalah.slice(0, 3).map((a) => <li key={a.nama}><b>{a.nama}.</b> {a.saran}</li>)}</ol>
            </>
          )}
        </section>
      </div>
      <section style={kartu}>
        <h2>Analisis per aspek</h2>
        {h.aspek.length === 0 && <p>Tidak ada kata kunci aspek yang cocok.</p>}
        {h.aspek.map((a) => (
          <p key={a.nama}>
            <b>{a.nama}</b>: {a.total} ulasan,{" "}
            <span style={{ color: WARNA.POSITIF }}>{a.pos} positif</span>,{" "}
            {a.total - a.pos - a.neg} netral,{" "}
            <span style={{ color: WARNA.NEGATIF }}>{a.neg} negatif</span>
          </p>
        ))}
      </section>
      {h.jumlah.NEGATIF > 0 && (
        <section style={kartu}>
          <h2>Kata dominan di ulasan negatif</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {kataDominan(data).map(([kata, jml]) => (
              <span key={kata} style={{ background: "#fde8e8", borderRadius: 99, padding: "4px 12px", fontSize: 14 }}>
                <b>{kata}</b> {jml}
              </span>
            ))}
          </div>
        </section>
      )}
      {data.some((u) => u.bintang != null) && (
        <section style={kartu}>
          <h2>Bintang tinggi, teks negatif</h2>
          <p>
            <b>{data.filter((u) => u.sentimen === "NEGATIF" && (u.bintang ?? 0) >= 4).length}</b> ulasan berbintang 4–5 tetapi
            teksnya dinilai model negatif. Bintang saja bisa menyesatkan, jadi analisis teks tetap perlu.
          </p>
          {data.filter((u) => u.sentimen === "NEGATIF" && (u.bintang ?? 0) >= 4).slice(0, 5).map((u) => (
            <div key={u.id} style={{ borderLeft: `6px solid ${WARNA.NEGATIF}`, padding: "4px 12px", marginBottom: 8 }}>
              {u.teks} <small>(bintang {u.bintang})</small>
            </div>
          ))}
        </section>
      )}
      {bulan.length > 1 && (
        <section style={kartu}>
          <h2>Tren per bulan</h2>
          {bulan.map((b) => {
            const t = analisis(dataAspek.filter((u) => u.tanggal?.startsWith(b)));
            return <p key={b}><b>{b}</b>: {t.total} ulasan, {t.pos}% positif, {t.neg}% negatif</p>;
          })}
        </section>
      )}
      <button style={tombol} onClick={() => buka("SEMUA")}>Lihat semua ulasan</button>
      <button style={tombol} onClick={() => buka("CEK")}>Perlu dicek ({data.filter(perluCek).length})</button>
      </>)}

      {layar === "ulasan" && (<>
      <button style={tombol} onClick={() => setLayar("detail")}>← Kembali</button>
      <section style={kartu}>
        <h2>Ulasan {filter === "SEMUA" ? "" : filter === "CEK" ? "perlu dicek" : NAMA[filter].toLowerCase()} ({tampil.length})</h2>
        <div style={{ maxHeight: 360, overflowY: "auto" }}>
          {tampil.map((u) => (
            <div key={u.id} style={{ borderLeft: `6px solid ${WARNA[u.sentimen]}`, padding: "4px 12px", marginBottom: 12 }}>
              <div>{u.teks}</div>
              <small style={{ color: WARNA[u.sentimen], fontWeight: 700 }}>
                {NAMA[u.sentimen]}
                {u.keyakinan != null && `, keyakinan ${Math.round(u.keyakinan * 100)}%`}
              </small>
            </div>
          ))}
        </div>
      </section>
      <button style={tombol} onClick={() => window.print()}>Ekspor PDF</button>
      </>)}
    </div>
  );
}