-- =========================================================================
-- MIGRATION 010: PROJECT EXPIRY COLUMN & IMMUTABLE ADMIN AUDIT TRAIL
-- =========================================================================

-- 1. Pastikan kolom expires_at tersedia di public.projects untuk pelacakan masa aktif multi-tahun
ALTER TABLE public.projects
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_projects_expires_at
    ON public.projects (expires_at) WHERE expires_at IS NOT NULL;

-- 2. Tabel Audit Log Operasional Admin (Append-Only, tanpa fitur hapus dari panel)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_email TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
    ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Select Audit Logs" ON public.admin_audit_logs;
CREATE POLICY "Admin Select Audit Logs"
ON public.admin_audit_logs
FOR SELECT
TO authenticated
USING (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
);

DROP POLICY IF EXISTS "Admin Insert Audit Logs" ON public.admin_audit_logs;
CREATE POLICY "Admin Insert Audit Logs"
ON public.admin_audit_logs
FOR INSERT
TO authenticated
WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
);

