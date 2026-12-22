"use client";

import DashboardRS from "@/components/DashboardRS";
import { StateBelumAdaData } from "@/components/ui";
import type { Ulasan } from "@/lib/data";

export function Dashboard({
  ulasan,
  onUnggah,
}: {
  ulasan: Ulasan[];
  onUnggah: () => void;
}) {
  // Sesuaikan data web dengan format DashboardRS
  const data = ulasan.map((u, i) => ({
    id: i,
    rumahSakit: u.nama_tempat,
    teks: u.ulasan,
    sentimen: u.sentimen,
    keyakinan: u.keyakinan / 100, // data web memakai skala 0-100
    bintang: u.bintang,
    tanggal: `Bln ${String(u.bulan + 1).padStart(2, "0")}`, // 0 = Januari
  }));

  return (
    <div style={{ width: "100%", maxWidth: 1184, margin: "0 auto", padding: "32px 24px" }}>
      <h1 className="page-title">Dashboard</h1>
      {ulasan.length === 0 ? (
        <StateBelumAdaData onAksi={onUnggah} />
      ) : (
        <DashboardRS ulasan={data} />
      )}
    </div>
  );
}