const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { findAuthUserByEmail } = require('../utils/auth-lookup');
const rateLimit = require('express-rate-limit');

// [SECURITY] Rate limiter untuk forgot-password — max 5 request per 15 menit per IP
const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak percobaan pemulihan password. Silakan coba lagi dalam 15 menit.' }
});

// [SECURITY HARDENED] Whitelist domain redirect untuk mencegah token reset password tercuri ke domain phising/attacker
function getSafeRedirectUrl(originHeader) {
    const allowed = [
        'https://webdagang.my.id',
        'https://www.webdagang.my.id',
        'https://webdagang.id',
        'https://www.webdagang.id',
        'https://hatitiga.com',
        'https://www.hatitiga.com'
    ];
    const dynamicHosts = [
        process.env.APP_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
        process.env.VERCEL_BRANCH_URL,
        process.env.VERCEL_URL,
        process.env.URL,
        process.env.DEPLOY_PRIME_URL
    ];
    for (const host of dynamicHosts) {
        if (!host) continue;
        const clean = String(host).trim().replace(/\/+$/, '');
        const normalized = /^https?:\/\//i.test(clean) ? clean.toLowerCase() : `https://${clean.toLowerCase()}`;
        if (!allowed.includes(normalized)) allowed.push(normalized);
    }
    if (process.env.NODE_ENV !== 'production') {
        allowed.push('http://localhost:3000', 'http://localhost:5000', 'http://127.0.0.1:3000', 'http://127.0.0.1:5000');
    }
    const origin = (originHeader || '').toLowerCase().trim().replace(/\/+$/, '');
    const defaultHost = process.env.APP_URL
        || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
        || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '')
        || process.env.URL
        || 'https://webdagang.my.id';
    const safeBase = allowed.includes(origin) ? origin : defaultHost.replace(/\/+$/, '');
    return `${safeBase}/set-password.html`;
}

module.exports = (supabaseAdmin) => {

    // POST /api/auth/invite
    // Endpoint khusus admin untuk mengirim secure activation link ke customer
    router.post('/invite', authenticateToken, requireAdmin, async (req, res) => {
        try {
            const { project_id } = req.body;

            if (!project_id) {
                return res.status(400).json({ error: 'project_id wajib diisi' });
            }

            // 1. Ambil data project untuk mendapatkan owner_email dan status saat ini
            const { data: project, error: projErr } = await supabaseAdmin
                .from('projects')
                .select('id, owner_email, auth_user_id, invited_at')
                .eq('id', project_id)
                .single();

            if (projErr || !project) {
                return res.status(404).json({ error: 'Project tidak ditemukan' });
            }

            const email = project.owner_email;
            const now = new Date();
            const redirectUrl = getSafeRedirectUrl(req.headers.origin);

            // KONDISI 1: CUSTOMER SUDAH PERNAH DI-INVITE (RESEND)
            if (project.auth_user_id) {
                if (project.invited_at) {
                    const invitedTime = new Date(project.invited_at);
                    const diffSeconds = (now - invitedTime) / 1000;
                    if (diffSeconds < 60) {
                        return res.status(429).json({ error: `Harap tunggu ${Math.ceil(60 - diffSeconds)} detik sebelum mengirim ulang undangan.` });
                    }
                }

                const { data: userData, error: userErr } = await supabaseAdmin.auth.admin.getUserById(project.auth_user_id);
                if (userErr || !userData.user) {
                    return res.status(500).json({ error: 'Data auth user tidak ditemukan di sistem' });
                }

                if (userData.user.banned_until) {
                    return res.status(403).json({ error: 'Akun ini sedang disuspend (suspended)' });
                }

                if (userData.user.email_confirmed_at) {
                    return res.status(400).json({ error: 'Akun ini sudah aktif (Already active). Tidak perlu dikirimkan undangan lagi.' });
                }

                console.log(`[API] Melakukan Resend Activation Link ke: ${email}`);
                const { error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
                    redirectTo: redirectUrl
                });

                if (inviteErr) {
                    console.error('[API] Gagal resend invite:', inviteErr);
                    return res.status(500).json({ error: inviteErr.message });
                }

                await supabaseAdmin.from('projects')
                    .update({ invited_at: now.toISOString() })
                    .eq('id', project_id);

                return res.status(200).json({ success: true, message: 'Undangan aktivasi berhasil dikirim ulang.' });
            }

            // KONDISI 2: CUSTOMER BELUM PERNAH DI-LINK PADA PROJECT INI
            const existingUser = await findAuthUserByEmail(supabaseAdmin, email);
            if (existingUser) {
                await supabaseAdmin.from('projects')
                    .update({
                        auth_user_id: existingUser.id,
                        invited_at: now.toISOString()
                    })
                    .eq('id', project_id)
                    .is('auth_user_id', null);

                if (existingUser.email_confirmed_at) {
                    return res.status(200).json({
                        success: true,
                        message: 'Proyek berhasil ditautkan ke akun pelanggan yang sudah aktif.'
                    });
                }

                const { error: resendErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
                    redirectTo: redirectUrl
                });
                if (resendErr) {
                    return res.status(500).json({ error: resendErr.message });
                }
                return res.status(200).json({ success: true, message: 'Undangan aktivasi berhasil dikirim ulang.' });
            }

            console.log(`[API] Mengirim Activation Link baru ke: ${email}`);
            const { data: newInvite, error: newInviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
                redirectTo: redirectUrl
            });

            if (newInviteErr) {
                console.error('[API] Gagal mengirim invite:', newInviteErr);
                return res.status(500).json({ error: newInviteErr.message });
            }

            const authUserId = newInvite.user.id;

            // Atomic Guarded Update untuk menghindari Race Condition
            const { data: updateData, error: updateErr } = await supabaseAdmin.from('projects')
                .update({
                    auth_user_id: authUserId,
                    invited_at: now.toISOString()
                })
                .eq('id', project_id)
                .is('auth_user_id', null)
                .select();

            if (updateErr) {
                console.error('[API] Atomic update gagal:', updateErr);
                return res.status(500).json({ error: 'Gagal mengamankan auth_user_id ke database.' });
            }

            if (updateData.length === 0) {
                console.log(`[API] Race condition terdeteksi untuk project ${project_id}, diabaikan dengan aman.`);
            }

            return res.status(200).json({ success: true, message: 'Undangan aktivasi berhasil dikirim.' });

        } catch (err) {
            console.error('[API] Invite Error:', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
    });

    // POST /api/auth/forgot-password
    // Endpoint pintar untuk pemulihan password pelanggan & pengecekan status aktivasi
    router.post('/forgot-password', forgotPasswordLimiter, async (req, res) => {
        try {
            const email = (req.body.email || '').toLowerCase().trim();
            if (!email || !email.includes('@')) {
                return res.status(400).json({ error: 'Alamat email wajib diisi dengan format yang benar.' });
            }

            const redirectUrl = getSafeRedirectUrl(req.headers.origin);

            // 1. Cek di auth.users Supabase (bebas batas 50 user via RPC / paginasi penuh)
            const existingAuthUser = await findAuthUserByEmail(supabaseAdmin, email);

            if (existingAuthUser) {
                if (existingAuthUser.banned_until) {
                    return res.status(403).json({ error: 'Akun Anda sedang disuspend. Silakan hubungi Admin.' });
                }

                if (existingAuthUser.email_confirmed_at) {
                    const { error: resetErr } = await supabaseAdmin.auth.resetPasswordForEmail(email, {
                        redirectTo: redirectUrl
                    });
                    if (resetErr) {
                        return res.status(500).json({ error: 'Gagal mengirim email reset: ' + resetErr.message });
                    }
                    return res.status(200).json({
                        success: true,
                        message: `Tautan reset password telah dikirim ke ${email}. Silakan periksa inbox / spam Gmail Anda.`
                    });
                } else {
                    const { error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
                        redirectTo: redirectUrl
                    });
                    if (inviteErr) {
                        return res.status(500).json({ error: 'Gagal mengirim undangan aktivasi: ' + inviteErr.message });
                    }
                    return res.status(200).json({
                        success: true,
                        message: `Akun Anda belum diaktifkan. Tautan aktivasi akun dan pembuatan password baru telah dikirim ke ${email}.`
                    });
                }
            }

            // 2. Jika belum ada di auth.users, cek apakah ada pesanan di public.projects
            const { data: projects } = await supabaseAdmin
                .from('projects')
                .select('id, status, domain_name')
                .ilike('owner_email', email);

            if (projects && projects.length > 0) {
                const approvedProject = projects.find(p => ['approved_for_deploy', 'paid', 'live_active', 'setup_concierge'].includes(p.status));
                if (approvedProject) {
                    const { data: newInvite, error: newInviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
                        redirectTo: redirectUrl
                    });
                    if (newInviteErr) {
                        return res.status(500).json({ error: 'Gagal membuat akun aktivasi: ' + newInviteErr.message });
                    }
                    await supabaseAdmin.from('projects')
                        .update({ auth_user_id: newInvite.user.id, invited_at: new Date().toISOString() })
                        .ilike('owner_email', email);

                    return res.status(200).json({
                        success: true,
                        message: `Pesanan website (${approvedProject.domain_name}) Anda telah disetujui! Tautan pembuatan password akun baru telah dikirim ke ${email}.`
                    });
                } else {
                    return res.status(400).json({
                        isPendingPayment: true,
                        error: `Pesanan website Anda untuk domain (${projects[0].domain_name}) masih dalam antrean verifikasi pembayaran oleh Admin. Akun Anda akan segera diaktifkan setelah pembayaran dikonfirmasi.`
                    });
                }
            }

            return res.status(404).json({
                error: `Email ${email} belum terdaftar di sistem HatiTiga. Silakan lakukan pemesanan website terlebih dahulu atau hubungi Admin.`
            });

        } catch (err) {
            console.error('[API] Forgot Password Error:', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
    });

    return router;
};
