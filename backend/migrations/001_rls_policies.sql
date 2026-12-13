-- =========================================================================
-- 001_rls_policies.sql — Row Level Security untuk tabel projects
-- =========================================================================
-- JALANKAN SQL INI DI SUPABASE SQL EDITOR (Dashboard > SQL Editor > New Query)
-- Pastikan Anda login dengan akun yang memiliki akses database admin.
-- =========================================================================

-- 1. Aktifkan RLS pada tabel projects (jika belum)
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- 2. Hapus policy lama jika ada (aman untuk dijalankan ulang)
DROP POLICY IF EXISTS "Users can view own projects" ON projects;
DROP POLICY IF EXISTS "Users can update own projects" ON projects;
DROP POLICY IF EXISTS "Users can insert own projects" ON projects;
DROP POLICY IF EXISTS "Admins can do everything" ON projects;
DROP POLICY IF EXISTS "Anon can insert projects (checkout)" ON projects;
DROP POLICY IF EXISTS "Public can read directory listings" ON projects;

-- 3. Policy: Admin bisa CRUD semua data
CREATE POLICY "Admins can do everything"
  ON projects
  FOR ALL
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- 4. Policy: User biasa hanya bisa melihat project miliknya
CREATE POLICY "Users can view own projects"
  ON projects
  FOR SELECT
  USING (
    owner_email = auth.email()
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- 5. Policy: User biasa hanya bisa update project miliknya
CREATE POLICY "Users can update own projects"
  ON projects
  FOR UPDATE
  USING (
    owner_email = auth.email()
  )
  WITH CHECK (
    owner_email = auth.email()
  );

-- 6. Policy: Anon/authenticated user bisa insert (untuk checkout tanpa login)
CREATE POLICY "Anon can insert projects (checkout)"
  ON projects
  FOR INSERT
  WITH CHECK (true);  -- Checkout endpoint perlu bisa insert tanpa auth

-- 7. Policy: Public bisa baca data direktori (yang sudah punya lat/lng)
-- Ini untuk fitur peta bisnis publik
CREATE POLICY "Public can read directory listings"
  ON projects
  FOR SELECT
  USING (
    lat IS NOT NULL AND lng IS NOT NULL
  );


-- =========================================================================
-- CATATAN KEAMANAN:
-- - Service role key (SUPABASE_SERVICE_ROLE_KEY) BYPASS semua RLS.
--   Backend API menggunakan service role, jadi tidak terpengaruh.
-- - RLS ini melindungi akses LANGSUNG dari frontend (anon key).
-- - Pastikan anon key hanya dipakai di frontend, bukan di backend.
-- =========================================================================
