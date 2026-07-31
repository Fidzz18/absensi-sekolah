"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { getActiveTermId, rekapKelasPerMapel } from "@/lib/rekap";
import { exportRekapKelas } from "@/lib/exportExcel";
import { supabase } from "@/lib/supabaseClient";
import TopNav from "@/components/TopNav";

export default function GuruRekapPage() {
  const router = useRouter();
  const [jadwalList, setJadwalList] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [rows, setRows] = useState(null);
  const [judul, setJudul] = useState("");

  useEffect(() => {
    (async () => {
      const auth = await requireAuth(router, ["guru_mapel", "waka_kurikulum"]);
      if (!auth) return;

      const { data, error } = await supabase
        .from("schedules")
        .select("id, class_id, subject_id, classes(name), subjects(name)")
        .eq("teacher_id", auth.user.id);
      if (error) throw new Error(error.message);

      setJadwalList(data);
      if (data.length) setSelectedId(data[0].id);
    })();
  }, [router]);

  async function handleTampilkan() {
    const jadwal = jadwalList.find((j) => j.id === selectedId);
    if (!jadwal) return;

    const termId = await getActiveTermId();
    const data = await rekapKelasPerMapel(jadwal.class_id, jadwal.subject_id, termId);
    setRows(data);
    setJudul(`${jadwal.subjects.name} — ${jadwal.classes.name}`);
  }

  function handleExport() {
    if (rows) exportRekapKelas(rows, judul.replace(/\s+/g, "_"));
  }

  return (
    <div className="container">
      <TopNav backHref="/guru/dashboard" />

      <div className="card">
        <h2>Rekap Kelas</h2>
        <select className="input" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
          {jadwalList.map((j) => (
            <option key={j.id} value={j.id}>
              {j.subjects.name} — {j.classes.name}
            </option>
          ))}
        </select>
        <button className="btn" onClick={handleTampilkan}>
          Tampilkan Rekap
        </button>
      </div>

      {rows && (
        <div className="card">
          <div className="top-nav">
            <h2 style={{ margin: 0 }}>{judul}</h2>
            <button className="btn secondary" style={{ width: "auto", padding: "8px 14px" }} onClick={handleExport}>
              Export Excel
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Hadir</th>
                <th>%</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>
                    {r.hadir}/{r.total}
                  </td>
                  <td>{r.persen}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
