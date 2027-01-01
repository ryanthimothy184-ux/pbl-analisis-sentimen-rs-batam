"use client";

import { useState, type CSSProperties } from "react";
import KATA from "@/lib/kata_benda_kerja.json";

export type Ulasan = {
  id: string | number;
  rumahSakit: string;
  teks: string;
  sentimen: "POSITIF" | "NETRAL" | "NEGATIF";
  keyakinan?: number; // 0 - 1
};

const LABEL = ["POSITIF", "NETRAL", "NEGATIF"] as const;
type Label = (typeof LABEL)[number];

// Palet warna sentimen modern (Emerald, Slate Gray, Rose Red)
const WARNA: Record<Label, string> = {
  POSITIF: "#10B981",
  NETRAL: "#94A3B8",
  NEGATIF: "#EF4444",
};
const NAMA: Record<Label, string> = {
  POSITIF: "Positif",
  NETRAL: "Netral",
  NEGATIF: "Negatif",
};

// Tambahkan kata kunci sesuai isi data Anda
const ASPEK = [
  {
    nama: "Waktu tunggu",
    pola: /antr[ei]|antrian|menunggu|nunggu|lama|lambat|lelet|cepat/i,
    saran: "Evaluasi alur pendaftaran dan jam padat, lalu terapkan antrean online.",
  },
  {
    nama: "Sikap petugas",
    pola: /ramah|judes|jutek|cuek|sopan|perawat|suster|petugas|satpam/i,
    saran: "Adakan pelatihan pelayanan dan pantau keluhan per unit.",
  },
  {
    nama: "Dokter dan perawatan",
    pola: /dokter|diagnosa|diagnosis|periksa|rawat|tindakan/i,
    saran: "Tinjau jadwal dokter dan kejelasan penjelasan kepada pasien.",
  },
  {
    nama: "Obat dan farmasi",
    pola: /\bobat|apotek|farmasi|resep/i,
    saran: "Periksa ketersediaan stok dan waktu penyiapan obat.",
  },
  {
    nama: "Biaya dan administrasi",
    pola: /mahal|murah|biaya|bayar|administrasi|bpjs/i,
    saran: "Perjelas rincian biaya dan prosedur BPJS sejak pendaftaran.",
  },
  {
    nama: "Fasilitas dan kebersihan",
    pola: /bersih|kotor|bau|toilet|kamar|parkir|fasilitas|panas|nyaman/i,
    saran: "Jadwalkan pemeriksaan kebersihan dan perbaikan fasilitas.",
  },
];

const persen = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

function analisis(data: Ulasan[]) {
  const jumlah: Record<Label, number> = { POSITIF: 0, NETRAL: 0, NEGATIF: 0 };
  data.forEach((u) => jumlah[u.sentimen]++);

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

function Donut({
  jumlah,
  total,
  ukuran,
  tengah,
}: {
  jumlah: Record<Label, number>;
  total: number;
  ukuran: number;
  tengah: string;
}) {
  return (
    <svg viewBox="0 0 100 100" width={ukuran} height={ukuran} style={{ flexShrink: 0 }}>
      {hitungIrisan(jumlah, total).map(({ label: l, porsi, mulai, akhir }) => {
        if (porsi === 1) return <circle key={l} cx="50" cy="50" r="50" fill={WARNA[l]} />;
        return (
          <path
            key={l}
            d={`M50 50 L${titikLingkaran(mulai)} A50 50 0 ${porsi > 0.5 ? 1 : 0} 1 ${titikLingkaran(akhir)} Z`}
            fill={WARNA[l]}
          />
        );
      })}
      <circle cx="50" cy="50" r="32" fill="#FFFFFF" />
      <text x="50" y="57" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0F172A">
        {tengah}
      </text>
    </svg>
  );
}

const STATUS: Record<string, { fg: string; bg: string; bar: string }> = {
  Baik: { fg: "#065F46", bg: "#D1FAE5", bar: "#10B981" },
  "Perlu perhatian": { fg: "#92400E", bg: "#FEF3C7", bar: "#F59E0B" },
  "Perlu perbaikan segera": { fg: "#991B1B", bg: "#FEE2E2", bar: "#EF4444" },
};

const kartu: CSSProperties = {
  background: "#FFFFFF",
  border: "1px solid #E2E8F0",
  borderRadius: 16,
  padding: 24,
  boxShadow: "0 4px 6px -1px rgba(15, 23, 42, 0.04), 0 2px 4px -2px rgba(15, 23, 42, 0.03)",
};

const grid: CSSProperties = {
  display: "grid",
  gap: 16,
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
};

const KATA_ABAIKAN = new Set([
  "rumah", "sakit", "pasien", "orang", "kali", "lagi", "jadi", "bisa", "banget", "aja", "nya", "yang", "dari", "untuk", "dengan",
]);

const BENDA_KERJA = new Set<string>([...KATA.benda, ...KATA.kerja]);

function kataDominan(data: Ulasan[], n = 10): Array<[string, number]> {
  const hitung = new Map<string, number>();
  for (const u of data) {
    if (u.sentimen !== "NEGATIF") continue;
    const unik = new Set(
      u.teks
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((k) => k.length >= 3 && BENDA_KERJA.has(k) && !KATA_ABAIKAN.has(k))
    );
    unik.forEach((k) => hitung.set(k, (hitung.get(k) ?? 0) + 1));
  }
  return Array.from(hitung).sort((a, b) => b[1] - a[1]).slice(0, n);
}

function PetaAspek({
  ulasan,
  daftarRS,
  onPilih,
}: {
  ulasan: Ulasan[];
  daftarRS: string[];
  onPilih: (nama: string) => void;
}) {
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
      <p style={{ color: "#64748B", fontSize: 14 }}>
        Angka adalah persen ulasan negatif pada aspek itu. Semakin merah, semakin banyak keluhan.
        Tanda – berarti kurang dari 3 ulasan. Klik nama rumah sakit untuk detail.
      </p>
      <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 4, fontSize: 13, marginTop: 12 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", color: "#334155", paddingBottom: 6 }}>Rumah sakit</th>
            {ASPEK.map((a) => (
              <th key={a.nama} style={{ textAlign: "center", minWidth: 90, color: "#334155", paddingBottom: 6 }}>
                {a.nama}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {baris.map((b) => (
            <tr key={b.nama}>
              <td>
                <button
                  onClick={() => onPilih(b.nama)}
                  style={{
                    border: 0,
                    background: "none",
                    textAlign: "left",
                    color: "#0F766E",
                    fontWeight: 600,
                    textDecoration: "underline",
                    cursor: "pointer",
                    padding: "4px 0",
                  }}
                >
                  {b.nama}
                </button>
              </td>
              {b.sel.map((c, i) =>
                c.n < 3 ? (
                  <td
                    key={i}
                    style={{ textAlign: "center", color: "#94A3B8", background: "#F1F5F9", borderRadius: 8 }}
                  >
                    –
                  </td>
                ) : (
                  <td
                    key={i}
                    style={{
                      textAlign: "center",
                      borderRadius: 8,
                      padding: "6px 4px",
                      background: `rgba(239, 68, 68, ${Math.min(0.88, 0.1 + (c.pct / 100) * 1.05)})`,
                      color: c.pct >= 45 ? "#FFFFFF" : "#0F172A",
                    }}
                  >
                    <b>{c.pct}%</b> <small>({c.n})</small>
                  </td>
                )
              )}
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
  const [fAspek, setFAspek] = useState("Semua");

  if (!daftarRS.length) return <p>Belum ada ulasan. Unggah CSV untuk melihat analisis.</p>;

  const rs = daftarRS.includes(pilihan) ? pilihan : daftarRS[0];
  const dataRS = ulasan.filter((u) => u.rumahSakit === rs);
  const aspekDipilih = ASPEK.find((a) => a.nama === fAspek);
  const dataAspek = dataRS.filter((u) => !aspekDipilih || aspekDipilih.pola.test(u.teks));
  const data = dataAspek;
  const h = analisis(data);
  const perluCek = (u: Ulasan) => u.keyakinan != null && u.keyakinan < 0.6;
  const tampil = data.filter((u) => filter === "SEMUA" || (filter === "CEK" ? perluCek(u) : u.sentimen === filter));
  const buka = (f: Label | "SEMUA" | "CEK") => {
    setFilter(f);
    setLayar("ulasan");
  };
  const kataNegatif = kataDominan(data);

  const bandingkan = daftarRS
    .map((nama) => ({ nama, ...analisis(ulasan.filter((u) => u.rumahSakit === nama)) }))
    .sort((a, b) => b.skor - a.skor);

  const adaYakin = ulasan.filter((u) => u.keyakinan != null);
  const rataYakin = adaYakin.length
    ? Math.round((adaYakin.reduce((j, u) => j + (u.keyakinan ?? 0), 0) / adaYakin.length) * 100)
    : 0;
  const semua = analisis(ulasan);
  const terbaik = bandingkan[0];
  const chips = [
    { label: "Positif", nilai: `${persen(semua.jumlah.POSITIF, semua.total)}%`, warna: WARNA.POSITIF },
    { label: "Netral", nilai: `${persen(semua.jumlah.NETRAL, semua.total)}%`, warna: WARNA.NETRAL },
    { label: "Negatif", nilai: `${persen(semua.jumlah.NEGATIF, semua.total)}%`, warna: WARNA.NEGATIF },
    { label: "Keyakinan model", nilai: `${rataYakin}%`, warna: "#0F766E" },
  ];

  const tombol: CSSProperties = {
    padding: "10px 18px",
    borderRadius: 10,
    border: "1px solid #0F766E",
    background: "#0F766E",
    color: "#FFFFFF",
    fontWeight: 600,
    cursor: "pointer",
    justifySelf: "start",
    transition: "background .15s",
  };

  return (
    <div className="drs" style={{ display: "grid", gap: 20, color: "#0F172A", fontSize: 15, lineHeight: 1.6 }}>
      <style>{`
        .drs h1 { font-size: 26px; margin: 0; color: #0F172A; font-weight: 800; }
        .drs h2 { font-size: 18px; margin: 0 0 12px; color: #0F172A; font-weight: 700; }
        .drs h3 { font-size: 15px; margin: 12px 0 4px; color: #1E293B; }
        .drs p { margin: 6px 0; }
        .drs ol { margin: 0; padding-left: 20px; }
        .drs button { font: inherit; }
        .drs-card { transition: transform .18s ease, box-shadow .18s ease; }
        .drs-card:hover { transform: translateY(-4px); box-shadow: 0 12px 24px -6px rgba(15, 23, 42, 0.1); }
        .drs-card:focus-visible { outline: 3px solid #0F766E; }
      `}</style>

      {layar === "awal" && (
        <>
          <section
            style={{
              background: "linear-gradient(135deg, #0F766E 0%, #0D9488 100%)",
              borderRadius: 20,
              padding: 32,
              display: "flex",
              flexWrap: "wrap",
              gap: 28,
              alignItems: "center",
              justifyContent: "space-between",
              color: "#FFFFFF",
              boxShadow: "0 10px 25px -5px rgba(15, 118, 110, 0.25)",
            }}
          >
            <div style={{ flex: "1 1 320px", display: "grid", gap: 16 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", color: "#CCFBF1" }}>
                  Ringkasan sentimen
                </div>
                <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.2, marginTop: 4 }}>
                  {ulasan.length} ulasan dari {daftarRS.length} rumah sakit
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                {chips.map((c) => (
                  <div
                    key={c.label}
                    style={{
                      background: "#FFFFFF",
                      borderRadius: 14,
                      padding: "10px 18px",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.06)",
                    }}
                  >
                    <div style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>{c.label}</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: c.warna }}>{c.nilai}</div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 14, color: "#E6FFFA" }}>
                Skor bersih tertinggi: <b style={{ color: "#FFFFFF" }}>{terbaik.nama}</b> ({terbaik.skor})
              </div>
            </div>
            <div style={{ background: "#FFFFFF", borderRadius: 20, padding: 16, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}>
              <Donut jumlah={semua.jumlah} total={semua.total} ukuran={170} tengah={String(semua.total)} />
            </div>
          </section>

          <h2 style={{ marginTop: 8 }}>Pilih rumah sakit</h2>
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))" }}>
            {bandingkan.map((b, i) => {
              const st = STATUS[b.status];
              return (
                <button
                  key={b.nama}
                  className="drs-card"
                  onClick={() => {
                    setPilihan(b.nama);
                    setFAspek("Semua");
                    setLayar("detail");
                  }}
                  style={{
                    ...kartu,
                    padding: 0,
                    overflow: "hidden",
                    textAlign: "left",
                    cursor: "pointer",
                    borderTop: `5px solid ${st.bar}`,
                  }}
                >
                  <div style={{ padding: 20, display: "grid", gap: 14 }}>
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      <span
                        style={{
                          background: "#CCFBF1",
                          color: "#0F766E",
                          borderRadius: "50%",
                          width: 30,
                          height: 30,
                          display: "grid",
                          placeItems: "center",
                          fontWeight: 800,
                          fontSize: 14,
                          flexShrink: 0,
                        }}
                      >
                        {i + 1}
                      </span>
                      <b style={{ fontSize: 16, flex: 1, color: "#0F172A" }}>{b.nama}</b>
                      <span
                        style={{
                          background: st.bg,
                          color: st.fg,
                          borderRadius: 99,
                          padding: "3px 10px",
                          fontSize: 12,
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {b.status}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
                      <Donut jumlah={b.jumlah} total={b.total} ukuran={104} tengah={String(b.total)} />
                      <div style={{ display: "grid", gap: 6, fontSize: 14, color: "#334155" }}>
                        {LABEL.map((l) => (
                          <div key={l}>
                            <span
                              style={{
                                display: "inline-block",
                                width: 10,
                                height: 10,
                                borderRadius: 3,
                                background: WARNA[l],
                                marginRight: 8,
                              }}
                            />
                            {NAMA[l]} <b style={{ color: "#0F172A" }}>{b.jumlah[l]}</b> ({persen(b.jumlah[l], b.total)}%)
                          </div>
                        ))}
                      </div>
                    </div>
                    <div
                      style={{
                        background: b.masalah[0] ? "#FEE2E2" : "#ECFDF5",
                        color: b.masalah[0] ? "#991B1B" : "#065F46",
                        borderRadius: 10,
                        padding: "8px 12px",
                        fontSize: 13,
                        fontWeight: 500,
                      }}
                    >
                      {b.masalah[0] ? (
                        <>
                          Keluhan utama: <b>{b.masalah[0].nama}</b>
                        </>
                      ) : (
                        "Belum ada keluhan yang dominan"
                      )}
                    </div>
                    <div
                      style={{
                        background: "#0F766E",
                        color: "#FFFFFF",
                        borderRadius: 10,
                        padding: "10px 0",
                        textAlign: "center",
                        fontWeight: 600,
                        fontSize: 14,
                      }}
                    >
                      Lihat detail →
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <PetaAspek
            ulasan={ulasan}
            daftarRS={daftarRS}
            onPilih={(nama) => {
              setPilihan(nama);
              setFAspek("Semua");
              setLayar("detail");
            }}
          />
        </>
      )}

      {layar === "detail" && (
        <>
          <button style={tombol} onClick={() => setLayar("awal")}>
            ← Kembali
          </button>
          <h1>{rs}</h1>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ fontWeight: 600, color: "#334155" }}>
              Aspek{" "}
              <select
                value={fAspek}
                onChange={(e) => setFAspek(e.target.value)}
                style={{
                  padding: "8px 12px",
                  borderRadius: 10,
                  border: "1px solid #CBD5E1",
                  background: "#FFFFFF",
                  color: "#0F172A",
                  marginLeft: 6,
                }}
              >
                {["Semua", ...ASPEK.map((a) => a.nama)].map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          </div>
          {data.length === 0 && (
            <p style={{ color: "#92400E" }}>Tidak ada ulasan untuk filter ini. Ubah aspek yang dipilih.</p>
          )}
          <div style={grid}>
            <section style={kartu}>
              <h2>Distribusi sentimen</h2>
              <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
                <svg viewBox="0 0 100 100" width="180" height="180" style={{ flexShrink: 0 }}>
                  {hitungIrisan(h.jumlah, h.total).map(({ label: l, porsi, mulai, akhir }) => {
                    const sifat = { fill: WARNA[l], onClick: () => buka(l), style: { cursor: "pointer" } };
                    const judul = <title>{`${NAMA[l]}: ${h.jumlah[l]} ulasan`}</title>;
                    if (porsi === 1)
                      return (
                        <circle key={l} cx="50" cy="50" r="50" {...sifat}>
                          {judul}
                        </circle>
                      );
                    return (
                      <path
                        key={l}
                        d={`M50 50 L${titikLingkaran(mulai)} A50 50 0 ${porsi > 0.5 ? 1 : 0} 1 ${titikLingkaran(akhir)} Z`}
                        {...sifat}
                      >
                        {judul}
                      </path>
                    );
                  })}
                </svg>
                <div>
                  {LABEL.map((l) => (
                    <button
                      key={l}
                      onClick={() => buka(l)}
                      style={{ display: "block", border: 0, background: "none", padding: 8, cursor: "pointer", color: "#334155" }}
                    >
                      <span
                        style={{
                          display: "inline-block",
                          width: 14,
                          height: 14,
                          borderRadius: 4,
                          background: WARNA[l],
                          marginRight: 8,
                        }}
                      />
                      {NAMA[l]}: <b style={{ color: "#0F172A" }}>{h.jumlah[l]}</b> ({persen(h.jumlah[l], h.total)}%)
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section style={kartu}>
              <h2>Kesimpulan: {h.status}</h2>
              <p style={{ color: "#334155" }}>
                Dari {h.total} ulasan {rs}, {h.pos}% positif dan {h.neg}% negatif.{" "}
                {h.masalah[0]
                  ? `Keluhan utama ada pada ${h.masalah[0].nama.toLowerCase()} (${h.masalah[0].neg} ulasan negatif). `
                  : "Belum ada aspek yang dominan dikeluhkan. "}
                {h.kekuatan[0] && `Kekuatan utama ada pada ${h.kekuatan[0].nama.toLowerCase()}.`}
              </p>
              {h.total < 30 && (
                <p style={{ color: "#92400E" }}>Data masih di bawah 30 ulasan, jadi kesimpulan ini belum kuat.</p>
              )}
              {h.masalah.length > 0 && (
                <>
                  <h3>Saran perbaikan (urut prioritas)</h3>
                  <ol style={{ color: "#334155" }}>
                    {h.masalah.slice(0, 3).map((a) => (
                      <li key={a.nama}>
                        <b style={{ color: "#0F172A" }}>{a.nama}.</b> {a.saran}
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </section>
          </div>
          <section style={kartu}>
            <h2>Analisis per aspek</h2>
            {h.aspek.length === 0 && <p>Tidak ada kata kunci aspek yang cocok.</p>}
            {h.aspek.length > 0 && (
              <div style={{ flex: "1 1 320px" }} role="img" aria-label="Diagram batang sentimen per aspek">
                {h.aspek.map((a) => {
                  const seg = [
                    [a.pos, WARNA.POSITIF],
                    [a.total - a.pos - a.neg, WARNA.NETRAL],
                    [a.neg, WARNA.NEGATIF],
                  ] as const;
                  return (
                    <div key={a.nama} style={{ display: "flex", alignItems: "center", gap: 12, margin: "10px 0" }}>
                      <span style={{ width: 145, fontSize: 13, fontWeight: 500, color: "#334155" }}>{a.nama}</span>
                      <div
                        style={{
                          flex: 1,
                          display: "flex",
                          height: 24,
                          borderRadius: 8,
                          overflow: "hidden",
                          background: "#F1F5F9",
                        }}
                      >
                        {seg.map(
                          ([n, warna], i) =>
                            n > 0 && (
                              <div
                                key={i}
                                title={`${n} ulasan`}
                                style={{
                                  width: `${(n / a.total) * 100}%`,
                                  background: warna,
                                  color: "#FFFFFF",
                                  fontSize: 11,
                                  fontWeight: 600,
                                  display: "grid",
                                  placeItems: "center",
                                }}
                              >
                                {n / a.total >= 0.12 ? n : ""}
                              </div>
                            )
                        )}
                      </div>
                    </div>
                  );
                })}
                <div style={{ display: "flex", gap: 16, fontSize: 13, marginTop: 12, flexWrap: "wrap", color: "#334155" }}>
                  {LABEL.map((l) => (
                    <span key={l}>
                      <span
                        style={{
                          display: "inline-block",
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          background: WARNA[l],
                          marginRight: 6,
                        }}
                      />
                      {NAMA[l]}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
          {h.jumlah.NEGATIF > 0 && (
            <section style={kartu}>
              <h2>Kata dominan di ulasan negatif</h2>
              <p style={{ fontSize: 13, color: "#64748B" }}>Hanya kata benda dan kata kerja.</p>
              {kataNegatif.length === 0 ? (
                <p>Belum ada kata benda atau kata kerja yang dominan.</p>
              ) : (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                  {kataNegatif.map(([kata, jml]) => (
                    <span
                      key={kata}
                      style={{
                        background: "#FEE2E2",
                        color: "#991B1B",
                        borderRadius: 99,
                        padding: "5px 14px",
                        fontSize: 14,
                      }}
                    >
                      <b>{kata}</b> {jml}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button style={tombol} onClick={() => buka("SEMUA")}>
              Lihat semua ulasan
            </button>
            <button
              style={{ ...tombol, background: "#FFFFFF", color: "#0F766E" }}
              onClick={() => buka("CEK")}
            >
              Perlu dicek ({data.filter(perluCek).length})
            </button>
          </div>
        </>
      )}

      {layar === "ulasan" && (
        <>
          <button style={tombol} onClick={() => setLayar("detail")}>
            ← Kembali
          </button>
          <section style={kartu}>
            <h2>
              Ulasan {filter === "SEMUA" ? "" : filter === "CEK" ? "perlu dicek" : NAMA[filter].toLowerCase()} (
              {tampil.length})
            </h2>
            <div style={{ maxHeight: 380, overflowY: "auto" }}>
              {tampil.map((u) => (
                <div
                  key={u.id}
                  style={{
                    borderLeft: `5px solid ${WARNA[u.sentimen]}`,
                    background: "#F8FAFC",
                    borderRadius: "0 8px 8px 0",
                    padding: "8px 14px",
                    marginBottom: 12,
                  }}
                >
                  <div style={{ color: "#1E293B" }}>{u.teks}</div>
                  <small style={{ color: WARNA[u.sentimen], fontWeight: 700 }}>
                    {NAMA[u.sentimen]}
                    {u.keyakinan != null && `, keyakinan ${Math.round(u.keyakinan * 100)}%`}
                  </small>
                </div>
              ))}
            </div>
          </section>
          <button style={tombol} onClick={() => window.print()}>
            Ekspor PDF
          </button>
        </>
      )}
    </div>
  );
}