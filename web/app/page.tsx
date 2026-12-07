"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Toast } from "@/components/ui";
import { Header } from "@/components/Header";
import { buatCorpus, formatAngka, type Ulasan } from "@/lib/data";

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

const CORPUS = buatCorpus();

type Screen = "uji" | "unggah" | "hasil" | "dashboard";

export default function Home() {
  const router = useRouter();
  const { data: sesi, status } = useSession();
  const [screen, setScreen] = useState<Screen>("uji");
  const [tambahan, setTambahan] = useState<Ulasan[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const semua = useMemo(() => [...CORPUS, ...tambahan], [tambahan]);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/masuk");
  }, [status, router]);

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

  function csvSelesai(jumlah: number, rows: Ulasan[]) {
    setTambahan((t) => [...t, ...rows]);
    setToast(`Klasifikasi selesai — ${formatAngka(jumlah)} ulasan berhasil dijumlahkan ke korpus`);
    setScreen("hasil");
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
        {screen === "hasil" ? <Hasil ulasan={semua} /> : null}
        {screen === "dashboard" ? <Dashboard ulasan={semua} /> : null}
      </main>

      {toast ? <Toast pesan={toast} onTutup={() => setToast(null)} /> : null}
    </>
  );
}
