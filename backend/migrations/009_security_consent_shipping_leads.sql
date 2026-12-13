-- =========================================================================
-- MIGRATION 009: UU PDP CONSENT AUDIT TRAIL, SHIPPING CACHE & B2B LEADS
-- =========================================================================

-- 1. Kolom bukti persetujuan eksplisit (UU PDP No. 27/2022 & PP 33/2026)
ALTER TABLE public.projects
    ADD COLUMN IF NOT EXISTS consent_privacy_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS consent_terms_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS consent_doc_version TEXT DEFAULT 'v1.0-2026';

-- 2. Tabel cache ongkir multi-tenant (TTL 72 jam untuk efisiensi kuota RajaOngkir/Biteship)
CREATE TABLE IF NOT EXISTS public.shipping_rates_cache (
    cache_key TEXT PRIMARY KEY,
    origin_city_id TEXT NOT NULL,
    destination_city_id TEXT NOT NULL,
    courier TEXT NOT NULL,
    weight_kg INTEGER NOT NULL DEFAULT 1,
    results_json JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shipping_rates_cache_updated_at
    ON public.shipping_rates_cache (updated_at);

-- 3. Tabel B2B / Export Inquiry Leads (untuk template globaltrade_export & corptrust)
CREATE TABLE IF NOT EXISTS public.project_leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    domain_name TEXT,
    sender_name TEXT NOT NULL,
    sender_email TEXT,
    sender_company TEXT,
    sender_country TEXT,
    sender_phone TEXT,
    product_interest TEXT,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_leads_project_id
    ON public.project_leads (project_id, created_at DESC);

ALTER TABLE public.shipping_rates_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_leads ENABLE ROW LEVEL SECURITY;

