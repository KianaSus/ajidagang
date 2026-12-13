-- Migration 011: Lockdown legacy RLS policies on projects/domains, secure project_leads,
-- and provide a service_role-only helper to look up auth.users by email without pagination limits.

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Drop all historical and zombie policies from migrations 001 and 004
DROP POLICY IF EXISTS "Users can view own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can update own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can insert own projects" ON public.projects;
DROP POLICY IF EXISTS "Admins can do everything" ON public.projects;
DROP POLICY IF EXISTS "Anon can insert projects (checkout)" ON public.projects;
DROP POLICY IF EXISTS "Public can read directory listings" ON public.projects;
DROP POLICY IF EXISTS "Admin Full Access" ON public.projects;
DROP POLICY IF EXISTS "Admin Full Access Projects" ON public.projects;
DROP POLICY IF EXISTS "Public and Owner Read Projects" ON public.projects;
DROP POLICY IF EXISTS "Customer Update Own Drafts" ON public.projects;
DROP POLICY IF EXISTS "Strict read access for projects" ON public.projects;
DROP POLICY IF EXISTS "Strict insert access for project checkout" ON public.projects;
DROP POLICY IF EXISTS "Strict update access for project owners" ON public.projects;
DROP POLICY IF EXISTS "Strict delete access for projects" ON public.projects;
DROP POLICY IF EXISTS "Owner Select Own Projects" ON public.projects;
DROP POLICY IF EXISTS "Owner Update PreDeploy Drafts" ON public.projects;

-- 1. Admin full access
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

-- 2. Authenticated project owner read-only access (public directory uses GET /api/projects/directory)
CREATE POLICY "Owner Select Own Projects"
ON public.projects
FOR SELECT
TO authenticated
USING (
    ((SELECT auth.uid()) IS NOT NULL AND auth_user_id = (SELECT auth.uid()))
    OR ((SELECT auth.email()) IS NOT NULL AND LOWER(owner_email) = LOWER((SELECT auth.email())))
);

-- 3. Authenticated owner update restricted strictly to pre-deploy draft states
CREATE POLICY "Owner Update PreDeploy Drafts"
ON public.projects
FOR UPDATE
TO authenticated
USING (
    (
        ((SELECT auth.uid()) IS NOT NULL AND auth_user_id = (SELECT auth.uid()))
        OR ((SELECT auth.email()) IS NOT NULL AND LOWER(owner_email) = LOWER((SELECT auth.email())))
    )
    AND status = ANY (ARRAY['setup'::text, 'draft'::text])
)
WITH CHECK (
    (
        ((SELECT auth.uid()) IS NOT NULL AND auth_user_id = (SELECT auth.uid()))
        OR ((SELECT auth.email()) IS NOT NULL AND LOWER(owner_email) = LOWER((SELECT auth.email())))
    )
    AND status = ANY (ARRAY['setup'::text, 'draft'::text])
);

-- Lock down public.domains: domain rows are created exclusively by backend service_role
ALTER TABLE public.domains ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Insert Initial Domain Record" ON public.domains;

-- RLS policies for public.project_leads (owners and admins can view leads; inserts go via backend API)
ALTER TABLE public.project_leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin Full Access Leads" ON public.project_leads;
DROP POLICY IF EXISTS "Owner Select Own Project Leads" ON public.project_leads;

CREATE POLICY "Admin Full Access Leads"
ON public.project_leads
FOR ALL
TO authenticated
USING (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
)
WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
);

CREATE POLICY "Owner Select Own Project Leads"
ON public.project_leads
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = public.project_leads.project_id
          AND (
              ((SELECT auth.uid()) IS NOT NULL AND p.auth_user_id = (SELECT auth.uid()))
              OR ((SELECT auth.email()) IS NOT NULL AND LOWER(p.owner_email) = LOWER((SELECT auth.email())))
          )
    )
);

-- Allow client-site-artifacts bucket to store .tar.gz bundles and XML sitemaps
UPDATE storage.buckets
SET
    file_size_limit = 26214400,
    allowed_mime_types = ARRAY[
        'text/html',
        'application/json',
        'text/plain',
        'application/xml',
        'text/xml',
        'application/gzip',
        'application/x-gzip',
        'application/octet-stream'
    ]
WHERE id = 'client-site-artifacts';

-- Service-role-only lookup function to resolve auth.users by email in O(1) index time
CREATE OR REPLACE FUNCTION public.get_auth_user_by_email(lookup_email TEXT)
RETURNS TABLE (
    id UUID,
    email VARCHAR,
    email_confirmed_at TIMESTAMPTZ,
    last_sign_in_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT u.id, u.email, u.email_confirmed_at, u.last_sign_in_at
    FROM auth.users u
    WHERE LOWER(u.email) = LOWER(TRIM(lookup_email))
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_auth_user_by_email(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_auth_user_by_email(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.get_auth_user_by_email(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.get_auth_user_by_email(TEXT) TO service_role;

