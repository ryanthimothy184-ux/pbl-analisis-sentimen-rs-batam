"use client";

import { useMemo, useState } from "react";
import { Dropdown, Modal, StateKonten, BadgeSentimen, Tombol } from "@/components/ui";
import { IcSearch, IcStar } from "@/components/icons";
import { BULAN, formatt, RUMAH_SAKIT, type Sentimen, type Ulasan } from "@/lib/data";

export const OPSI_SIGNATURE: Array<Sentimen> = ["POSITIF", "NETRAL", "NEGATIF"];

export function Hasil({
  ulasan,
  onAturUlangFilter,
}: {
  ulasan: Ulasan[];
  onAturUlangFilter?: () => void;
}) {
  const [rs, setRs] = useState("Semua");
  const [sent, setSent] = useState("Semua");
  const [cari, setCari] = useState("");
  const [detail, setDetail] = useState<Ulasan | null>(null);

  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return ulasan.filter((u) => {
      if (rs !== "Semua" && u.hospital !== rs) return false;
      if (sent !== "Semua" && u.sentimen !== sent) return false;
      if (q && !u.teks.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [ulasan, rs, sent, cari]);

  const tampil = hasil.slice(0, 50);

  function reset() {
    setRs("Semua");
    setSent("Semua");
    setCari("");
    onAturUlangFilter?.();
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
            options={["Semua", ...RUMAH_SAKIT.map((r) => r.nama)]}
            value={rs}
            onChange={setRs}
          />
        </div>
        <div style={{ flex: "0 1 200px", minWidth: 180 }}>
          <Dropdown
            label="Sentimen"
            options={["Semua", ...OPSI_SIGNATURE]}
            value={sent}
            onChange={setSent}
          />
        </div>
        <div className="search-wrap" style={{ flex: "1 1 220px", minWidth: 220 }}>
          <IcSearch size={16} />
          <input
            className="search"
            placeholder="Cari ulasan …"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            aria-label="Cari ulasan"
          />
        </div>
      </div>

      <p className="caption-count">
        Menampilkan 1–{formatt(tampil.length)} dari {formatt(hasil.length)} ulasan
        {ulasan.length !== hasil.length
          ? ` (total korpus ${formatt(ulasan.length)})`
          : ""}
        {hasil.length > 50 ? " — 50 baris pertama ditampilkan" : ""}
        {" — contoh hasil simulasi"}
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
                  key={`${u.hospitalId}-${i}`}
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
                  <td>
                    <div className="rs-id jbm">{u.hospitalId}</div>
                    <div>{u.hospital}</div>
                  </td>
                  <td>{u.teks}</td>
                  <td>
                    <span className="jbm">{u.bintang}</span>{" "}
                    <IcStar size={14} style={{ color: "var(--text-weak)", verticalAlign: "text-bottom" }} />
                  </td>
                  <td>
                    <BadgeSentimen sentimen={u.sentimen} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={detail !== null} onClose={() => setDetail(null)}>
        {detail ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <h3 className="page-h2">Detail Ulasan</h3>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <BadgeSentimen sentimen={detail.sentimen} />
              <span className="jbm" style={{ fontWeight: 700 }}>
                Keyakinan {formatt(detail.keyakinan)}%
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 16 }}>&ldquo;{detail.teks}&rdquo;</p>
            <p style={{ margin: 0, color: "var(--text-weak)" }}>
              {detail.hospital} • bintang {detail.bintang}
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
