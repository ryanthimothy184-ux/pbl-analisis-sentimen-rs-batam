"use client";

import { useState } from "react";
import { BadgeSentimen, Tombol } from "@/components/ui";
import { klasifikasiTeks } from "@/lib/csv";
import { formatAngka, type Sentimen } from "@/lib/data";

const MAX = 1000;

export function UjiUlasan() {
  const [teks, setTeks] = useState("");
  const [error, setError] = useState("");
  const [hasil, setHasil] = useState<{
    sentimen: Sentimen;
    keyakinan: number;
  } | null>(null);

  function analisis() {
    if (!teks.trim()) {
      setError("Teks ulasan wajib diisi (maksimal 1.000 karakter).");
      return;
    }
    if (teks.length > MAX) {
      setError(`Melebihi batas sebanyak ${formatAngka(teks.length - MAX)} karakter.`);
      return;
    }
    setError("");
    const kl = klasifikasiTeks(teks.trim());
    setHasil({ sentimen: kl.sentimen, keyakinan: kl.keyakinan });
  }

  function bersihkan() {
    setTeks("");
    setHasil(null);
    setError("");
  }

  return (
    <div className="uji-page">
      <h1 className="page-title">Uji Ulasan</h1>
      <div className="form-panel" style={{ maxWidth: "none" }}>
        <div className="field">
          <label className="field-label" htmlFor="uji-teks">
            Teks ulasan
          </label>
          <textarea
            id="uji-teks"
            className={`textarea ${error ? "is-error" : ""}`}
            value={teks}
            onChange={(e) => {
              setTeks(e.target.value);
              setError("");
            }}
            placeholder="Tempel ulasan Google Maps di sini, misal: Antre obat lama sekali, petugas tidak ramah"
            aria-describedby="uji-hitung"
          />
          {/* Penghitung karakter diberi label eksplisit agar tidak terbaca
              sebagai chip angka misterius */}
          <span
            className="counter"
            id="uji-hitung"
            style={{ fontSize: 12, color: "var(--text-weak)" }}
          >
            Karakter:{formatAngka(teks.length)} / {formatAngka(MAX)}
          </span>
        </div>
        <div className="action-row">
          <Tombol varian="primary" onClick={analisis}>
            Analisis
          </Tombol>
          <Tombol varian="secondary" onClick={bersihkan}>
            Bersihkan
          </Tombol>
        </div>
        {error ? (
          <div className="field-error-row" role="alert">
            {error}
          </div>
        ) : null}
        {hasil ? (
          // Kartu hasil: padding rapat, badge sentimen jadi elemen paling menonjol
          <div
            className="state-center"
            style={{ width: "100%", padding: 16, gap: 8, border: "1px solid var(--border)" }}
          >
            <BadgeSentimen sentimen={hasil.sentimen} />
            <span className="jbm" style={{ fontWeight: 700, fontSize: 16 }}>
              Keyakinan {formatAngka(hasil.keyakinan)}%
            </span>
            {hasil.keyakinan < 60 ? (
              <span style={{ color: "var(--text-weak)", fontSize: 12 }}>
                Belum yakin, coba ulasan lain.
              </span>
            ) : null}
            <span style={{ color: "var(--text-weak)", fontSize: 12 }}>
              Hasil klasifikasi kata kunci — contoh hasil simulasi, bukan model nyata.
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
