"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { getJadwalHariIni } from "@/lib/sessionGuru";
import TopNav from "@/components/TopNav";

export default function GuruDashboardPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [jadwal, setJadwal] = useState(null);

  useEffect(() => {
    (async () => {
      const auth = await requireAuth(router, ["guru_mapel", "waka_kurikulum"]);
      if (!auth) return;

      setNama(auth.profile.full_name);
      const data = await getJadwalHariIni(auth.user.id);
      setJadwal(data);
    })();
  }, [router]);

  return (
    <div className="container">
      <TopNav rightLabel={nama} />

      <div className="card">
        <a href="/guru/sesi" className="btn" style={{ textDecoration: "none", display: "block", marginBottom: 8 }}>
          Mulai Absensi
        </a>
        <a href="/guru/rekap" className="btn secondary" style={{ textDecoration: "none", display: "block" }}>
          Lihat Rekap Kelas
        </a>
      </div>

      <div className="card">
        <h2>Jadwal Hari Ini</h2>
        {jadwal === null && <p className="sub">Memuat jadwal...</p>}
        {jadwal && jadwal.length === 0 && <p className="sub">Tidak ada jadwal hari ini.</p>}
        {jadwal &&
          jadwal.map((j) => (
            <div className="list-row" key={j.id}>
              <span>
                {j.subjects.name} — {j.classes.name}
              </span>
              <span className="badge">{j.start_time.slice(0, 5)}</span>
            </div>
          ))}
      </div>
    </div>
  );
}
