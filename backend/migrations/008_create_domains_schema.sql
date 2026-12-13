xxxxxxxzzzzxzxzxzxzzxxzx
-- =========================================================================
-- 🌐 HATITIGA — MIGRATION 008: DOMAIN LIFECYCLE & PROVISIONING SCHEMA
-- =========================================================================
-- File: backend/migrations/008_create_domains_schema.sql
-- Keterangan:
-- 1. Membuat tabel 'public.domains' untuk mencatat siklus hidup domain resmi.
-- 2. Mendukung 3 sumber domain: 'bought_through_us', 'customer_own_domain', 'free_subdomain'.
-- 3. Menyimpan data legal registrant, status registrar, DNS, dan status SSL.
-- 4. [SECURITY] EPP Code TIDAK DISIMPAN di database (diambil on-demand via API saat re-autentikasi).
-- 5. Konfigurasi Row Level Security (RLS) untuk Admin dan Owner proyek.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.domains (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    domain_name TEXT NOT NULL UNIQUE,
    source TEXT NOT NULL CHECK (source IN ('bought_through_us', 'customer_own_domain', 'free_subdomain')),
    status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (
        status IN (
            'pending_payment',
            'pending_approval',
            'registering',
            'dns_pending',
            'ssl_pending',
            'live',
            'failed'
        )
    ),
    registrar_name TEXT DEFAULT 'mock', -- 'mock', 'idcloudhost', 'digitalregistra', 'manual'
    registrar_order_id TEXT,            -- ID referensi transaksi di sisi registrar
    registrant_contact JSONB DEFAULT '{}'::jsonb, -- Legal WHOIS contact: nama, email, telp, alamat kustomer
    dns_records JSONB DEFAULT '[]'::jsonb,        -- Riwayat entri DNS (A, CNAME, NS)
    ssl_status TEXT NOT NULL DEFAULT 'none' CHECK (ssl_status IN ('none', 'pending', 'active', 'failed')),
    idempotency_key TEXT UNIQUE,        -- Mencegah pendaftaran ganda dari webhook retries
    expires_at TIMESTAMPTZ,             -- Tanggal kadaluarsa domain untuk reminder retensi
    last_error TEXT,                    -- Pesan kesalahan teknis untuk diagnosa operasional
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- =========================================================================
-- ⚡ INDEKS PERFORMA & QUERY LOOKUP
-- =========================================================================
CREATE INDEX IF NOT EXISTS idx_domains_project_id ON public.domains(project_id);
CREATE INDEX IF NOT EXISTS idx_domains_domain_name ON public.domains(domain_name);
CREATE INDEX IF NOT EXISTS idx_domains_status ON public.domains(status);
CREATE INDEX IF NOT EXISTS idx_domains_source ON public.domains(source);
CREATE INDEX IF NOT EXISTS idx_domains_expires_at ON public.domains(expires_at) WHERE expires_at IS NOT NULL;

-- =========================================================================
-- 🛡️ ROW LEVEL SECURITY (RLS) POLICIES
-- =========================================================================
ALTER TABLE public.domains ENABLE ROW LEVEL SECURITY;

-- 1. Policy Admin: Full Access (SELECT, INSERT, UPDATE, DELETE)
DROP POLICY IF EXISTS "Admin Full Access Domains" ON public.domains;
CREATE POLICY "Admin Full Access Domains"
ON public.domains
FOR ALL
TO authenticated
USING (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
)
WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
);

-- 2. Policy Customer: Read-Only untuk domain milik project kustomer sendiri
DROP POLICY IF EXISTS "Customer View Own Domain" ON public.domains;
CREATE POLICY "Customer View Own Domain"
ON public.domains
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = public.domains.project_id
          AND (
              p.auth_user_id = (SELECT auth.uid())
              OR p.owner_email = (((SELECT auth.jwt()) ->> 'email'::text))
          )
    )
);

-- 3. Policy Anon/Checkout: Insert Initial Domain Record saat checkout
DROP POLICY IF EXISTS "Public Insert Initial Domain Record" ON public.domains;
CREATE POLICY "Public Insert Initial Domain Record"
ON public.domains
FOR INSERT
TO anon, authenticated
WITH CHECK (
    status = 'pending_payment'
);

