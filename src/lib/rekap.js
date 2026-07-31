// js/rekap.js
// -----------------------------------------------------------------------
// Semua query rekap kehadiran, dipakai lintas halaman (siswa, guru,
// wali kelas, BK, kepsek). Dipisah di sini biar gak duplikat query.
// -----------------------------------------------------------------------

import { supabase } from "./supabaseClient";

/** Ambil id term yang sedang aktif */
export async function getActiveTermId() {
  const { data, error } = await supabase.from("academic_terms").select("id").eq("is_active", true).single();
  if (error) throw new Error(error.message);
  return data.id;
}

/** SISWA: rekap kehadiran diri sendiri, dikelompokkan per mapel */
export async function rekapSiswaPerMapel(studentId, termId) {
  // Ambil semua sesi yang relevan buat kelas siswa ini di term ini
  const { data: enrollment } = await supabase
    .from("student_class_enrollments")
    .select("class_id")
    .eq("student_id", studentId)
    .eq("term_id", termId)
    .single();

  if (!enrollment) return [];

  const { data: sessions, error: sessErr } = await supabase
    .from("sessions")
    .select("id, subject_id, subjects(name)")
    .eq("class_id", enrollment.class_id)
    .eq("term_id", termId);
  if (sessErr) throw new Error(sessErr.message);

  const { data: logs, error: logErr } = await supabase
    .from("attendance_logs")
    .select("session_id")
    .eq("student_id", studentId);
  if (logErr) throw new Error(logErr.message);

  const hadirSet = new Set(logs.map((l) => l.session_id));

  // Group by subject
  const bySubject = {};
  for (const s of sessions) {
    const key = s.subject_id;
    if (!bySubject[key]) bySubject[key] = { subject: s.subjects.name, total: 0, hadir: 0 };
    bySubject[key].total += 1;
    if (hadirSet.has(s.id)) bySubject[key].hadir += 1;
  }

  return Object.values(bySubject);
}

/** SISWA: detail history per tanggal untuk 1 mapel (drill-down) */
export async function historySiswaPerMapel(studentId, classId, subjectId, termId) {
  const { data: sessions, error } = await supabase
    .from("sessions")
    .select("id, session_date, started_at")
    .eq("class_id", classId)
    .eq("subject_id", subjectId)
    .eq("term_id", termId)
    .order("session_date");
  if (error) throw new Error(error.message);

  const { data: logs } = await supabase
    .from("attendance_logs")
    .select("session_id, scanned_at")
    .eq("student_id", studentId);

  const logMap = new Map(logs.map((l) => [l.session_id, l.scanned_at]));

  return sessions.map((s) => ({
    date: s.session_date,
    status: logMap.has(s.id) ? "Hadir" : "Alpha",
    scanned_at: logMap.get(s.id) || null,
  }));
}

/** GURU MAPEL / WALI KELAS: rekap semua siswa di 1 kelas untuk 1 mapel */
export async function rekapKelasPerMapel(classId, subjectId, termId) {
  const { data: siswa, error: siswaErr } = await supabase
    .from("student_class_enrollments")
    .select("student_id, profiles(full_name)")
    .eq("class_id", classId)
    .eq("term_id", termId);
  if (siswaErr) throw new Error(siswaErr.message);

  const { data: sessions } = await supabase
    .from("sessions")
    .select("id")
    .eq("class_id", classId)
    .eq("subject_id", subjectId)
    .eq("term_id", termId);

  const sessionIds = sessions.map((s) => s.id);
  const totalSesi = sessionIds.length;

  const { data: logs } = await supabase
    .from("attendance_logs")
    .select("student_id, session_id")
    .in("session_id", sessionIds.length ? sessionIds : ["00000000-0000-0000-0000-000000000000"]);

  const hadirCount = {};
  for (const log of logs || []) {
    hadirCount[log.student_id] = (hadirCount[log.student_id] || 0) + 1;
  }

  return siswa.map((s) => ({
    name: s.profiles.full_name,
    hadir: hadirCount[s.student_id] || 0,
    total: totalSesi,
    persen: totalSesi ? Math.round(((hadirCount[s.student_id] || 0) / totalSesi) * 100) : 0,
  }));
}

/** WALI KELAS: rekap 1 kelas, SEMUA mapel sekaligus (matrix siswa x mapel) */
export async function rekapKelasSemuaMapel(classId, termId) {
  const { data: subjects } = await supabase.from("subjects").select("id, name");
  const results = [];
  for (const subject of subjects) {
    const rows = await rekapKelasPerMapel(classId, subject.id, termId);
    results.push({ subject: subject.name, rows });
  }
  return results;
}

/** GURU BK: siswa dengan kehadiran di bawah threshold, lintas semua mapel & kelas */
export async function siswaDiBawahThreshold(termId, thresholdPersen = 75) {
  const { data: classes } = await supabase.from("classes").select("id, name");
  const alerts = [];

  for (const kelas of classes) {
    const matrix = await rekapKelasSemuaMapel(kelas.id, termId);
    for (const { subject, rows } of matrix) {
      for (const row of rows) {
        if (row.total > 0 && row.persen < thresholdPersen) {
          alerts.push({ kelas: kelas.name, subject, ...row });
        }
      }
    }
  }
  return alerts;
}
