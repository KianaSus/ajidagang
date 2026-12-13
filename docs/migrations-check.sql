-- =========================================================================
-- 🛡️ HATITIGA — SUPABASE MIGRATION & RLS VERIFICATION SUITE
-- =========================================================================
-- Petunjuk:
-- Jalankan query ini di Dashboard Supabase > SQL Editor (New Query).
-- Salin hasil output tabel untuk verifikasi kesiapan lingkungan database.
-- =========================================================================

-- =========================================================================
-- QUERY 1: CEK KEBERADAAN TABEL, KOLOM, DAN INDEKS MIGRASI (001 - 008)
-- =========================================================================

-- 1A. Verifikasi Keberadaan Tabel Utama
SELECT 
    table_schema,
    table_name,
    CASE 
        WHEN table_name IN ('projects', 'agent_heartbeat', 'reviews', 'site_revisions', 'domains') THEN '✅ ADA (Expected)'
        ELSE 'Tabel Lain'
    END AS status_ekspektasi
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN ('projects', 'agent_heartbeat', 'reviews', 'site_revisions', 'domains')
ORDER BY table_name;

-- 1B. Verifikasi Kolom-Kolom Kritis Hasil Migrasi pada public.projects
SELECT 
    column_name, 
    data_type, 
    is_nullable, 
    column_default,
    CASE 
        WHEN column_name IN (
            'proof_image_url',          -- Migrasi 003 / 004
            'storage_artifact_path',    -- Migrasi 004
            'error_message',            -- Migrasi 005
            'payment_method',           -- Migrasi 006
            'payment_provider',         -- Migrasi 006
            'payment_amount',           -- Migrasi 006
            'payment_qr_string',        -- Migrasi 006
            'payment_expires_at',       -- Migrasi 006
            'paid_at',                  -- Migrasi 006
            'site_overrides',           -- Migrasi 007
            'template_version',         -- Migrasi 007
            'is_legacy_detached'        -- Migrasi 007
        ) THEN '✅ Kolom Fitur Terdaftar'
        ELSE 'Kolom Standar'
    END AS status_migrasi
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'projects'
ORDER BY ordinal_position;

-- 1C. Verifikasi Indeks Performa pada Tabel Publik
SELECT 
    tablename, 
    indexname, 
    indexdef
FROM pg_indexes 
WHERE schemaname = 'public' 
  AND tablename IN ('projects', 'reviews', 'site_revisions', 'domains')
ORDER BY tablename, indexname;


-- =========================================================================
-- QUERY 2: CEK STATUS ROW-LEVEL SECURITY (RLS) & POLICIES AKTIF
-- =========================================================================

-- 2A. Verifikasi Apakah RLS Enabled pada Tabel-Tabel Publik
SELECT 
    schemaname,
    tablename,
    rowsecurity AS is_rls_enabled
FROM pg_tables
WHERE schemaname = 'public' 
  AND tablename IN ('projects', 'reviews', 'site_revisions', 'domains');

-- 2B. Daftar Lengkap Seluruh Policy RLS yang Aktif di Supabase
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd AS operation,
    qual AS using_expression,
    with_check AS with_check_expression
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
  AND (
      tablename IN ('projects', 'reviews', 'site_revisions', 'domains')
      OR tablename = 'objects'
  )
ORDER BY tablename, cmd, policyname;

