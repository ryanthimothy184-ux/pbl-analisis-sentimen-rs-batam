"use client";

import { useEffect, useRef, useState } from "react";
import type { Sentimen } from "@/lib/data";
import { formatAngka } from "@/lib/data";
import { IcAlert, IcCaretDown, IcDot, IcSearch, IcUpload, IcX } from "./icons";

// ===== Tombol (Default / Hover CSS / Disabled / Secondary / Accent) =====
export function Tombol({
  varian = "primary",
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  varian?: "primary" | "secondary" | "accent";
}) {
  return (
    <button className={`btn btn-${varian} ${className ?? ""}`} {...rest}>
      {children}
    </button>
  );
}

// ===== Input (Default / Focus CSS / Error) =====
export function Field({
  label,
  pesanError,
  children,
  htmlFor,
}: {
  label: string;
  pesanError?: string;
  children: React.ReactNode;
  htmlFor: string;
}) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {pesanError ? (
        <div className="field-error-row" role="alert">
          <IcAlert size={16} />
          <span>{pesanError}</span>
        </div>
      ) : null}
    </div>
  );
}

// ===== Badge sentimen: surface putih + ikon + teks (tidak bergantung warna saja) =====
const GLYPH: Record<Sentimen, React.ReactNode> = {
  POSITIF: "▲",
  NETRAL: <IcDot width={11} height={11} />,
  NEGATIF: "▼",
};

export function BadgeSentimen({ sentimen }: { sentimen: Sentimen }) {
  return (
    <span className={`badge ${sentimen.toLowerCase()}`}>
      <span className="gl" aria-hidden="true">
        {GLYPH[sentimen]}
      </span>
      {sentimen}
    </span>
  );
}

export function BadgeKataKunci({ kata, jumlah }: { kata: string; jumlah: number }) {
  return (
    <span className="badge-kw">
      {kata}
      <span className="jbm">{formatAngka(jumlah)}</span>
    </span>
  );
}

// ===== Dropdown filter (fade 200 ms) =====
export function Dropdown({
  label,
  options,
  value,
  onChange,
}: {
  /** Nama filter untuk a11y */
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="dd" ref={ref}>
      <button
        type="button"
        className="dd-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>
          {options.includes(value) ? value : "Semua"}
        </span>
        <IcCaretDown />
      </button>
      {open ? (
        <div className="dd-menu" role="listbox" aria-label={label}>
          {options.map((o) => (
            <button
              key={o}
              type="button"
              role="option"
              aria-selected={o === value}
              className={`dd-opt ${o === value ? "selected" : ""}`}
              onClick={() => {
                onChange(o);
                setOpen(false);
              }}
            >
              {o}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ===== Modal Detail Ulasan (fade + scale 200 ms, ESC/klik luar = tutup) =====
export function Modal({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const sebelumnya = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => sebelumnya?.focus?.();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Detail Ulasan"
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

// ===== Toast pojok kanan atas (slide-in, hilang 3 dtk, bisa ditutup) =====
export function Toast({
  pesan,
  onTutup,
}: {
  pesan: string;
  onTutup: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onTutup, 3000);
    return () => clearTimeout(t);
  }, [pesan, onTutup]);
  return (
    <div className="toast" role="status">
      <span>{pesan}</span>
      <button type="button" className="toast-close" onClick={onTutup}>
        <IcX size={16} />
        <span className="visually-hidden">Tutup notifikasi</span>
        <style>{`.visually-hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); }`}</style>
      </button>
    </div>
  );
}

// ===== Kartu KPI (fill secondary) + skeleton =====
export function KartuKPI({
  label,
  nilai,
  sub,
  caption,
}: {
  label: string;
  nilai: React.ReactNode;
  sub?: string;
  caption?: string;
}) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <span className="kpi-nilai">{nilai}</span>
      {sub ? <span className="kpi-sub">{sub}</span> : null}
      {caption ? <span className="kpi-caption">{caption}</span> : null}
    </div>
  );
}

// ===== State kosong: belum ada ulasan yang diklasifikasi =====
export function StateBelumAdaData({ onAksi }: { onAksi?: () => void }) {
  return (
    <div className="state-center" role="status">
      <IcUpload size={32} />
      <h2 className="page-h2">Belum ada ulasan yang diklasifikasi.</h2>
      <p style={{ margin: 0, color: "var(--text-weak)" }}>
        Unggah berkas CSV ulasan untuk melihat hasilnya di sini.
      </p>
      {onAksi ? (
        <Tombol varian="primary" onClick={onAksi}>
          Unggah CSV
        </Tombol>
      ) : null}
    </div>
  );
}

export function KartuSkeleton() {
  return (
    <div className="kpi skeleton" aria-label="Memuat data">
      <div className="sbar" style={{ width: 128, height: 12 }} />
      <div className="sbar" style={{ width: 80, height: 24 }} />
      <div className="sbar" style={{ width: 112, height: 12 }} />
    </div>
  );
}

// ===== State tengah-konten: Error / Empty =====
export function StateKonten({
  mode,
  onAksi,
}: {
  mode: "error" | "empty";
  onAksi?: () => void;
}) {
  return (
    <div className="state-center" role="status">
      {mode === "error" ? (
        <IcAlert size={32} />
      ) : (
        <IcSearch size={32} />
      )}
      <h2 className="page-h2">
        {mode === "error"
          ? "Terjadi kesalahan jaringan."
          : "Belum ada ulasan yang sesuai dengan filter Anda."}
      </h2>
      <p style={{ margin: 0, color: "var(--text-weak)" }}>
        {mode === "error"
          ? "Coba lagi nanti. Data yang sudah diisi tidak hilang."
          : "Ubah filter atau atur ulang pencarian."}
      </p>
      {onAksi ? (
        <Tombol
          varian={mode === "error" ? "primary" : "secondary"}
          onClick={onAksi}
        >
          {mode === "error" ? "Coba lagi" : "Atur ulang filter"}
        </Tombol>
      ) : null}
    </div>
  );
}
