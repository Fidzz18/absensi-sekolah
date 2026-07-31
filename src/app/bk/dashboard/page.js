"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { getActiveTermId, siswaDiBawahThreshold } from "@/lib/rekap";
import TopNav from "@/components/TopNav";

export default function BkDashboardPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [alerts, setAlerts] = useState(null);

  useEffect(() => {
    (async () => {
      const auth = await requireAuth(router, ["guru_bk"]);
      if (!auth) return;
      setNama(auth.profile.full_name);

      const termId = await getActiveTermId();
      const data = await siswaDiBawahThreshold(termId, 75);
      setAlerts(data.sort((a, b) => a.persen - b.persen));
    })();
  }, [router]);

  return (
    <div className="container">
      <TopNav rightLabel={nama} />

      <div className="card">
        <h2>⚠️ Siswa Kehadiran Rendah (&lt; 75%)</h2>

        {alerts === null && <p className="sub">Memuat data...</p>}
        {alerts && alerts.length === 0 && <p className="sub">Tidak ada siswa di bawah threshold saat ini. 🎉</p>}
        {alerts &&
          alerts.map((a, i) => (
            <div className="list-row" key={i}>
              <div>
                <div>{a.name}</div>
                <div className="sub">
                  {a.kelas} — {a.subject}
                </div>
              </div>
              <span className="badge" style={{ background: "rgba(248,113,113,0.15)", color: "var(--red)" }}>
                {a.persen}%
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
