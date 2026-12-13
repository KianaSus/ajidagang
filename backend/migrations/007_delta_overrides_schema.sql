-- =========================================================================
-- 🛡️ HATITIGA — MIGRATION: DELTA OVERRIDES, VERSIONING & SITE REVISIONS
-- =========================================================================
-- File: backend/migrations/007_delta_overrides_schema.sql
-- Keterangan:
-- 1. Menambahkan kolom delta overrides dan status legacy ke tabel projects.
-- 2. Membuat tabel site_revisions untuk audit trail dan 1-click rollback.
-- 3. Mengatur RLS policies yang aman untuk customer dan admin.
-- =========================================================================

-- 1. Tambahkan kolom ke tabel projects
ALTER TABLE public.projects 
ADD COLUMN IF NOT EXISTS site_overrides JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS template_version INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS is_legacy_detached BOOLEAN DEFAULT false;

-- Tandai proyek lama yang sudah memiliki custom_html tapi belum punya site_overrides sebagai legacy/detached
UPDATE public.projects 
SET is_legacy_detached = true 
WHERE custom_html IS NOT NULL 
  AND (site_overrides IS NULL OR site_overrides = '{}'::jsonb);

-- 2. Buat tabel site_revisions
CREATE TABLE IF NOT EXISTS public.site_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    template_id TEXT NOT NULL,
    template_version INTEGER NOT NULL DEFAULT 1,
    site_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
    storage_artifact_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_by TEXT,
    commit_note TEXT DEFAULT 'Perubahan konten via Visual Site Editor'
);

-- Indeks untuk query histori revisi cepat per proyek
CREATE INDEX IF NOT EXISTS idx_site_revisions_project_id 
ON public.site_revisions(project_id, created_at DESC);

-- 3. Konfigurasi Row Level Security (RLS) pada site_revisions
ALTER TABLE public.site_revisions ENABLE ROW LEVEL SECURITY;

-- Bersihkan policy lama jika ada
DROP POLICY IF EXISTS "Admin Full Access Revisions" ON public.site_revisions;
DROP POLICY IF EXISTS "Customer View Own Project Revisions" ON public.site_revisions;

-- Policy 1: Admin Full Access (SELECT, INSERT, UPDATE, DELETE)
CREATE POLICY "Admin Full Access Revisions"
ON public.site_revisions
FOR ALL
TO authenticated
USING (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
)
WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
);

-- Policy 2: Customer dapat membaca histori revisi milik proyek mereka sendiri
CREATE POLICY "Customer View Own Project Revisions"
ON public.site_revisions
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = site_revisions.project_id
          AND (SELECT auth.email()) IS NOT NULL
          AND LOWER(p.owner_email) = LOWER((SELECT auth.email()))
    )
);
