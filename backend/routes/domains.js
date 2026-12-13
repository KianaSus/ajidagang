const express = require('express');
const rateLimit = require('express-rate-limit');
const domainService = require('../services/domain/DomainService');

const domainCheckLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { available: false, error: 'Terlalu banyak pengecekan domain. Silakan tunggu sebentar.' }
});

module.exports = (supabaseAdmin) => {
    const router = express.Router();
    router.get('/check', domainCheckLimiter, async (req, res) => {
        const rawDomain = (req.query.domain || '').toString().toLowerCase().trim();
        const fqdnRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

        if (!rawDomain || !fqdnRegex.test(rawDomain)) {
            return res.status(400).json({
                domainName: rawDomain,
                available: false,
                reason: 'Format nama domain tidak valid.'
            });
        }

        // 1. Blokir domain .id <= 4 karakter (Kategori Premium PANDI)
        const parts = rawDomain.split('.');
        const sld = parts[0] || '';
        const isDirectDotId = parts.length === 2 && parts[1] === 'id';
        if (isDirectDotId && sld.length <= 4) {
            return res.json({
                domainName: rawDomain,
                available: false,
                isPremium: true,
                reason: 'Domain .id dengan 2-4 karakter termasuk kategori Domain Premium PANDI dan tidak tercakup dalam paket standar.'
            });
        }

        try {
            // 2. Cek apakah sudah terdaftar di tabel projects Supabase
            if (supabaseAdmin) {
                const { data: existing } = await supabaseAdmin
                    .from('projects')
                    .select('id, status')
                    .eq('domain_name', rawDomain)
                    .maybeSingle();

                if (existing && existing.id) {
                    return res.json({
                        domainName: rawDomain,
                        available: false,
                        reason: 'Domain sudah terdaftar pada sistem Webdagang.'
                    });
                }
            }

            // 3. Panggil DomainService (Fail-Closed jika error)
            const result = await domainService.checkAvailability(rawDomain);
            if (!result || typeof result.available !== 'boolean') {
                return res.json({
                    domainName: rawDomain,
                    available: false,
                    reason: 'Status ketersediaan domain belum dapat dipastikan saat ini (Fail-Closed).'
                });
            }

            return res.json(result);
        } catch (err) {
            console.error('[DOMAIN CHECK API] Fail-Closed Error:', err.message);
            return res.status(200).json({
                domainName: rawDomain,
                available: false,
                error: true,
                reason: 'Gagal memverifikasi status domain ke registri (Fail-Closed). Silakan coba lagi.'
            });
        }
    });

    return router;
};

