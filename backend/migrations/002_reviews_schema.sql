-- =========================================================================
-- 002_reviews_schema.sql — Verified Reviews System
-- =========================================================================
-- JALANKAN SQL INI DI SUPABASE SQL EDITOR setelah 001_rls_policies.sql
-- =========================================================================

-- 1. Buat tabel reviews
CREATE TABLE IF NOT EXISTS reviews (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    order_id TEXT NOT NULL,
    reviewer_email TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title TEXT,
    body TEXT NOT NULL,
    photo_urls TEXT[] DEFAULT '{}',
    is_verified_buyer BOOLEAN DEFAULT false,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Index untuk performa query
CREATE INDEX IF NOT EXISTS idx_reviews_project_id ON reviews(project_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewer_email ON reviews(reviewer_email);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status);

-- 3. Aktifkan RLS
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies
DROP POLICY IF EXISTS "Anyone can read approved reviews" ON reviews;
DROP POLICY IF EXISTS "Users can insert own reviews" ON reviews;
DROP POLICY IF EXISTS "Users can update own pending reviews" ON reviews;
DROP POLICY IF EXISTS "Admins can manage all reviews" ON reviews;

-- Public bisa baca review yang sudah disetujui
CREATE POLICY "Anyone can read approved reviews"
    ON reviews
    FOR SELECT
    USING (status = 'approved');

-- User hanya bisa submit review atas nama email mereka sendiri
CREATE POLICY "Users can insert own reviews"
    ON reviews
    FOR INSERT
    WITH CHECK (
        reviewer_email = auth.email()
    );

-- User bisa edit review mereka sendiri yang masih pending
CREATE POLICY "Users can update own pending reviews"
    ON reviews
    FOR UPDATE
    USING (
        reviewer_email = auth.email() AND status = 'pending'
    )
    WITH CHECK (
        reviewer_email = auth.email() AND status = 'pending'
    );

-- Admin bisa mengelola semua review (approve/reject)
CREATE POLICY "Admins can manage all reviews"
    ON reviews
    FOR ALL
    USING (
        (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    )
    WITH CHECK (
        (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    );

-- 5. Trigger untuk auto-update updated_at
CREATE OR REPLACE FUNCTION update_reviews_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_reviews_updated_at ON reviews;
CREATE TRIGGER trigger_reviews_updated_at
    BEFORE UPDATE ON reviews
    FOR EACH ROW
    EXECUTE FUNCTION update_reviews_updated_at();

-- =========================================================================
-- CATATAN:
-- - is_verified_buyer di-set oleh backend (bukan frontend) setelah
--   memverifikasi bahwa reviewer punya order dengan status 'completed'.
-- - photo_urls menyimpan array URL gambar dari Backblaze B2.
-- - Badge "Pembeli Terverifikasi ✓" di frontend hanya tampil jika
--   is_verified_buyer = true.
-- =========================================================================
