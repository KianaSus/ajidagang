-- =========================================================================
-- 🛡️ HATITIGA — SUPABASE ROW LEVEL SECURITY (RLS) POLICIES FOR PROJECTS
-- =========================================================================
-- Skema: public.projects
-- Single Source of Truth untuk akses database berbasis role.
-- =========================================================================

-- 1. Pastikan RLS Aktif pada tabel projects
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- 2. Bersihkan policy lama jika ada
DROP POLICY IF EXISTS "Customer View Own Projects" ON public.projects;
DROP POLICY IF EXISTS "Customer Update Own Projects" ON public.projects;
DROP POLICY IF EXISTS "Strict delete access for projects" ON public.projects;
DROP POLICY IF EXISTS "Strict update access for project owners" ON public.projects;
DROP POLICY IF EXISTS "Strict read access for projects" ON public.projects;
DROP POLICY IF EXISTS "Strict insert access for project checkout" ON public.projects;
DROP POLICY IF EXISTS "Admin Full Access Projects" ON public.projects;
DROP POLICY IF EXISTS "Admin Full Access" ON public.projects;
DROP POLICY IF EXISTS "Public and Owner Read Projects" ON public.projects;
DROP POLICY IF EXISTS "Customer Update Own Drafts" ON public.projects;

-- 3. Policy 1: Admin Full Access (SELECT, INSERT, UPDATE, DELETE)
-- Role diverifikasi langsung dari field 'role' di dalam app_metadata JWT token
CREATE POLICY "Admin Full Access"
ON public.projects
FOR ALL
TO authenticated
USING (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
)
WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
);

-- 4. Policy 2: Public and Owner Read Projects
-- Website yang sudah live atau approved dapat dilihat publik (untuk direktori UMKM / public view).
-- Customer terautentikasi dapat melihat seluruh project miliknya sendiri (case-insensitive).
CREATE POLICY "Public and Owner Read Projects"
ON public.projects
FOR SELECT
TO public
USING (
    (status = ANY (ARRAY['live_active'::text, 'approved_for_deploy'::text]))
    OR ((SELECT auth.email()) IS NOT NULL AND LOWER(owner_email) = LOWER((SELECT auth.email())))
);

-- 5. Policy 3: Customer Update Own Drafts
-- Customer hanya boleh mengupdate project miliknya sendiri dan hanya pada tahap draft/review
-- sebelum status disetujui (approved_for_deploy) atau live (live_active).
CREATE POLICY "Customer Update Own Drafts"
ON public.projects
FOR UPDATE
TO authenticated
USING (
    (SELECT auth.email()) IS NOT NULL 
    AND LOWER(owner_email) = LOWER((SELECT auth.email()))
)
WITH CHECK (
    (SELECT auth.email()) IS NOT NULL 
    AND LOWER(owner_email) = LOWER((SELECT auth.email()))
    AND (status IS NULL OR status = ANY (ARRAY['pending_payment'::text, 'setup'::text, 'payment_review'::text, 'draft'::text, 'pending_deploy'::text]))
);
