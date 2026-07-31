"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { submitScan } from "@/lib/scanSiswa";
import TopNav from "@/components/TopNav";

export default function SiswaScanPage() {
  const router = useRouter();
  const scannerRef = useRef(null);
  const [result, setResult] = useState(null); // { success, message }
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let html5QrCode;

    (async () => {
      const auth = await requireAuth(router, []);
      if (!auth) return;
      if (auth.profile.user_type !== "student") {
        alert("Halaman ini khusus siswa.");
        router.push("/");
        return;
      }

      const { Html5Qrcode } = await import("html5-qrcode");
      html5QrCode = new Html5Qrcode("reader");
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        async (decodedText) => {
          await html5QrCode.pause(true);
          const res = await submitScan(decodedText);
          setResult(res);
        },
        () => {} // error per-frame, diabaikan
      );

      setReady(true);
    })();

    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [router]);

  async function handleScanLagi() {
    setResult(null);
    if (scannerRef.current) await scannerRef.current.resume();
  }

  return (
    <div className="container">
      <TopNav backHref="/siswa/dashboard" />

      <div className="card">
        <h2>Scan QR Absensi</h2>
        <p className="sub">Arahkan kamera ke QR yang ditampilkan guru di depan kelas.</p>

        <div id="reader" style={{ borderRadius: 12, overflow: "hidden" }} />

        {result && (
          <div className={`status-msg ${result.success ? "success" : "error"}`}>{result.message}</div>
        )}

        {result && (
          <button className="btn secondary" style={{ marginTop: 14 }} onClick={handleScanLagi}>
            Scan Lagi
          </button>
        )}
      </div>
    </div>
  );
}
