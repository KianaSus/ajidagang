-- =========================================================================
-- 006_add_dynamic_qris_columns.sql — Kolom Pelengkap Dynamic QRIS & Idempotensi
-- =========================================================================
-- Eksekusi di Supabase SQL Editor jika ingin kolom eksplisit untuk reporting.
-- Sistem backend juga secara otomatis menyimpan data ini ke 'live_content' JSONB.
-- =========================================================================

ALTER TABLE public.projects 
  ADD COLUMN IF NOT EXISTS payment_method text DEFAULT 'qris',
  ADD COLUMN IF NOT EXISTS payment_provider text DEFAULT 'midtrans',
  ADD COLUMN IF NOT EXISTS payment_amount numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_qr_string text,
  ADD COLUMN IF NOT EXISTS payment_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz;

-- Tambahkan indeks pencarian cepat untuk webhook dan polling status
CREATE INDEX IF NOT EXISTS idx_projects_payment_external_id ON public.projects(payment_external_id);
CREATE INDEX IF NOT EXISTS idx_projects_owner_email ON public.projects(owner_email);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
