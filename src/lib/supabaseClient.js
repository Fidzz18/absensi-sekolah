// src/lib/supabaseClient.js
// -----------------------------------------------------------------------
// Koneksi Supabase, dipakai di seluruh app lewat import.
// Pakai env var (.env.local) — pola sama seperti project VERA.
// -----------------------------------------------------------------------
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
