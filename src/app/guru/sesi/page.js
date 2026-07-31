"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeCanvas } from "qrcode.react";
import { requireAuth } from "@/lib/auth";
import { getActiveTermId } from "@/lib/rekap";
import {
  getJadwalHariIni,
  mulaiSesi,
  akhiriSesi,
  fetchCurrentToken,
  subscribeAttendance,
  getDaftarHadir,
} from "@/lib/sessionGuru";
import TopNav from "@/components/TopNav";

export default function GuruSesiPage() {
  const router = useRouter();
  const [auth, setAuth] = useState(null);
  const [jadwalList, setJadwalList] = useState(null);
  const [session, setSession] = useState(null); // { id, subjectName, className }
  const [qrPayload, setQrPayload] = useState("");
  const [hadirList, setHadirList] = useState([]);

  const refreshTimerRef = useRef(null);
  const unsubscribeRef = useRef(null);

  useEffect(() => {
    (async () => {
      const a = await requireAuth(router, ["guru_mapel", "waka_kurikulum"]);
      if (!a) return;
      setAuth(a);
      const data = await getJadwalHariIni(a.user.id);
      setJadwalList(data);
    })();

    return () => {
      if (refreshTimerRef.current) clearInterval(refreshTimerRef.current);
      if (unsubscribeRef.current) unsubscribeRef.current();
    };
  }, [router]);

  async function handleMulai(jadwal) {
    const termId = await getActiveTermId();
    const newSession = await mulaiSesi({
      scheduleId: jadwal.id,
      termId,
      classId: jadwal.class_id,
      subjectId: jadwal.subject_id,
      teacherId: auth.user.id,
    });

    setSession({ id: newSession.id, subjectName: jadwal.subjects.name, className: jadwal.classes.name });

    const initialHadir = await getDaftarHadir(newSession.id);
    setHadirList(initialHadir);

    const tick = async () => {
      const token = await fetchCurrentToken(newSession.id);
      setQrPayload(JSON.stringify({ session_id: newSession.id, token }));
    };
    tick();
    refreshTimerRef.current = setInterval(tick, 60 * 1000);

    unsubscribeRef.current = subscribeAttendance(newSession.id, (row) => {
      setHadirList((prev) => [...prev, row]);
    });
  }

  async function handleAkhiri() {
    if (!session) return;
    if (!confirm("Akhiri sesi absensi ini?")) return;

    if (refreshTimerRef.current) clearInterval(refreshTimerRef.current);
    if (unsubscribeRef.current) unsubscribeRef.current();

    await akhiriSesi(session.id);
    router.push("/guru/dashboard");
  }

  return (
    <div className="container">
      <TopNav backHref="/guru/dashboard" />

      {!session && (
        <div className="card">
          <h2>Jadwal Hari Ini</h2>
          {jadwalList === null && <p className="sub">Memuat jadwal...</p>}
          {jadwalList && jadwalList.length === 0 && <p className="sub">Tidak ada jadwal ngajar hari ini.</p>}
          {jadwalList &&
            jadwalList.map((j) => (
              <div className="list-row" key={j.id}>
                <div>
                  <div>
                    {j.subjects.name} — {j.classes.name}
                  </div>
                  <div className="sub">
                    {j.start_time.slice(0, 5)} - {j.end_time.slice(0, 5)}
                  </div>
                </div>
                <button className="btn" style={{ width: "auto", padding: "8px 14px" }} onClick={() => handleMulai(j)}>
                  Mulai
                </button>
              </div>
            ))}
        </div>
      )}

      {session && (
        <div className="card">
          <h2>
            {session.subjectName} — {session.className}
          </h2>

          <div className="qr-wrap">
            {qrPayload ? <QRCodeCanvas value={qrPayload} size={220} /> : <p className="sub">Memuat QR...</p>}
          </div>
          <p className="sub" style={{ textAlign: "center", marginTop: 8 }}>
            QR otomatis berganti tiap 60 detik
          </p>

          <button className="btn danger" style={{ marginTop: 16 }} onClick={handleAkhiri}>
            Akhiri Sesi
          </button>

          <h2 style={{ marginTop: 20 }}>Sudah Absen ({hadirList.length})</h2>
          {hadirList.length === 0 && <p className="sub">Belum ada yang absen.</p>}
          {[...hadirList]
            .sort((a, b) => new Date(b.scanned_at) - new Date(a.scanned_at))
            .map((row) => (
              <div className="list-row" key={row.id}>
                <span>{row.profiles ? row.profiles.full_name : "Siswa"}</span>
                <span className="badge">{new Date(row.scanned_at).toLocaleTimeString("id-ID")}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
