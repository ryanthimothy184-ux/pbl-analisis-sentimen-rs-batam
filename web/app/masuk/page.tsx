"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Login } from "@/components/screens/Login";

export default function MasukPage() {
  const router = useRouter();
  const { status } = useSession();

  useEffect(() => {
    if (status === "authenticated") router.replace("/");
  }, [status, router]);

  if (status === "authenticated") {
    return (
      <div className="uji-page" role="status">
        <div className="form-panel">
          <p style={{ margin: 0 }}>Mengalihkan ...</p>
        </div>
      </div>
    );
  }

  return <Login />;
}
