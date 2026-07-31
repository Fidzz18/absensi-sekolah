// src/lib/sessionGuru.js
// -----------------------------------------------------------------------
// Logic sisi GURU: mulai sesi absensi, generate QR rotating, pantau
// realtime siapa yang sudah scan. Sama persis logic-nya dengan versi
// vanilla, cuma dipindah supaya bisa di-import ke komponen React.
// -----------------------------------------------------------------------
import { supabase } from "./supabaseClient";

export async function getJadwalHariIni(teacherId) {
  const dayOfWeek = new Date().getDay() === 0 ? 7 : new Date().getDay();

  const { data, error } = await supabase
    .from("schedules")
    .select("id, start_time, end_time, class_id, subject_id, classes(name), subjects(name)")
    .eq("teacher_id", teacherId)
    .eq("day_of_week", dayOfWeek)
    .order("start_time");

  if (error) throw new Error(error.message);
  return data;
}

export async function mulaiSesi({ scheduleId, termId, classId, subjectId, teacherId }) {
  const { data, error } = await supabase
    .from("sessions")
    .insert({
      schedule_id: scheduleId,
      term_id: termId,
      class_id: classId,
      subject_id: subjectId,
      teacher_id: teacherId,
      status: "active",
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function akhiriSesi(sessionId) {
  const { error } = await supabase
    .from("sessions")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("id", sessionId);
  if (error) throw new Error(error.message);
}

export async function fetchCurrentToken(sessionId) {
  const { data, error } = await supabase.rpc("get_current_token", { p_session_id: sessionId });
  if (error) throw new Error(error.message);
  return data;
}

/** Dipanggil dari dalam useEffect komponen React (lihat guru/sesi/page.js) */
export function subscribeAttendance(sessionId, onNewScan) {
  const channel = supabase
    .channel(`attendance-${sessionId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "attendance_logs", filter: `session_id=eq.${sessionId}` },
      (payload) => onNewScan(payload.new)
    )
    .subscribe();

  return () => supabase.removeChannel(channel); // cleanup function buat useEffect
}

export async function getDaftarHadir(sessionId) {
  const { data, error } = await supabase
    .from("attendance_logs")
    .select("id, scanned_at, student_id, profiles(full_name)")
    .eq("session_id", sessionId)
    .order("scanned_at");
  if (error) throw new Error(error.message);
  return data;
}
