"use client";

import { useRef, useState } from "react";
import { Tombol } from "@/components/ui";
import { IcUpload } from "@/components/icons";
import { parseCsvUlasan } from "@/lib/csv";
import { formatAngka, type Sentimen, type Ulasan } from "@/lib/data";

const UKURAN_CHUNK = 500;

interface BatchItem {
  sentimen: Sentimen | null;
  keyakinan: number | null;
  error?: string | null;
}

export function UnggahCsv({
  onDihasilkan,
}: {
  onDihasilkan: (jumlah: number, ulasan: Ulasan[]) => void;
}) {
  const [error, setError] = useState("");
  const [proses, setProses] = useState<{ selesai: number; jumlah: number } | null>(null);
  const [drag, setDrag] = useState(false);
  const [namaFile, setNamaFile] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function mulaiProses(nama: string, isi: string) {
    if (proses) return;
    const parsed = parseCsvUlasan(nama, isi);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setError("");
    setNamaFile(nama);
    const total = parsed.jumlah;
    setProses({ selesai: 0, jumlah: total });

    try {
      const hasilUlasan: Ulasan[] = [];

      for (let i = 0; i < total; i += UKURAN_CHUNK) {
        const potongan = parsed.baris.slice(i, i + UKURAN_CHUNK);
        const res = await fetch("/api/predict/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ulasan: potongan.map((b) => b.ulasan) }),
        });

        const body = (await res.json().catch(() => null)) as
          | { hasil?: BatchItem[]; error?: string }
          | null;

        if (!res.ok || !Array.isArray(body?.hasil)) {
          setProses(null);
          setError(body?.error ?? "Gagal memproses berkas CSV di layanan model.");
          return;
        }

        potongan.forEach((baris, idx) => {
          const pred = body.hasil?.[idx];
          if (!pred || !pred.sentimen || pred.keyakinan === null) return;
          hasilUlasan.push({
            ...baris,
            sentimen: pred.sentimen,
            keyakinan: Math.round(pred.keyakinan),
          });
        });

        setProses({
          selesai: Math.min(total, i + potongan.length),
          jumlah: total,
        });
      }

      if (hasilUlasan.length === 0) {
        setProses(null);
        setError("Semua ulasan pada berkas tidak memuat kata yang dapat dianalisis.");
        return;
      }

      setProses(null);
      onDihasilkan(hasilUlasan.length, hasilUlasan);
    } catch {
      setProses(null);
      setError("Terjadi kesalahan jaringan saat mengirim berkas ke server.");
    }
  }

  function ambilFile(f: File) {
    f.text().then(
      (isi) => {
        void mulaiProses(f.name, isi);
      },
      () => setError("Berkas gagal dibaca. Coba pilih ulang berkasnya.")
    );
  }

  return (
    <div className="page">
      <h1 className="page-title">Unggah CSV</h1>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <label>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            style={{ display: "none" }}
            disabled={proses !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) ambilFile(f);
              e.target.value = "";
            }}
          />
          <span
            className="dropzone"
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const f = e.dataTransfer.files?.[0];
              if (f && !proses) ambilFile(f);
            }}
            style={{ borderStyle: drag ? "solid" : "dashed" }}
          >
            <IcUpload size={32} />
            Tarik berkas CSV ke sini atau pilih berkas
            <Tombol
              varian="primary"
              type="button"
              disabled={proses !== null}
              onClick={() => fileRef.current?.click()}
            >
              Pilih berkas
            </Tombol>
            {namaFile ? (
              <span className="counter">Terpilih: {namaFile}</span>
            ) : null}
          </span>
        </label>

        {error ? (
          <div
            className="field-error-row"
            role="alert"
            style={{ fontSize: 14, fontWeight: 400 }}
          >
            {error}
          </div>
        ) : null}

        {proses ? (
          <div className="form-panel" role="status">
            <div className="skeleton" aria-hidden="true" style={{ display: "grid", gap: 8 }}>
              <div className="sbar" style={{ width: "38%", height: 14 }} />
              <div className="sbar" style={{ width: "82%", height: 14 }} />
              <div className="sbar" style={{ width: "64%", height: 14 }} />
            </div>
            <div className="progress-row">
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.round((proses.selesai / proses.jumlah) * 100)}%` }}
                />
              </div>
              <span className="jbm" style={{ whiteSpace: "nowrap" }}>
                {formatAngka(proses.selesai)} / {formatAngka(proses.jumlah)}
              </span>
            </div>
            <p style={{ margin: 0 }} aria-live="polite">
              Memproses {formatAngka(proses.selesai)} / {formatAngka(proses.jumlah)} ulasan …
            </p>
          </div>
        ) : null}

        <div className="form-panel">
          <span className="field-label">Aturan validasi berkas</span>
          <ul className="rule-list">
            <li>Format .csv</li>
            <li>
              Kolom wajib: <span className="jbm">nama_tempat, bintang, ulasan</span>
            </li>
            <li>Bintang bernilai 1–5</li>
            <li>Teks ulasan tidak boleh kosong</li>
            <li>
              Kolom identitas (<span className="jbm">nama_user</span>) ditolak
            </li>
          </ul>
          <p style={{ margin: 0, color: "var(--text-weak)", fontSize: 12 }}>
            Struktur CSV divalidasi di peramban, lalu teks ulasan diklasifikasikan oleh model FastAPI.
          </p>
        </div>
      </div>
    </div>
  );
}
