"use client";

import { useMemo, useState } from "react";
import { Dropdown, Modal, StateBelumAdaData, StateKonten, BadgeSentimen, Tombol } from "@/components/ui";
import { IcSearch, IcStar } from "@/components/icons";
import { formatAngka, type Sentimen, type Ulasan } from "@/lib/data";

export const OPSI_SIGNATURE: Array<Sentimen> = ["POSITIF", "NETRAL", "NEGATIF"];

export function Hasil({
  ulasan,
}: {
  ulasan: Ulasan[];
}) {
  const [rs, setRs] = useState("Semua");
  const [sent, setSent] = useState("Semua");
  const [cari, setCari] = useState("");
  const [detail, setDetail] = useState<Ulasan | null>(null);
  const [halaman, setHalaman] = useState(0);

  const JUMLAH = 50;

  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return ulasan.filter((u) => {
      if (rs !== "Semua" && u.nama_tempat !== rs) return false;
      if (sent !== "Semua" && u.sentimen !== sent) return false;
      if (q && !u.ulasan.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [ulasan, rs, sent, cari]);

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / JUMLAH));
  const halamanAktif = Math.min(halaman, totalHalaman - 1);
  const tampil = hasil.slice(halamanAktif * JUMLAH, (halamanAktif + 1) * JUMLAH);
  const awal = halamanAktif * JUMLAH + 1;
  const akhir = Math.min(halamanAktif * JUMLAH + JUMLAH, hasil.length);

  if (ulasan.length === 0) {
    return (
      <div className="page">
        <h1 className="page-title">Daftar Hasil</h1>
        <StateBelumAdaData />
      </div>
    );
  }

  function reset() {
    setRs("Semua");
    setSent("Semua");
    setCari("");
  }

  return (
    <div className="page">
      <h1 className="page-title">Daftar Hasil</h1>

      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <details className="filter-expander">
          <summary>Filter</summary>
        </details>
        <div style={{ flex: "1 1 240px", minWidth: 240 }}>
          <Dropdown
            label="Rumah sakit"
            options={["Semua", ...Array.from(new Set(ulasan.map((u) => u.nama_tempat))).sort()]}
            value={rs}
            onChange={(v) => {
              setRs(v);
              setHalaman(0);
            }}
          />
        </div>
        <div style={{ flex: "0 1 200px", minWidth: 180 }}>
          <Dropdown
            label="Sentimen"
            options={["Semua", ...OPSI_SIGNATURE]}
            value={sent}
            onChange={(v) => {
              setSent(v);
              setHalaman(0);
            }}
          />
        </div>
        <div className="search-wrap" style={{ flex: "1 1 220px", minWidth: 220 }}>
          <IcSearch size={16} />
          <input
            className="search"
            placeholder="Cari ulasan …"
            value={cari}
            onChange={(e) => {
              setCari(e.target.value);
              setHalaman(0);
            }}
            aria-label="Cari ulasan"
          />
        </div>
      </div>

      <p className="caption-count">
        Menampilkan {formatAngka(awal)}–{formatAngka(akhir)} dari {formatAngka(hasil.length)} ulasan (halaman {halamanAktif + 1}/{totalHalaman})
        {ulasan.length !== hasil.length
          ? ` (total data ${formatAngka(ulasan.length)})`
          : ""}
      </p>

      {hasil.length === 0 ? (
        <StateKonten mode="empty" onAksi={reset} />
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 220 }}>Rumah sakit</th>
                <th>Ulasan</th>
                <th style={{ width: 72 }}>Bintang</th>
                <th style={{ width: 130 }}>Sentimen</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((u, i) => (
                <tr
                  key={`${u.id_tempat}-${i}`}
                  tabIndex={0}
                  onClick={() => setDetail(u)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setDetail(u);
                    }
                  }}
                  title="Klik atau tekan Enter untuk detail"
                >
                  <td data-label="Rumah sakit">
                    <div className="rs-id jbm">{u.id_tempat}</div>
                    <div>{u.nama_tempat}</div>
                  </td>
                  <td data-label="Ulasan">{u.ulasan}</td>
                  <td data-label="Bintang">
                    <span className="jbm">{u.bintang}</span>{" "}
                    <IcStar size={14} style={{ color: "var(--text-weak)", verticalAlign: "text-bottom" }} />
                  </td>
                  <td data-label="Sentimen">
                    <BadgeSentimen sentimen={u.sentimen} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginTop: 12,
            }}
          >
            <Tombol
              varian="secondary"
              disabled={halamanAktif === 0}
              onClick={() => setHalaman(halamanAktif - 1)}
            >
              Sebelumnya
            </Tombol>
            <span className="jbm" style={{ fontSize: 14, color: "var(--text-weak)" }}>
              halaman {halamanAktif + 1}/{totalHalaman}
            </span>
            <Tombol
              varian="secondary"
              disabled={halamanAktif >= totalHalaman - 1}
              onClick={() => setHalaman(halamanAktif + 1)}
            >
              Berikutnya
            </Tombol>
          </div>
        </div>
      )}

      <Modal open={detail !== null} onClose={() => setDetail(null)}>
        {detail ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <h3 className="page-h2">Detail Ulasan</h3>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <BadgeSentimen sentimen={detail.sentimen} />
              <span className="jbm" style={{ fontWeight: 700 }}>
                Keyakinan {formatAngka(detail.keyakinan)}%
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 16 }}>&ldquo;{detail.ulasan}&rdquo;</p>
            <p style={{ margin: 0, color: "var(--text-weak)" }}>
              {detail.nama_tempat} • bintang {detail.bintang}
            </p>
            <Tombol varian="secondary" onClick={() => setDetail(null)}>
              Tutup
            </Tombol>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
