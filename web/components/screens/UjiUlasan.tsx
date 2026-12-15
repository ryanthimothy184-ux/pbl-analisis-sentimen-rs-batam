"use client";

import { useState } from "react";
import { BadgeSentimen, Tombol } from "@/components/ui";
import { formatAngka, type Sentimen } from "@/lib/data";

const MAX = 1000;

interface HasilPrediksi {
  sentimen: Sentimen;
  keyakinan: number;
  skor: Record<Sentimen, number>;
}

export function UjiUlasan() {
  const [teks, setTeks] = useState("");
  const [error, setError] = useState("");
  const [memproses, setMemproses] = useState(false);
  const [hasil, setHasil] = useState<HasilPrediksi | null>(null);

  async function analisis() {
    if (memproses) return;
    const isi = teks.trim();
    if (!isi) {
      setError("Teks ulasan wajib diisi (maksimal 1.000 karakter).");
      return;
    }
    if (teks.length > MAX) {
      setError(`Melebihi batas sebanyak ${formatAngka(teks.length - MAX)} karakter.`);
      return;
    }

    setError("");
    setMemproses(true);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ulasan: isi }),
      });

      const body = (await res.json().catch(() => null)) as
        | (HasilPrediksi & { error?: string })
        | { error?: string }
        | null;

      if (!res.ok || !body || !("sentimen" in body)) {
        setHasil(null);
        setError(body?.error ?? "Gagal memproses ulasan pada layanan model.");
        return;
      }

      setHasil({
        sentimen: body.sentimen,
        keyakinan: body.keyakinan,
        skor: body.skor,
      });
    } catch {
      setHasil(null);
      setError("Terjadi kesalahan jaringan saat menghubungi server.");
    } finally {
      setMemproses(false);
    }
  }

  function bersihkan() {
    if (memproses) return;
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
            disabled={memproses}
          />
          <span
            className="counter"
            id="uji-hitung"
            style={{ fontSize: 12, color: "var(--text-weak)" }}
          >
            Karakter:{formatAngka(teks.length)} / {formatAngka(MAX)}
          </span>
        </div>
        <div className="action-row">
          <Tombol varian="primary" onClick={analisis} disabled={memproses}>
            {memproses ? "Menganalisis …" : "Analisis"}
          </Tombol>
          <Tombol varian="secondary" onClick={bersihkan} disabled={memproses}>
            Bersihkan
          </Tombol>
        </div>
        {error ? (
          <div className="field-error-row" role="alert">
            {error}
          </div>
        ) : null}
        {hasil ? (
          <div
            className="state-center"
            style={{ width: "100%", padding: 16, gap: 8, border: "1px solid var(--border)" }}
          >
            <BadgeSentimen sentimen={hasil.sentimen} />
            <span className="jbm" style={{ fontWeight: 700, fontSize: 16 }}>
              Keyakinan {formatAngka(hasil.keyakinan)}%
            </span>
            <span className="jbm" style={{ color: "var(--text-weak)", fontSize: 12 }}>
              POSITIF {formatAngka(hasil.skor.POSITIF)}% &middot; NETRAL{" "}
              {formatAngka(hasil.skor.NETRAL)}% &middot; NEGATIF{" "}
              {formatAngka(hasil.skor.NEGATIF)}%
            </span>
            {hasil.keyakinan < 60 ? (
              <span style={{ color: "var(--text-weak)", fontSize: 12 }}>
                Keyakinan relatif rendah, pertimbangkan tinjauan manual.
              </span>
            ) : null}
            <span style={{ color: "var(--text-weak)", fontSize: 12 }}>
              Hasil klasifikasi model TF-IDF + Logistic Regression (FastAPI).
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
