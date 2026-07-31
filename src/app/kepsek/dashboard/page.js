"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { getActiveTermId, rekapKelasSemuaMapel } from "@/lib/rekap";
import { supabase } from "@/lib/supabaseClient";
import TopNav from "@/components/TopNav";

export default function KepsekDashboardPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [totalKelas, setTotalKelas] = useState(null);
  const [perKelas, setPerKelas] = useState(null);

  useEffect(() => {
    (async () => {
      const auth = await requireAuth(router, ["kepsek"]);
      if (!auth) return;
      setNama(auth.profile.full_name);

      const termId = await getActiveTermId();
      const { data: classes } = await supabase.from("classes").select("id, name").order("name");
      setTotalKelas(classes.length);

      const rows = [];
      for (const kelas of classes) {
        const matrix = await rekapKelasSemuaMapel(kelas.id, termId);
        const allRows = matrix.flatMap((m) => m.rows).filter((r) => r.total > 0);
        const avgPersen = allRows.length
          ? Math.round(allRows.reduce((sum, r) => sum + r.persen, 0) / allRows.length)
          : 0;
        rows.push({ name: kelas.name, avgPersen });
      }
      setPerKelas(rows);
    })();
  }, [router]);

  return (
    <div className="container">
      <TopNav rightLabel={nama} />

      <div className="card">
        <h2>Ringkasan Kehadiran Sekolah</h2>
        {totalKelas === null ? (
          <p className="sub">Memuat data...</p>
        ) : (
          <div className="list-row">
            <span>Total Kelas</span>
            <span className="badge">{totalKelas}</span>
          </div>
        )}
      </div>

      <div className="card">
        <h2>Kehadiran per Kelas</h2>
        {perKelas === null && <p className="sub">Memuat data...</p>}
        {perKelas &&
          perKelas.map((k) => (
            <div className="list-row" key={k.name}>
              <span>{k.name}</span>
              <span className="badge">{k.avgPersen}% rata-rata</span>
            </div>
          ))}
      </div>
    </div>
  );
}
