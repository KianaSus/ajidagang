-- =========================================================================
-- 004_storage_indexes_retention.sql — Fase 3: Storage, Indeks & Retensi
-- =========================================================================
-- Migrasi ini mencakup:
-- 1. Penambahan kolom pendukung (proof_image_url, storage_artifact_path, updated_at)
-- 2. Pembuatan bucket Supabase Storage: client-site-artifacts
-- 3. RLS Policies untuk storage.objects
-- 4. Indeks performa (composite status+domain, foreign key auth_user_id, dll)
-- 5. Fungsi pruning otomatis agent_heartbeat dan cron job mingguan via pg_cron
-- 6. Optimalisasi evaluasi Auth RLS (InitPlan scalar subquery fix)
-- =========================================================================

-- 1. Skema Tambahan Kolom Projects & Heartbeat
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS proof_image_url TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS storage_artifact_path TEXT;
ALTER TABLE public.agent_heartbeat ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- 2. Indeks Performa & Foreign Key Covering Indexes
CREATE INDEX IF NOT EXISTS idx_projects_status_domain ON public.projects(status, domain_name);
CREATE INDEX IF NOT EXISTS idx_projects_auth_user_id ON public.projects(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_projects_domain_name ON public.projects(domain_name);
CREATE INDEX IF NOT EXISTS idx_projects_owner_email ON public.projects(owner_email);
CREATE INDEX IF NOT EXISTS idx_reviews_project_id ON public.reviews(project_id);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON public.reviews(status);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewer_email ON public.reviews(reviewer_email);

-- 3. Storage Bucket: client-site-artifacts
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('client-site-artifacts', 'client-site-artifacts', false, 10485760, ARRAY['text/html', 'application/json', 'text/plain'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['text/html', 'application/json', 'text/plain'];

-- RLS Policies untuk storage.objects
DROP POLICY IF EXISTS "Admin Full Access client-site-artifacts" ON storage.objects;
DROP POLICY IF EXISTS "Allow admin full access to client-site-artifacts" ON storage.objects;

CREATE POLICY "Admin Full Access client-site-artifacts"
ON storage.objects
FOR ALL
TO authenticated
USING (
    bucket_id = 'client-site-artifacts' 
    AND ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text)
)
WITH CHECK (
    bucket_id = 'client-site-artifacts' 
    AND ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text)
);

-- 4. Fungsi & Penjadwalan Pembersihan Telemetri (Retention Pruning)
CREATE OR REPLACE FUNCTION public.prune_stale_agent_heartbeats()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    deleted_count integer;
BEGIN
    DELETE FROM public.agent_heartbeat 
    WHERE COALESCE(last_ping_at, updated_at, now()) < NOW() - INTERVAL '7 days';
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'prune-stale-heartbeats-weekly') THEN
        PERFORM cron.unschedule('prune-stale-heartbeats-weekly');
    END IF;
    PERFORM cron.schedule(
        'prune-stale-heartbeats-weekly',
        '0 3 * * 0',
        'SELECT public.prune_stale_agent_heartbeats()'
    );
END $$;

-- 5. Optimalisasi RLS Policies (InitPlan Performance Fix)
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access" ON public.projects;
DROP POLICY IF EXISTS "Public and Owner Read Projects" ON public.projects;
DROP POLICY IF EXISTS "Customer Update Own Drafts" ON public.projects;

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

CREATE POLICY "Public and Owner Read Projects"
ON public.projects
FOR SELECT
TO public
USING (
    (status = ANY (ARRAY['live_active'::text, 'approved_for_deploy'::text]))
    OR ((SELECT auth.email()) IS NOT NULL AND LOWER(owner_email) = LOWER((SELECT auth.email())))
);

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

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Reviews" ON public.reviews;
DROP POLICY IF EXISTS "Public Read Approved Reviews" ON public.reviews;
DROP POLICY IF EXISTS "User Insert Own Reviews" ON public.reviews;
DROP POLICY IF EXISTS "User Read Own Reviews" ON public.reviews;

CREATE POLICY "Admin Full Access Reviews"
ON public.reviews
FOR ALL
TO authenticated
USING (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
)
WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
);

CREATE POLICY "Public Read Approved Reviews"
ON public.reviews
FOR SELECT
TO public
USING (
    status = 'approved'::text
);

CREATE POLICY "User Read Own Reviews"
ON public.reviews
FOR SELECT
TO authenticated
USING (
    (SELECT auth.email()) = reviewer_email
);

CREATE POLICY "User Insert Own Reviews"
ON public.reviews
FOR INSERT
TO authenticated
WITH CHECK (
    (SELECT auth.email()) = reviewer_email
    AND status = 'pending'::text
);
