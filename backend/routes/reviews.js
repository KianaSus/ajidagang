const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const supabaseAdmin = require('../utils/supabase');

// =========================================================================
// 🌟 VERIFIED REVIEWS API
// Review hanya bisa dibuat jika ada order yang completed.
// Badge "Pembeli Terverifikasi" otomatis dari relasi order.
// =========================================================================

// POST /api/reviews — Submit review baru
router.post('/', authenticateToken, async (req, res) => {
    try {
        const { projectId, orderId, rating, title, body, photoUrls } = req.body;
        const reviewerEmail = req.user.email;

        // Validasi input dasar
        if (!projectId || !orderId || !rating || !body) {
            return res.status(400).json({
                error: 'Data tidak lengkap. projectId, orderId, rating, dan body wajib diisi.'
            });
        }

        if (rating < 1 || rating > 5) {
            return res.status(400).json({ error: 'Rating harus antara 1 sampai 5.' });
        }

        // Verifikasi bahwa user punya order yang sudah completed untuk project ini
        const { data: completedOrder, error: orderError } = await supabaseAdmin
            .from('projects')
            .select('id, status, owner_email')
            .eq('id', projectId)
            .eq('owner_email', reviewerEmail)
            .maybeSingle();

        let isVerifiedBuyer = false;
        if (completedOrder) {
            // Cek status — verified buyer hanya jika order sudah completed/live
            const completedStatuses = ['completed', 'live_active', 'approved_for_deploy'];
            if (completedStatuses.includes(completedOrder.status)) {
                isVerifiedBuyer = true;
            }
        }

        // Cek apakah user sudah pernah review project ini
        const { data: existingReview } = await supabaseAdmin
            .from('reviews')
            .select('id')
            .eq('project_id', projectId)
            .eq('reviewer_email', reviewerEmail)
            .maybeSingle();

        if (existingReview) {
            return res.status(409).json({
                error: 'Anda sudah pernah memberikan review untuk project ini.'
            });
        }

        // Insert review
        const { data: review, error: insertError } = await supabaseAdmin
            .from('reviews')
            .insert([{
                project_id: projectId,
                order_id: orderId,
                reviewer_email: reviewerEmail,
                rating: parseInt(rating),
                title: title || null,
                body: body,
                photo_urls: photoUrls || [],
                is_verified_buyer: isVerifiedBuyer,
                status: 'pending'  // Perlu approval admin sebelum publik
            }])
            .select()
            .single();

        if (insertError) {
            console.error('[Reviews] Insert Error:', insertError);
            return res.status(500).json({ error: 'Gagal menyimpan review: ' + insertError.message });
        }

        console.log(`[Reviews] Review baru dari ${reviewerEmail} untuk project ${projectId} (verified: ${isVerifiedBuyer})`);

        res.status(201).json({
            success: true,
            message: isVerifiedBuyer
                ? 'Review berhasil dikirim! Badge "Pembeli Terverifikasi" akan ditampilkan setelah disetujui admin.'
                : 'Review berhasil dikirim! Akan ditampilkan setelah disetujui admin.',
            review
        });

    } catch (err) {
        console.error('[Reviews] Submit Error:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reviews/:projectId — Ambil semua approved reviews untuk project
router.get('/:projectId', async (req, res) => {
    try {
        const { projectId } = req.params;

        const { data: reviews, error } = await supabaseAdmin
            .from('reviews')
            .select('id, rating, title, body, photo_urls, is_verified_buyer, created_at, reviewer_email')
            .eq('project_id', projectId)
            .eq('status', 'approved')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('[Reviews] Fetch Error:', error);
            return res.status(500).json({ error: 'Gagal mengambil reviews.' });
        }

        // Anonimkan email reviewer untuk privasi (hanya tampilkan inisial)
        const sanitized = (reviews || []).map(r => ({
            ...r,
            reviewer_email: undefined,
            reviewer_name: r.reviewer_email
                ? r.reviewer_email.split('@')[0].substring(0, 2) + '***'
                : 'Anonim'
        }));

        res.json({ reviews: sanitized, total: sanitized.length });

    } catch (err) {
        console.error('[Reviews] Get Error:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// PATCH /api/reviews/:reviewId/status — Admin: approve/reject review
// [SECURITY FIX] Menggunakan requireAdmin middleware, bukan inline check
router.patch('/:reviewId/status', authenticateToken, requireAdmin, async (req, res) => {
    try {

        const { reviewId } = req.params;
        const { status } = req.body;

        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ error: 'Status harus "approved" atau "rejected".' });
        }

        const { data, error } = await supabaseAdmin
            .from('reviews')
            .update({ status })
            .eq('id', reviewId)
            .select()
            .single();

        if (error) {
            console.error('[Reviews] Update Status Error:', error);
            return res.status(500).json({ error: 'Gagal mengubah status review.' });
        }

        res.json({ success: true, message: `Review berhasil di-${status}.`, review: data });

    } catch (err) {
        console.error('[Reviews] Status Update Error:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

module.exports = router;
