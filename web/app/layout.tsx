import { JetBrains_Mono, PT_Sans } from "next/font/google";
import { Providers } from "@/lib/providers";
import "./globals.css";

const jbm = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-jbm",
});

const pts = PT_Sans({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-pt",
});

export const metadata = {
  title: "Analisis Sentimen RS Batam",
  description:
    "Analisis sentimen ulasan Google Maps rumah sakit di Kota Batam — antarmuka untuk admin/an analis non-teknis. Hasil klasifikasi berasal dari model TF-IDF + Logistic Regression.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${jbm.variable} ${pts.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
