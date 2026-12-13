-- ============================================================================
-- MIGRATION 012: STRUCTURED PRODUCT CATALOG & BLOG CMS FOR MULTI-PAGE SSG
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.project_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'umum',
    price_idr BIGINT NOT NULL DEFAULT 0,
    compare_at_price_idr BIGINT NOT NULL DEFAULT 0,
    weight_grams INTEGER NOT NULL DEFAULT 350 CHECK (weight_grams >= 1 AND weight_grams <= 500000),
    stock_status TEXT NOT NULL DEFAULT 'in_stock'
        CHECK (stock_status IN ('in_stock', 'out_of_stock', 'preorder')),
    moq_text TEXT,
    fob_price_text TEXT,
    hs_code TEXT,
    short_desc TEXT,
    full_description_md TEXT,
    specs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    images_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    name_en TEXT,
    short_desc_en TEXT,
    full_description_en_md TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT project_products_unique_slug UNIQUE (project_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_project_products_project_sort
    ON public.project_products (project_id, is_published, sort_order, created_at DESC);

ALTER TABLE public.project_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Products" ON public.project_products;
CREATE POLICY "Admin Full Access Products"
    ON public.project_products
    FOR ALL
    TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS "Owner Manage Own Products" ON public.project_products;
CREATE POLICY "Owner Manage Own Products"
    ON public.project_products
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.projects p
            WHERE p.id = project_products.project_id
              AND lower(p.owner_email) = lower(auth.jwt() ->> 'email')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.projects p
            WHERE p.id = project_products.project_id
              AND lower(p.owner_email) = lower(auth.jwt() ->> 'email')
        )
    );

CREATE TABLE IF NOT EXISTS public.project_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    excerpt TEXT,
    cover_image_url TEXT,
    content_html_sanitized TEXT NOT NULL DEFAULT '',
    seo_title TEXT,
    seo_description TEXT,
    title_en TEXT,
    excerpt_en TEXT,
    content_en_html_sanitized TEXT,
    published_at TIMESTAMPTZ DEFAULT now(),
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT project_articles_unique_slug UNIQUE (project_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_project_articles_project_pub
    ON public.project_articles (project_id, is_published, published_at DESC);

ALTER TABLE public.project_articles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Articles" ON public.project_articles;
CREATE POLICY "Admin Full Access Articles"
    ON public.project_articles
    FOR ALL
    TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS "Owner Manage Own Articles" ON public.project_articles;
CREATE POLICY "Owner Manage Own Articles"
    ON public.project_articles
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.projects p
            WHERE p.id = project_articles.project_id
              AND lower(p.owner_email) = lower(auth.jwt() ->> 'email')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.projects p
            WHERE p.id = project_articles.project_id
              AND lower(p.owner_email) = lower(auth.jwt() ->> 'email')
        )
    );

COMMIT;

