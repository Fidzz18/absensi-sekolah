// src/lib/auth.js
// -----------------------------------------------------------------------
// Semua logic terkait login, logout, dan pengecekan role user yang aktif.
// Dipakai dari client components (hooks/page.js) lewat import biasa.
// -----------------------------------------------------------------------
import { supabase } from "./supabaseClient";

export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);

  const profile = await getProfile(data.user.id);
  const roles = await getActiveRoles(data.user.id);

  return { user: data.user, profile, roles };
}

export async function logout(router) {
  await supabase.auth.signOut();
  router.push("/");
}

export async function getProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, user_type")
    .eq("id", userId)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function getActiveRoles(userId) {
  const { data: term } = await supabase.from("academic_terms").select("id").eq("is_active", true).single();
  if (!term) return [];

  const { data, error } = await supabase
    .from("staff_roles")
    .select("role")
    .eq("teacher_id", userId)
    .eq("term_id", term.id);
  if (error) throw new Error(error.message);
  return data.map((r) => r.role);
}

/**
 * Dipanggil dari useEffect tiap halaman terproteksi.
 * Return null (dan redirect) kalau tidak lolos, atau { user, profile, roles }.
 */
export async function requireAuth(router, allowedRoles = []) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    router.push("/");
    return null;
  }

  const profile = await getProfile(session.user.id);

  if (allowedRoles.length === 0) {
    return { user: session.user, profile, roles: [] };
  }

  const roles = await getActiveRoles(session.user.id);
  const hasAccess = roles.some((r) => allowedRoles.includes(r)) || roles.includes("super_admin");

  if (!hasAccess) {
    alert("Kamu tidak punya akses ke halaman ini.");
    router.push("/");
    return null;
  }

  return { user: session.user, profile, roles };
}

export function pathAfterLogin(profile, roles) {
  if (profile.user_type === "student") return "/siswa/dashboard";
  if (roles.includes("super_admin")) return "/admin/dashboard";
  if (roles.includes("waka_kurikulum")) return "/kurikulum/dashboard";
  if (roles.includes("kepsek")) return "/kepsek/dashboard";
  if (roles.includes("guru_bk")) return "/bk/dashboard";
  if (roles.includes("wali_kelas")) return "/wali-kelas/dashboard";
  if (roles.includes("guru_mapel")) return "/guru/dashboard";
  return "/";
}
