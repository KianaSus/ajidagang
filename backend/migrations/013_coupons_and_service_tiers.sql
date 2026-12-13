-- Migration 013: Server-side promotional coupons, affiliate tracking, and DIY vs Managed Setup tiers

CREATE TABLE IF NOT EXISTS public.coupons (
    code TEXT PRIMARY KEY CHECK (code = UPPER(TRIM(code))),
    discount_type TEXT NOT NULL CHECK (discount_type IN ('fixed_idr', 'percentage')),
    discount_value INTEGER NOT NULL CHECK (discount_value > 0),
    min_years INTEGER NOT NULL DEFAULT 1 CHECK (min_years >= 1 AND min_years <= 5),
    allowed_packages JSONB NOT NULL DEFAULT '[]'::jsonb,
    max_uses INTEGER DEFAULT NULL CHECK (max_uses IS NULL OR max_uses > 0),
    used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    affiliate_code TEXT DEFAULT NULL,
    expires_at TIMESTAMPTZ DEFAULT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Coupons" ON public.coupons;
CREATE POLICY "Admin Full Access Coupons"
ON public.coupons
FOR ALL
TO authenticated
USING (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
)
WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
);

-- Seed official launch promo coupon (managed via Admin / SQL, never hardcoded in frontend)
INSERT INTO public.coupons (code, discount_type, discount_value, min_years, max_uses, is_active)
VALUES ('WEBSITEJUARA', 'fixed_idr', 300000, 1, 500, true)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.projects
    ADD COLUMN IF NOT EXISTS service_tier TEXT NOT NULL DEFAULT 'diy' CHECK (service_tier IN ('diy', 'managed_setup')),
    ADD COLUMN IF NOT EXISTS coupon_code TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS discount_amount INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS onboarding_brief JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_projects_service_tier ON public.projects(service_tier);

-- Atomic coupon redemption guard executed only by backend service_role upon verified payment settlement
CREATE OR REPLACE FUNCTION public.redeem_coupon_atomic(coupon_code_input TEXT)
RETURNS TABLE (
    code TEXT,
    used_count INTEGER,
    max_uses INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    UPDATE public.coupons c
    SET
        used_count = c.used_count + 1,
        updated_at = timezone('utc'::text, now())
    WHERE c.code = UPPER(TRIM(coupon_code_input))
      AND c.is_active = true
      AND (c.expires_at IS NULL OR c.expires_at > timezone('utc'::text, now()))
      AND (c.max_uses IS NULL OR c.used_count < c.max_uses)
    RETURNING c.code, c.used_count, c.max_uses;
$$;

REVOKE ALL ON FUNCTION public.redeem_coupon_atomic(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.redeem_coupon_atomic(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.redeem_coupon_atomic(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_coupon_atomic(TEXT) TO service_role;

