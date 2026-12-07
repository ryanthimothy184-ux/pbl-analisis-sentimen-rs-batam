"use client";

import { useEffect, useMemo, useState } from "react";
import { BadgeKataKunci, Dropdown, KartuKPI, KartuSkeleton, Tombol } from "@/components/ui";
import { IcDownload } from "@/components/icons";
import {
  BULAN,
  buatRingkasan,
  formatAngka,
  RUMAH_SAKIT,
  type Ulasan,
} from "@/lib/data";

// Skeleton seluruh area utama Dashboard (KPI + tombol + grafik + kata kunci) — Gambar 6
function SkeletonDashboard() {
  return (
    <div className="dash-loading" aria-busy="true">
      <div className="kpi-grid">
        <KartuSkeleton />
        <KartuSkeleton />
        <KartuSkeleton />
        <KartuSkeleton />
      </div>
      <div className="skeleton" style={{ width: 132 }}>
        <div className="sbar" style={{ height: 42, borderRadius: 10 }} />
      </div>
      <div className="charts">
        <div className="chart-card skeleton">
          <div className="sbar" style={{ width: 262, height: 14 }} />
          <div className="sbar" style={{ width: "78%", height: 16 }} />
          <div className="sbar" style={{ width: "58%", height: 16 }} />
          <div className="sbar" style={{ width: "69%", height: 16 }} />
        </div>
        <div className="chart-card skeleton">
          <div className="sbar" style={{ width: 286, height: 14 }} />
          <div className="sbar" style={{ width: "94%", height: 64 }} />
          <div className="sbar" style={{ width: "94%", height: 64 }} />
        </div>
      </div>
      <div className="chart-card skeleton">
        <div className="sbar" style={{ width: 254, height: 14 }} />
        <div style={{ display: "flex", gap: 8 }}>
          <div className="sbar" style={{ width: 108, height: 26, borderRadius: 13 }} />
          <div className="sbar" style={{ width: 92, height: 26, borderRadius: 13 }} />
          <div className="sbar" style={{ width: 78, height: 26, borderRadius: 13 }} />
        </div>
      </div>
    </div>
  );
}

export function Dashboard({ ulasan }: { ulasan: Ulasan[] }) {
  const [rs, setRs] = useState("Semua");
  const [sent, setSent] = useState("Semua");
  const [periode, setPeriode] = useState("Semua periode");
  // Skeleton pembuka: simulasi loading saat layar dibuka (frontend-only, belum ada fetch)
  const [memuat, setMemuat] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setMemuat(false), 600);
    return () => clearTimeout(t);
  }, []);

  const terfilter = useMemo(() => {
    const bulanMax = periode === "6 bulan terakhir" ? 5 : periode === "12 bulan terakhir" ? 11 : 11;
    return ulasan.filter((u) => {
      if (rs !== "Semua" && u.nama_tempat !== rs) return false;
      if (sent !== "Semua" && u.sentimen !== sent) return false;
      if (periode !== "Semua periode" && u.bulan > bulanMax) return false;
      return true;
    });
  }, [ulasan, rs, sent, periode]);

  const r = useMemo(() => buatRingkasan(terfilter), [terfilter]);
  const maksBulan = Math.max(1, ...r.perBulan);
  const maksSent = Math.max(1, r.positif, r.netral, r.negatif);
  const rsTop = RUMAH_SAKIT.find((x) => x.nama === rs) ?? RUMAH_SAKIT[0];

  // Simulasi loading area utama Dashboard (skeleton shimmer, delay 0,6 dtk) saat filter berganti
  function gantiFilter(setter: (v: string) => void) {
    return (v: string) => {
      setter(v);
      setMemuat(true);
      setTimeout(() => setMemuat(false), 600);
    };
  }

  function eksporPdf() {
    window.print(); // jujur: PDF via dialog cetak peramban
  }

  const isi = (
    <>
      <div className="kpi-grid">
        <KartuKPI
          label="Total ulasan"
          nilai={formatAngka(r.total)}
          caption="contoh hasil simulasi"
        />
        <KartuKPI
          label="Skor kepuasan"
          nilai={`${formatAngka(r.skorKepuasan)}%`}
          sub="ulasan POSITIF / total"
          caption="contoh hasil simulasi"
        />
        <KartuKPI
          label="Identitas fasilitas"
          nilai={rsTop.id}
          sub={rsTop.nama}
          caption="fasilitas terpantau"
        />
        <KartuKPI
          label="Total data masuk"
          nilai={formatAngka(ulasan.length)}
          sub="korpus + berkas terunggah"
          caption="contoh hasil simulasi"
        />
      </div>

      {/* Tombol aksi dirapatkan langsung di bawah statistik */}
      <div className="action-row">
        <Tombol varian="accent" onClick={eksporPdf}>
          <IcDownload size={16} />
          Ekspor PDF
        </Tombol>
        <span style={{ color: "var(--text-weak)", fontSize: 12 }}>
          Dialog cetak peramban — pilih &ldquo;Simpan sebagai PDF&rdquo;.
        </span>
      </div>

      <div className="charts">
        <div className="chart-card">
          <span className="chart-title">Distribusi sentimen — contoh hasil simulasi</span>
          {[
            { k: "POSITIF", v: r.positif, cls: "positif" },
            { k: "NETRAL", v: r.netral, cls: "netral" },
            { k: "NEGATIF", v: r.negatif, cls: "negatif" },
          ].map((d) => (
            <div className="dist-row" key={d.k}>
              <span style={{ fontWeight: 700, fontSize: 12 }}>{d.k}</span>
              <div className="dist-track">
                <div
                  className={`dist-fill ${d.cls}`}
                  style={{ width: `${Math.round((d.v / maksSent) * 100)}%` }}
                />
              </div>
              <span className="jbm">{formatAngka(d.v)}</span>
            </div>
          ))}
        </div>

        <div className="chart-card">
          <span className="chart-title">Tren ulasan 12 bulan — contoh hasil simulasi</span>
          <div className="tren">
            {r.perBulan.map((v, i) => (
              <div className="tren-col" key={i}>
                <div
                  className="tren-bar"
                  style={{ height: `${Math.max(4, Math.round((v / maksBulan) * 100))}%` }}
                />
                <span className="tren-label">{BULAN[i]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="chart-card">
        <span className="chart-title">Kata kunci keluhan — contoh hasil simulasi</span>
        <div className="kw-list">
          {r.kataKunciCounts.map((k) => (
            <BadgeKataKunci key={k.kata} kata={k.kata} jumlah={k.jumlah} />
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div className="dash">
      <aside className="dash-side">
        <span className="side-title">Filter</span>
        <Dropdown
          label="Rumah sakit"
          options={["Semua", ...RUMAH_SAKIT.map((x) => x.nama)]}
          value={rs}
          onChange={gantiFilter(setRs)}
        />
        <Dropdown
          label="Sentimen"
          options={["Semua", "POSITIF", "NETRAL", "NEGATIF"]}
          value={sent}
          onChange={gantiFilter(setSent)}
        />
        <Dropdown
          label="Periode"
          options={["Semua periode", "6 bulan terakhir", "12 bulan terakhir"]}
          value={periode}
          onChange={gantiFilter(setPeriode)}
        />
      </aside>

      <div className="dash-main">
        <h1 className="page-title">Dashboard</h1>
        {/* Seluruh area utama di kanan filter ber-skeleton saat memuat — Gambar 6 */}
        {memuat ? <SkeletonDashboard /> : isi}
      </div>
    </div>
  );
}
