"use client";

import Image from "next/image";
import { useState } from "react";
import { Field, Tombol } from "@/components/ui";
import { IcUser } from "@/components/icons";

// Dummy autentikasi: kolom kosong -> error; diisi apa pun -> masuk.
export function Login({ onMasuk }: { onMasuk: (pengguna: string) => void }) {
  const [pengguna, setPengguna] = useState("");
  const [sandi, setSandi] = useState("");
  const [error, setError] = useState("");

  function serahkan(e: React.FormEvent) {
    e.preventDefault();
    if (!pengguna.trim() || !sandi) {
      setError("Nama pengguna atau kata sandi salah.");
      return;
    }
    onMasuk(pengguna.trim());
  }

  return (
    <main className="login-shell">
      <div className="login-head">
        <h1 className="login-title">Analisis sentimen ulasan rumah sakit</h1>
        <p className="login-sub">Akses khusus admin / analis &middot; Kota Batam</p>
      </div>
      <div className="login-row">
        <div className="login-brand">
          <Image
            src="/logo-analisis-sentimen-rs.png"
            alt="Logo Analisis Sentimen RS"
            width={800}
            height={533}
            priority
            className="login-logo"
          />
        </div>
        <form className="login-card" onSubmit={serahkan} aria-label="Formulir Masuk">
          <h2 className="login-card-title">Masuk ke ruang analisis</h2>
          <p style={{ margin: 0 }}>
            Gunakan nama pengguna dan kata sandi admin Anda.
          </p>
          <Field label="Nama pengguna" htmlFor="np" pesanError={error}>
            <input
              id="np"
              className={`field-input ${error ? "is-error" : ""}`}
              value={pengguna}
              onChange={(e) => {
                setPengguna(e.target.value);
                setError("");
              }}
              placeholder="Masukkan nama pengguna"
              autoComplete="username"
            />
          </Field>
          <Field label="Kata sandi" htmlFor="ks">
            <input
              id="ks"
              type="password"
              className={`field-input ${error ? "is-error" : ""}`}
              value={sandi}
              onChange={(e) => {
                setSandi(e.target.value);
                setError("");
              }}
              placeholder="Masukkan kata sandi"
              autoComplete="current-password"
            />
          </Field>
          <Tombol type="submit" varian="primary">
            <IcUser size={16} />
            Masuk
          </Tombol>
        </form>
      </div>
      <footer className="login-foot">
        <span>Analisis Sentimen Ulasan Google Maps Rumah Sakit di Kota Batam</span>
      </footer>
    </main>
  );
}
