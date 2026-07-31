"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { getActiveTermId, rekapSiswaPerMapel } from "@/lib/rekap";
import TopNav from "@/components/TopNav";

export default function SiswaDashboardPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [rekap, setRekap] = useState(null);

  useEffect(() => {
    (async () => {
      const auth = await requireAuth(router, []);
      if (!auth) return;

      setNama(auth.profile.full_name);
      const termId = await getActiveTermId();
      const data = await rekapSiswaPerMapel(auth.user.id, termId);
      setRekap(data);
    })();
  }, [router]);

  return (
    <div className="container">
      <TopNav rightLabel={nama} />

      <div className="card" style={{ textAlign: "center" }}>
        <a href="/siswa/scan" className="btn" style={{ textDecoration: "none", display: "block" }}>
          📷 Scan Absen
        </a>
      </div>

      <div className="card">
        <h2>Kehadiran Semester Ini</h2>
        {rekap === null && <p className="sub">Memuat data...</p>}
        {rekap && rekap.length === 0 && <p className="sub">Belum ada sesi absensi tercatat.</p>}
        {rekap &&
          rekap.map((r) => {
            const persen = r.total ? Math.round((r.hadir / r.total) * 100) : 0;
            return (
              <div className="list-row" key={r.subject}>
                <span>{r.subject}</span>
                <span className="badge">
                  {r.hadir}/{r.total} ({persen}%)
                </span>
              </div>
            );
          })}
      </div>
    </div>
  );
}
