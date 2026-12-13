-- =========================================================================
-- 🛡️ HATITIGA — SUPABASE REVIEWS TABLE & RLS POLICIES
-- =========================================================================

-- 1. Buat Tabel reviews
CREATE TABLE IF NOT EXISTS public.reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    reviewer_email TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title TEXT,
    body TEXT NOT NULL,
    photo_urls JSONB DEFAULT '[]'::jsonb,
    is_verified_buyer BOOLEAN DEFAULT false,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Aktifkan RLS
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- 3. Bersihkan policy lama jika ada
DROP POLICY IF EXISTS "Admin Full Access Reviews" ON public.reviews;
DROP POLICY IF EXISTS "Public Read Approved Reviews" ON public.reviews;
DROP POLICY IF EXISTS "User Insert Own Reviews" ON public.reviews;
DROP POLICY IF EXISTS "User Read Own Reviews" ON public.reviews;

-- 4. Policy 1: Admin Full Access (SELECT, INSERT, UPDATE, DELETE)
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

-- 5. Policy 2: Public Read Approved Reviews
CREATE POLICY "Public Read Approved Reviews"
ON public.reviews
FOR SELECT
TO public
USING (
    status = 'approved'::text
);

-- 6. Policy 3: User Read Own Reviews
CREATE POLICY "User Read Own Reviews"
ON public.reviews
FOR SELECT
TO authenticated
USING (
    (SELECT auth.email()) = reviewer_email
);

-- 7. Policy 4: User Insert Own Reviews (Status wajib pending)
CREATE POLICY "User Insert Own Reviews"
ON public.reviews
FOR INSERT
TO authenticated
WITH CHECK (
    (SELECT auth.email()) = reviewer_email
    AND status = 'pending'::text
);
