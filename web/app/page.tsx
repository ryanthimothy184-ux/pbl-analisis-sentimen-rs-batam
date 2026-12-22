"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Toast } from "@/components/ui";
import { Header } from "@/components/Header";
import type { Ulasan } from "@/lib/data";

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
const Hasil = dynamic(
  () => import("@/components/screens/Hasil").then((m) => m.Hasil),
  { ssr: false, loading: MemuatLayar }
);
const Dashboard = dynamic(
  () => import("@/components/screens/Dashboard").then((m) => m.Dashboard),
  { ssr: false, loading: MemuatLayar }
);

type Screen = "uji" | "hasil" | "dashboard";

export default function Home() {
  const router = useRouter();
  const { data: sesi, status } = useSession();
  // Halaman pertama setelah login (ganti "dashboard" dengan "uji" bila ingin Uji Ulasan).
  const [screen, setScreen] = useState<Screen>("dashboard");
  // Dataset ulasan tetap yang sudah diklasifikasi model dan tersimpan di database.
  const [semua, setSemua] = useState<Ulasan[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/masuk");
  }, [status, router]);

  const ambilUlasan = useCallback(async () => {
    const res = await fetch("/api/ulasan", { cache: "no-store" });
    const body = (await res.json().catch(() => null)) as { ulasan?: Ulasan[] } | null;
    const daftar = body?.ulasan;
    if (!res.ok || !Array.isArray(daftar)) throw new Error("gagal memuat");
    return daftar;
  }, []);

  const muatUlasan = useCallback(async () => {
    try {
      const daftar = await ambilUlasan();
      setSemua(daftar);
    } catch {
      setToast("Data tersimpan gagal dimuat dari database.");
    }
  }, [ambilUlasan]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let batal = false;
    ambilUlasan()
      .then((daftar) => {
        if (!batal) setSemua(daftar);
      })
      .catch(() => {
        if (!batal) setToast("Data tersimpan gagal dimuat dari database.");
      });
    return () => {
      batal = true;
    };
  }, [status, ambilUlasan]);

  function pilihMenu(key: Screen | "keluar") {
    if (key === "keluar") {
      void signOut({ redirectTo: "/masuk" });
      return;
    }
    setScreen(key);
  }

  if (status !== "authenticated" || !sesi?.user) {
    return <MemuatLayar />;
  }

  const pengguna = sesi.user.name ?? "";

  return (
    <>
      <Header
        screen={screen}
        pengguna={pengguna}
        onPilih={pilihMenu}
      />

      <main>
        {screen === "uji" ? <UjiUlasan /> : null}
        {screen === "hasil" ? <Hasil ulasan={semua} onUnggah={() => void muatUlasan()} /> : null}
        {screen === "dashboard" ? <Dashboard ulasan={semua} onUnggah={() => void muatUlasan()} /> : null}
      </main>

      {toast ? <Toast pesan={toast} onTutup={() => setToast(null)} /> : null}
    </>
  );
}