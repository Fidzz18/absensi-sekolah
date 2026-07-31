"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { getActiveTermId, rekapKelasSemuaMapel } from "@/lib/rekap";
import { supabase } from "@/lib/supabaseClient";
import TopNav from "@/components/TopNav";

export default function WaliKelasDashboardPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [className, setClassName] = useState("");
  const [matrix, setMatrix] = useState(null);
  const [noAssignment, setNoAssignment] = useState(false);

  useEffect(() => {
    (async () => {
      const auth = await requireAuth(router, ["wali_kelas"]);
      if (!auth) return;
      setNama(auth.profile.full_name);

      const termId = await getActiveTermId();

      const { data: assignment, error } = await supabase
        .from("class_homeroom_assignments")
        .select("class_id, classes(name)")
        .eq("teacher_id", auth.user.id)
        .eq("term_id", termId)
        .single();

      if (error || !assignment) {
        setNoAssignment(true);
        return;
      }

      setClassName(assignment.classes.name);
      const data = await rekapKelasSemuaMapel(assignment.class_id, termId);
      setMatrix(data);
    })();
  }, [router]);

  return (
    <div className="container">
      <TopNav rightLabel={nama} />

      <div className="card">
        <h2>Rekap Kelas {className} — Semua Mapel</h2>

        {noAssignment && <p className="sub">Kamu belum di-assign sebagai wali kelas term ini.</p>}
        {!noAssignment && matrix === null && <p className="sub">Memuat data...</p>}

        {matrix &&
          matrix.map(({ subject, rows }) => (
            <div key={subject} style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: 14 }}>{subject}</h2>
              {rows.every((r) => r.total === 0) && <p className="sub">Belum ada sesi.</p>}
              {rows
                .filter((r) => r.total > 0)
                .map((r) => (
                  <div className="list-row" key={r.name}>
                    <span>{r.name}</span>
                    <span className="badge">
                      {r.hadir}/{r.total} ({r.persen}%)
                    </span>
                  </div>
                ))}
            </div>
          ))}
      </div>
    </div>
  );
}
