// src/lib/scanSiswa.js
// -----------------------------------------------------------------------
// Logic sisi SISWA: kirim hasil scan QR ke backend buat divalidasi.
// Kamera handling (html5-qrcode) ada di komponen React-nya sendiri
// (butuh akses langsung ke DOM element), ini cuma bagian pemanggilan API.
// -----------------------------------------------------------------------
import { supabase } from "./supabaseClient";

export function getDeviceId() {
  if (typeof window === "undefined") return null;
  let id = localStorage.getItem("device_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("device_id", id);
  }
  return id;
}

export async function submitScan(decodedText) {
  let payload;
  try {
    payload = JSON.parse(decodedText);
  } catch (_) {
    return { success: false, message: "QR tidak dikenali. Coba scan QR dari layar guru." };
  }

  const { session_id, token } = payload;
  if (!session_id || !token) {
    return { success: false, message: "QR tidak valid." };
  }

  const { data, error } = await supabase.rpc("scan_attendance", {
    p_session_id: session_id,
    p_token: token,
    p_device_id: getDeviceId(),
  });

  if (error) {
    return { success: false, message: "Gagal menghubungi server: " + error.message };
  }

  return data;
}
