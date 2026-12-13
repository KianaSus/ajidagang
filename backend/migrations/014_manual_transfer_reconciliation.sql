-- =========================================================================
-- MIGRATION 014: MANUAL TRANSFER UNIQUE CODE & BANK MUTATIONS RECONCILIATION
-- =========================================================================

ALTER TABLE public.projects
    ADD COLUMN IF NOT EXISTS unique_code SMALLINT,
    ADD COLUMN IF NOT EXISTS expected_amount BIGINT,
    ADD COLUMN IF NOT EXISTS payment_deadline TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS order_access_token_hash TEXT,
    ADD COLUMN IF NOT EXISTS proof_object_key TEXT,
    ADD COLUMN IF NOT EXISTS paid_via TEXT,
    ADD COLUMN IF NOT EXISTS paid_reference TEXT;

-- Nominal persis tidak boleh kembar di antara order yang sedang menunggu transfer
CREATE UNIQUE INDEX IF NOT EXISTS uq_projects_open_expected_amount
    ON public.projects (expected_amount)
    WHERE status IN ('awaiting_transfer', 'payment_review');

CREATE INDEX IF NOT EXISTS idx_projects_awaiting_transfer_deadline
    ON public.projects (status, payment_deadline)
    WHERE status IN ('awaiting_transfer', 'payment_review');

CREATE TABLE IF NOT EXISTS public.bank_mutations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL,
    provider_mutation_id TEXT NOT NULL,
    bank_account TEXT,
    amount BIGINT NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('CR', 'DB')),
    description TEXT,
    mutation_at TIMESTAMPTZ,
    match_status TEXT NOT NULL DEFAULT 'unmatched'
        CHECK (match_status IN ('matched', 'unmatched', 'ambiguous', 'ignored')),
    matched_project_id UUID REFERENCES public.projects(id),
    raw JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE (provider, provider_mutation_id)
);

CREATE INDEX IF NOT EXISTS idx_bank_mutations_match_status
    ON public.bank_mutations (match_status, created_at DESC);

ALTER TABLE public.bank_mutations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Select Bank Mutations" ON public.bank_mutations;
CREATE POLICY "Admin Select Bank Mutations"
ON public.bank_mutations
FOR SELECT
TO authenticated
USING (
    (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text
);

