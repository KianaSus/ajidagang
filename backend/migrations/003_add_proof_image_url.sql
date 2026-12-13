-- =========================================================================
-- 003_add_proof_image_url.sql — Kolom bukti transfer fisik pelanggan
-- =========================================================================
-- Jalankan query ini di Dashboard Supabase > SQL Editor
-- =========================================================================

ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS proof_image_url TEXT;
