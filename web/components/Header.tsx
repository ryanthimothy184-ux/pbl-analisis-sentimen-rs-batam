"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import {
  IcChart,
  IcDownload,
  IcList,
  IcLogout,
  IcUpload,
  IcUser,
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
      <nav className="nav-menus" aria-label="Navigasi utama">
        {MENU.map((m) => {
          const aktif = screen === m.key;
          return (
            <button
              key={m.key}
              type="button"
              className={`nav-item ${aktif ? "active" : ""}`}
              aria-current={aktif ? "page" : undefined}
              onClick={() => onPilih(m.key)}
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
