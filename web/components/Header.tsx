"use client";

import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import Image from "next/image";
import {
  IcChart,
  IcDownload,
  IcList,
  IcLogout,
  IcUpload,
  IcUser,
  IcX,
} from "@/components/icons";

type Screen = "uji" | "unggah" | "hasil" | "dashboard";

const MENU: Array<{ key: Screen | "ekspor" | "keluar"; label: string; icon: ReactNode }> = [
  { key: "uji", label: "Uji Ulasan", icon: <IcUser size={16} /> },
  { key: "unggah", label: "Unggah CSV", icon: <IcUpload size={16} /> },
  { key: "hasil", label: "Hasil", icon: <IcList size={16} /> },
  { key: "dashboard", label: "Dashboard", icon: <IcChart size={16} /> },
  { key: "ekspor", label: "Ekspor", icon: <IcDownload size={16} /> },
  { key: "keluar", label: "Keluar", icon: <IcLogout size={16} /> },
];

const BURGER = (
  <svg
    className="nav-toggle-icon"
    aria-hidden="true"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="3" y1="7" x2="21" y2="7" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="17" x2="21" y2="17" />
  </svg>
);

// Satu komponen Header dipakai ulang oleh semua layar; tidak ada duplikasi per halaman.
export function Header({
  screen,
  pengguna,
  onPilih,
}: {
  screen: Screen;
  pengguna: string;
  onPilih: (key: Screen | "ekspor" | "keluar") => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleMenu = () => setMenuOpen((prev) => !prev);

  const pilih = useCallback(
    (key: Screen | "ekspor" | "keluar") => {
      onPilih(key);
      setMenuOpen(false);
    },
    [onPilih]
  );

  return (
    <header className="nav">
      <Image
        src="/logo-emblem.png"
        alt=""
        width={28}
        height={28}
        className="nav-logo"
      />
      <span className="nav-title">Analisis Sentimen RS Batam</span>
      <span
        className="nav-user"
        title="Nama pengguna"
        aria-label={`Nama pengguna: ${pengguna}`}
      >
        <IcUser size={16} />
        <span>{pengguna}</span>
      </span>
      <button
        className="nav-toggle"
        type="button"
        aria-expanded={menuOpen}
        aria-controls="nav-menu"
        aria-label="Menu"
        onClick={toggleMenu}
      >
        {menuOpen ? <IcX size={20} /> : BURGER}
        <span className="nav-toggle-label">Menu</span>
      </button>
      <nav
        className={`nav-menus${menuOpen ? " open" : ""}`}
        id="nav-menu"
        aria-label="Navigasi utama"
      >
        {MENU.map((m) => {
          const aktif = screen === m.key;
          return (
            <button
              key={m.key}
              type="button"
              className={`nav-item ${aktif ? "active" : ""}`}
              aria-current={aktif ? "page" : undefined}
              onClick={() => pilih(m.key)}
            >
              {m.icon}
              <span className="nav-label">{m.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
