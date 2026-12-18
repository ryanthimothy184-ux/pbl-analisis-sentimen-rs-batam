"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Toast } from "@/components/ui";
import { Header } from "@/components/Header";
import { formatAngka, type Ulasan } from "@/lib/data";

function MemuatLayar() {
  return (
    <div className="uji-page" role="status">
      <div className="form-panel">
        <p style={{ margin: 0 }}>Mengisi layar ...</p>
      </div>
    </div>
  );
}

const UjiUlasan = dynamic(
  () => import("@/components/screens/UjiUlasan").then((m) => m.UjiUlasan),
  { ssr: false, loading: MemuatLayar }
);
const UnggahCsv = dynamic(
  () => import("@/components/screens/UnggahCsv").then((m) => m.UnggahCsv),
  { ssr: false, loading: MemuatLayar }
);
const Hasil = dynamic(
  () => import("@/components/screens/Hasil").then((m) => m.Hasil),
  { ssr: false, loading: MemuatLayar }
);
const Dashboard = dynamic(
  () => import("@/components/screens/Dashboard").then((m) => m.Dashboard),
  { ssr: false, loading: MemuatLayar }
);

type Screen = "uji" | "unggah" | "hasil" | "dashboard";

export default function Home() {
  const router = useRouter();
  const { data: sesi, status } = useSession();
  const [screen, setScreen] = useState<Screen>("uji");
  // Hasil klasifikasi model: dimuat dari database dan bertambah setiap CSV diunggah.
  const [semua, setSemua] = useState<Ulasan[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/masuk");
  }, [status, router]);

  const muatUlasan = useCallback(async () => {
    try {
      const res = await fetch("/api/ulasan", { cache: "no-store" });
      const body = (await res.json().catch(() => null)) as { ulasan?: Ulasan[] } | null;
      const daftar = body?.ulasan;
      if (!res.ok || !Array.isArray(daftar)) throw new Error("gagal memuat");
      setSemua(daftar);
    } catch {
      setToast("Data tersimpan gagal dimuat dari database.");
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") void muatUlasan();
  }, [status, muatUlasan]);

  function pilihMenu(key: Screen | "ekspor" | "keluar") {
    if (key === "keluar") {
      void signOut({ redirectTo: "/masuk" });
      return;
    }
    if (key === "ekspor") {
      setScreen("dashboard");
      return;
    }
    setScreen(key);
  }

  if (status !== "authenticated" || !sesi?.user) {
    return <MemuatLayar />;
  }

  const pengguna = sesi.user.name ?? "";

  async function csvSelesai(jumlah: number, rows: Ulasan[]) {
    // Tampilkan hasil segera, lalu simpan ke database dan muat ulang agar konsisten.
    setSemua((t) => [...t, ...rows]);
    setScreen("hasil");
    setToast(`Klasifikasi selesai — ${formatAngka(jumlah)} ulasan berhasil diklasifikasi oleh model`);

    try {
      let baru = 0;
      let duplikat = 0;
      // Simpan per 1.000 ulasan agar tiap permintaan ke server tetap ringan.
      for (let i = 0; i < rows.length; i += 1000) {
        const res = await fetch("/api/ulasan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ulasan: rows.slice(i, i + 1000) }),
        });
        const body = (await res.json().catch(() => null)) as
          | { baru?: number; duplikat?: number; error?: string }
          | null;

        if (!res.ok) {
          setToast(body?.error ?? "Hasil klasifikasi gagal disimpan ke database.");
          return;
        }
        baru += body?.baru ?? 0;
        duplikat += body?.duplikat ?? 0;
      }

      await muatUlasan();
      setToast(
        `${formatAngka(baru)} ulasan baru disimpan ke database` +
          (duplikat > 0 ? `, ${formatAngka(duplikat)} duplikat dilewati` : "")
      );
    } catch {
      setToast("Hasil klasifikasi gagal disimpan ke database.");
    }
  }

  return (
    <>
      <Header
        screen={screen}
        pengguna={pengguna}
        onPilih={pilihMenu}
      />

      <main>
        {screen === "uji" ? <UjiUlasan /> : null}
        {screen === "unggah" ? <UnggahCsv onDihasilkan={csvSelesai} /> : null}
        {screen === "hasil" ? <Hasil ulasan={semua} onUnggah={() => setScreen("unggah")} /> : null}
        {screen === "dashboard" ? <Dashboard ulasan={semua} onUnggah={() => setScreen("unggah")} /> : null}
      </main>

      {toast ? <Toast pesan={toast} onTutup={() => setToast(null)} /> : null}
    </>
  );
}
