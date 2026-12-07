"use client";

import { useRef, useState } from "react";
import { Tombol } from "@/components/ui";
import { IcUpload } from "@/components/icons";
import { validasiCsv } from "@/lib/csv";
import { formatAngka, type Ulasan } from "@/lib/data";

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
  const rowsRef = useRef<Ulasan[]>([]);

  function mulaiProses(nama: string, isi: string) {
    const hasil = validasiCsv(nama, isi);
    if (!hasil.ok) {
      setError(hasil.error);
      return;
    }
    setError("");
    setNamaFile(nama);
    rowsRef.current = hasil.ulasan;
    setProses({ selesai: 0, jumlah: hasil.jumlah });
    const total = hasil.jumlah;
    let selesai = 0;
    const langkah = Math.max(1, Math.ceil(total / 18));
    const id = setInterval(() => {
      selesai = Math.min(total, selesai + langkah);
      if (selesai >= total) {
        clearInterval(id);
        setProses({ selesai: total, jumlah: total });
        setTimeout(() => {
          const rows = rowsRef.current;
          setProses(null);
          onDihasilkan(rows.length, rows);
        }, 400);
      } else {
        setProses({ selesai, jumlah: total });
      }
    }, 150);
  }

  function ambilFile(f: File) {
    f.text().then(
      (isi) => mulaiProses(f.name, isi),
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
              if (f) ambilFile(f);
            }}
            style={{ borderStyle: drag ? "solid" : "dashed" }}
          >
            <IcUpload size={32} />
            Tarik berkas CSV ke sini atau pilih berkas
            <Tombol
              varian="primary"
              type="button"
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
            {/* Skeleton pratinjau baris (Gambar 6 - Memproses ulasan) */}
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
            Berkas diproses murni di peramban — tidak dikirim ke server.
          </p>
        </div>
      </div>
    </div>
  );
}
