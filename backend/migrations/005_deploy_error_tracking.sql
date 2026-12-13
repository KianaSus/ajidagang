-- =========================================================================
-- 005_deploy_error_tracking.sql — Deploy Error & Heartbeat Observability
-- =========================================================================
-- Menambahkan kolom error_message ke tabel public.projects untuk mencatat
-- diagnosa kegagalan deploy website klien tanpa memerlukan webhook eksternal.
-- =========================================================================

ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS error_message TEXT;

-- Indeks komposit untuk memfilter project gagal/antre dengan cepat di Admin Panel
CREATE INDEX IF NOT EXISTS idx_projects_status_updated 
ON public.projects(status, updated_at DESC);
