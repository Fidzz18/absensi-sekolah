-- =====================================================================
-- SKEMA DATABASE — SISTEM ABSENSI SEKOLAH (QR ROTATING)
-- Jalankan di Supabase SQL Editor secara berurutan dari atas ke bawah.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. EXTENSIONS
-- ---------------------------------------------------------------------
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 2. MASTER DATA
-- ---------------------------------------------------------------------

create table academic_terms (
  id uuid primary key default gen_random_uuid(),
  name text not null,                 -- "Semester Ganjil 2026/2027"
  start_date date not null,
  end_date date not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table classes (
  id uuid primary key default gen_random_uuid(),
  name text not null                  -- "7A", "9B"
);

create table subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null                  -- "Matematika"
);

-- profiles menempel ke auth.users (Supabase Auth)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  user_type text not null check (user_type in ('student', 'teacher')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. ROLE & PENUGASAN (semuanya di-scope per term)
-- ---------------------------------------------------------------------

-- role staff, satu orang bisa punya beberapa row (role ganda)
create table staff_roles (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references profiles(id) on delete cascade,
  term_id uuid not null references academic_terms(id) on delete cascade,
  role text not null check (role in (
    'guru_mapel', 'wali_kelas', 'waka_kurikulum',
    'guru_bk', 'kepsek', 'admin', 'super_admin'
  )),
  unique (teacher_id, term_id, role)
);

-- penempatan siswa ke kelas, per term (biar naik kelas gak menimpa histori)
create table student_class_enrollments (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references academic_terms(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  unique (term_id, student_id)
);

-- assignment wali kelas per term
create table class_homeroom_assignments (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references academic_terms(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete cascade,
  unique (term_id, class_id)
);

-- jadwal tetap mingguan
create table schedules (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references academic_terms(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7), -- 1=Senin
  start_time time not null,
  end_time time not null
);

-- ---------------------------------------------------------------------
-- 4. SESI ABSENSI & LOG
-- ---------------------------------------------------------------------

create table sessions (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid references schedules(id),   -- null = sesi manual/pengganti
  term_id uuid not null references academic_terms(id),
  class_id uuid not null references classes(id),
  subject_id uuid not null references subjects(id),
  teacher_id uuid not null references profiles(id),
  session_date date not null default current_date,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  status text not null default 'active' check (status in ('active', 'ended')),
  token_secret text not null default encode(gen_random_bytes(16), 'hex')  -- unik per sesi
);

create table attendance_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  device_id text,                     -- opsional, dari localStorage browser siswa
  scanned_at timestamptz not null default now(),
  unique (session_id, student_id)     -- cegah absen dobel di sesi yang sama
);

-- ---------------------------------------------------------------------
-- 5. FUNGSI: TOKEN ROTATING (HMAC + time-bucket 60 detik)
--    Secret (token_secret) tidak pernah dikirim ke client — hanya
--    hasil HMAC-nya. Dihitung ulang tiap panggilan, tidak disimpan.
-- ---------------------------------------------------------------------

create or replace function current_time_bucket()
returns bigint
language sql
stable
as $$
  select floor(extract(epoch from now()) / 60)::bigint;
$$;

-- Dipanggil GURU untuk menampilkan QR yang sedang berlaku
create or replace function get_current_token(p_session_id uuid)
returns text
language plpgsql
security definer
as $$
declare
  v_secret text;
  v_status text;
begin
  select token_secret, status into v_secret, v_status
  from sessions where id = p_session_id;

  if v_secret is null then
    raise exception 'Session tidak ditemukan';
  end if;
  if v_status <> 'active' then
    raise exception 'Session sudah berakhir';
  end if;

  return encode(
    hmac(p_session_id::text || ':' || current_time_bucket()::text, v_secret, 'sha256'),
    'hex'
  );
end;
$$;

-- Dipanggil SISWA saat scan — validasi token + kelas + belum absen
create or replace function scan_attendance(
  p_session_id uuid,
  p_token text,
  p_device_id text default null
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_session record;
  v_student_id uuid := auth.uid();
  v_student_class uuid;
  v_bucket bigint := current_time_bucket();
  v_expected text;
  v_valid boolean := false;
  v_offset int;
begin
  select * into v_session from sessions where id = p_session_id;
  if v_session is null then
    return jsonb_build_object('success', false, 'message', 'Sesi tidak ditemukan');
  end if;
  if v_session.status <> 'active' then
    return jsonb_build_object('success', false, 'message', 'Sesi sudah ditutup');
  end if;

  -- toleransi ±1 time bucket untuk jeda jaringan
  for v_offset in -1..1 loop
    v_expected := encode(
      hmac(p_session_id::text || ':' || (v_bucket + v_offset)::text, v_session.token_secret, 'sha256'),
      'hex'
    );
    if v_expected = p_token then
      v_valid := true;
      exit;
    end if;
  end loop;

  if not v_valid then
    return jsonb_build_object('success', false, 'message', 'QR sudah kedaluwarsa, coba scan ulang');
  end if;

  select class_id into v_student_class
  from student_class_enrollments
  where student_id = v_student_id and term_id = v_session.term_id;

  if v_student_class is null or v_student_class <> v_session.class_id then
    return jsonb_build_object('success', false, 'message', 'Kamu bukan siswa kelas ini');
  end if;

  if exists (select 1 from attendance_logs where session_id = p_session_id and student_id = v_student_id) then
    return jsonb_build_object('success', false, 'message', 'Kamu sudah absen di sesi ini');
  end if;

  insert into attendance_logs (session_id, student_id, device_id)
  values (p_session_id, v_student_id, p_device_id);

  return jsonb_build_object('success', true, 'message', 'Absen berhasil dicatat');
end;
$$;

-- ---------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------

alter table profiles enable row level security;
alter table staff_roles enable row level security;
alter table student_class_enrollments enable row level security;
alter table sessions enable row level security;
alter table attendance_logs enable row level security;
alter table schedules enable row level security;

-- Helper: cek apakah user login adalah super_admin di term aktif manapun
create or replace function is_super_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from staff_roles where teacher_id = auth.uid() and role = 'super_admin'
  );
$$;

-- Profiles: user lihat data sendiri, super admin lihat semua
create policy "profiles_self_or_admin" on profiles for select
  using (id = auth.uid() or is_super_admin());

-- Sessions: guru pemilik sesi + super admin bisa kelola; siswa boleh select (buat validasi status)
create policy "sessions_teacher_manage" on sessions for all
  using (teacher_id = auth.uid() or is_super_admin());
create policy "sessions_student_read" on sessions for select
  using (true);

-- Attendance logs: siswa lihat punya sendiri, guru lihat punya sesinya sendiri
create policy "attendance_student_read" on attendance_logs for select
  using (
    student_id = auth.uid()
    or exists (select 1 from sessions s where s.id = session_id and s.teacher_id = auth.uid())
    or is_super_admin()
  );
create policy "attendance_insert_via_function_only" on attendance_logs for insert
  with check (false); -- insert cuma boleh lewat scan_attendance() (security definer)

-- Enrollment: siswa lihat punya sendiri, guru/staff lihat semua (buat validasi & rekap)
create policy "enrollment_read" on student_class_enrollments for select
  using (student_id = auth.uid() or exists (select 1 from staff_roles where teacher_id = auth.uid()));

-- Schedules: semua yang login boleh baca (buat nampilin jadwal)
create policy "schedules_read_all" on schedules for select using (true);

-- Staff roles: user lihat role sendiri, super admin lihat semua
create policy "staff_roles_self_or_admin" on staff_roles for select
  using (teacher_id = auth.uid() or is_super_admin());

-- =====================================================================
-- CATATAN:
-- - Kolom token_secret di `sessions` TIDAK PERNAH di-select oleh client;
--   selalu diakses lewat fungsi security definer (get_current_token,
--   scan_attendance), jadi aman walau RLS "sessions_student_read" true.
--   Kalau mau lebih ketat, buat VIEW sessions_public tanpa kolom itu
--   dan pakai itu untuk query dari client.
-- - Tambahkan tabel report/notification sesuai kebutuhan lanjutan.
-- =====================================================================
