const express = require('express');
const crypto = require('crypto');
const { optionalAuth } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');
const { sendOrderConfirmationEmail, sendAdminNewOrderAlert } = require('../utils/mailer');
const {
    calculateOrderTotal,
    validateCouponFromDb,
    redeemCouponOnSettlement,
    allocateUniqueCode
} = require('../services/pricing-service');
const {
    resolveMasterTemplateHtml,
    computeNewExpiryIso,
    ensureCustomerPortalInvite,
    ensureDomainProvisioned,
    uploadSiteArtifactsToStorage
} = require('../services/provisioning-service');
const {
    PAID_OR_ACTIVE_STATUSES,
    getBankTransferAccounts,
    isPlatformInternalDomain,
    hashOrderAccessToken,
    verifyOrderAccessToken,
    findProjectByIdOrDomain,
    markOrderPaid
} = require('../services/manual-transfer-service');
const {
    proofLimiter,
    proofUpload,
    processAndStoreProofImage,
    readProofObjectBuffer,
    verifySignedProofKey,
    safeUnlink
} = require('./upload');
const { compileSiteHtml } = require('../utils/template-compiler');
const { buildAuthUserMap } = require('../utils/auth-lookup');

const checkoutLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak percobaan checkout. Silakan coba lagi dalam 1 menit.' }
});

const couponLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak percobaan kode kupon. Silakan tunggu beberapa menit.' }
});

function isValidIsoTimestamp(val) {
    if (!val || typeof val !== 'string') return false;
    return !Number.isNaN(Date.parse(val));
}

module.exports = (supabaseAdmin) => {
    const router = express.Router();

    // Validasi kode kupon promo & pratinjau kalkulasi harga resmi dari server
    router.post('/validate-coupon', couponLimiter, async (req, res) => {
        try {
            const {
                coupon_code = '',
                domain_ext = '.com',
                duration_years = 1,
                service_tier = 'diy',
                package_id = null
            } = req.body || {};

            const result = await validateCouponFromDb(supabaseAdmin, coupon_code, {
                domainExt: domain_ext,
                durationYears: parseInt(duration_years, 10) || 1,
                serviceTier: service_tier,
                packageId: package_id
            });

            if (!result.valid) {
                return res.status(400).json({
                    valid: false,
                    error: result.reason || 'Kode kupon tidak valid.'
                });
            }

            return res.status(200).json({
                valid: true,
                code: result.code,
                discount_amount: result.discountAmount,
                pricing: result.pricing
            });
        } catch (err) {
            return res.status(500).json({ valid: false, error: 'Gagal memvalidasi kupon.' });
        }
    });

    // 1. Endpoint Klien: Order-First Checkout Transfer Manual (dengan Kode Unik & Batas 48 Jam)
    router.post('/checkout', checkoutLimiter, optionalAuth, async (req, res) => {
        try {
            const orderData = req.body || {};

            const domainName = (orderData.domain_name || '').toLowerCase().trim();
            const ownerEmail = (orderData.owner_email || '').toLowerCase().trim();

            if (!domainName || !ownerEmail) {
                return res.status(400).json({ error: 'Data pesanan tidak lengkap (domain_name dan owner_email wajib diisi)' });
            }

            if (!isValidIsoTimestamp(orderData.consent_privacy_at) || !isValidIsoTimestamp(orderData.consent_terms_at)) {
                return res.status(400).json({
                    error: 'Persetujuan Syarat & Ketentuan serta Kebijakan Privasi (UU PDP) wajib dicentang.'
                });
            }

            const domainRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;
            if (!domainRegex.test(domainName) || isPlatformInternalDomain(domainName)) {
                return res.status(400).json({ error: 'Format domain_name tidak valid atau merupakan domain internal platform.' });
            }

            // [SECURITY FIX S2] Abaikan mentah proof_image_url dari body agar penyerang tidak bisa menaruh URL eksternal.
            // Bila klien melampirkan bukti via /api/upload/proof, wajib pakai proof_token bertanda tangan HMAC server.
            let proofObjectKey = null;
            if (orderData.proof_token) {
                proofObjectKey = verifySignedProofKey(String(orderData.proof_token).trim());
                if (!proofObjectKey) {
                    return res.status(400).json({ error: 'Token bukti pembayaran tidak valid atau kedaluwarsa.' });
                }
            }

            if (req.user) {
                const isAdminUser = req.user.app_metadata && req.user.app_metadata.role === 'admin';
                if (!isAdminUser && req.user.email && req.user.email.toLowerCase() !== ownerEmail) {
                    return res.status(403).json({ error: 'Anda hanya boleh membuat pesanan untuk email Anda sendiri.' });
                }
            }

            orderData.domain_name = domainName;
            orderData.owner_email = ownerEmail;

            console.log(`[API] Menerima pesanan baru untuk domain: ${orderData.domain_name} (by: ${req.user ? (req.user.email || req.user.id) : 'anonymous'})`);

            let customHtmlContent = '<!DOCTYPE html><html><head><title>Website Sedang Disiapkan</title></head><body style="text-align:center; padding:50px; font-family:sans-serif;"><h1>Website Anda Sedang Disiapkan</h1><p>Mohon tunggu beberapa saat hingga pesanan Anda selesai diproses.</p></body></html>';

            try {
                const masterHtml = resolveMasterTemplateHtml(orderData.template_id, 1);
                if (masterHtml) {
                    customHtmlContent = compileSiteHtml(masterHtml, {}, {
                        domain_name: orderData.domain_name,
                        business_name: orderData.business_name || orderData.sender_name || '',
                        address: orderData.address || '',
                        phone: orderData.phone || ''
                    });
                } else {
                    console.warn(`[API] Master template (${orderData.template_id}) tidak ditemukan, menggunakan fallback HTML.`);
                }
            } catch (err) {
                console.error('[API] Gagal mengompilasi file template lokal:', err.message);
            }

            const { data: existingProject } = await supabaseAdmin
                .from('projects')
                .select('id, status')
                .eq('domain_name', orderData.domain_name)
                .maybeSingle();

            if (existingProject && existingProject.id) {
                return res.status(409).json({
                    error: 'Domain sudah terdaftar',
                    details: `Domain "${orderData.domain_name}" sudah memiliki pesanan aktif. Hubungi admin jika Anda perlu memperbarui pesanan yang ada.`,
                    existing_status: existingProject.status
                });
            }

            const inferredExt = orderData.domain_ext || ('.' + domainName.split('.').slice(1).join('.'));
            let couponRecord = null;
            if (orderData.coupon_code && String(orderData.coupon_code).trim() !== '') {
                const couponCheck = await validateCouponFromDb(supabaseAdmin, orderData.coupon_code, {
                    domainExt: inferredExt,
                    durationYears: parseInt(orderData.duration_years, 10) || 1,
                    serviceTier: orderData.service_tier || 'diy'
                });
                if (!couponCheck.valid) {
                    return res.status(400).json({ error: couponCheck.reason || 'Kode kupon tidak valid.' });
                }
                couponRecord = couponCheck.couponRecord;
            }

            const verifiedPricing = calculateOrderTotal({
                domainExt: inferredExt,
                durationYears: parseInt(orderData.duration_years, 10) || 1,
                serviceTier: orderData.service_tier || 'diy',
                couponRecord
            });
            const baseAmount = verifiedPricing.amount;

            const deadlineHours = Math.min(Math.max(parseInt(process.env.MANUAL_TRANSFER_DEADLINE_HOURS || '48', 10) || 48, 1), 168);
            const paymentDeadlineIso = new Date(Date.now() + deadlineHours * 3600 * 1000).toISOString();
            const orderAccessToken = crypto.randomBytes(24).toString('hex');
            const orderAccessTokenHash = hashOrderAccessToken(orderAccessToken);
            const initialStatus = proofObjectKey ? 'payment_review' : 'awaiting_transfer';

            const triedAmounts = new Set();
            let usedAlloc = null;
            let resultProject = null;
            let lastInsertErr = null;

            for (let attempt = 0; attempt < 5; attempt++) {
                usedAlloc = await allocateUniqueCode(supabaseAdmin, {
                    baseAmount,
                    minFloor: verifiedPricing.minFloor,
                    excludeAmounts: triedAmounts
                });

                const insertPayload = {
                    domain_name: orderData.domain_name,
                    status: initialStatus,
                    payment_method: 'manual_transfer',
                    payment_amount: usedAlloc.expectedAmount,
                    unique_code: usedAlloc.uniqueCode,
                    expected_amount: usedAlloc.expectedAmount,
                    payment_deadline: paymentDeadlineIso,
                    order_access_token_hash: orderAccessTokenHash,
                    proof_object_key: proofObjectKey,
                    proof_image_url: null,
                    custom_html: customHtmlContent,
                    owner_email: orderData.owner_email,
                    template_id: orderData.template_id,
                    template_family: orderData.template_family,
                    business_name: orderData.business_name,
                    business_type: orderData.business_type,
                    address: orderData.address,
                    phone: orderData.phone,
                    sender_bank: orderData.sender_bank || '',
                    sender_name: orderData.sender_name || '',
                    service_tier: verifiedPricing.serviceTier,
                    coupon_code: verifiedPricing.couponCode,
                    discount_amount: verifiedPricing.couponDiscount,
                    consent_privacy_at: orderData.consent_privacy_at,
                    consent_terms_at: orderData.consent_terms_at,
                    consent_doc_version: orderData.consent_doc_version || 'v1.0-2026',
                    live_content: {
                        businessName: orderData.business_name,
                        email: orderData.owner_email,
                        whatsapp: orderData.phone,
                        paymentMethod: 'manual_transfer',
                        baseAmount,
                        uniqueCode: usedAlloc.uniqueCode,
                        expectedAmount: usedAlloc.expectedAmount,
                        amount: usedAlloc.expectedAmount,
                        paymentDeadline: paymentDeadlineIso,
                        orderAccessTokenHash,
                        proofObjectKey,
                        subtotalBeforeCoupon: verifiedPricing.subtotalBeforeCoupon,
                        serviceTier: verifiedPricing.serviceTier,
                        managedSetupFee: verifiedPricing.managedSetupFee,
                        couponCode: verifiedPricing.couponCode,
                        couponDiscount: verifiedPricing.couponDiscount,
                        affiliateCode: verifiedPricing.affiliateCode,
                        durationYears: verifiedPricing.durationYears,
                        domainExt: verifiedPricing.domainExt,
                        consentPrivacyAt: orderData.consent_privacy_at,
                        consentTermsAt: orderData.consent_terms_at,
                        consentDocVersion: orderData.consent_doc_version || 'v1.0-2026'
                    }
                };

                let { data: insertedData, error: insertErr } = await supabaseAdmin
                    .from('projects')
                    .insert([insertPayload])
                    .select();

                const isUniqueConflict = insertErr && (
                    insertErr.code === '23505' ||
                    String(insertErr.message || '').includes('uq_projects_open_expected_amount') ||
                    String(insertErr.details || '').includes('uq_projects_open_expected_amount')
                );

                if (isUniqueConflict) {
                    triedAmounts.add(usedAlloc.expectedAmount);
                    lastInsertErr = insertErr;
                    continue;
                }

                // Fallback hanya jika kolom opsional migrasi 006/013/014 belum tersedia pada DB
                if (insertErr) {
                    const msgLower = String(insertErr.message || '').toLowerCase();
                    const optionalCols = [
                        'service_tier', 'coupon_code', 'discount_amount',
                        'consent_privacy_at', 'consent_terms_at', 'consent_doc_version',
                        'proof_image_url', 'payment_method', 'payment_amount',
                        'unique_code', 'expected_amount', 'payment_deadline',
                        'order_access_token_hash', 'proof_object_key'
                    ];
                    optionalCols.forEach(c => {
                        if (msgLower.includes(c) || insertErr.code === '42703' || insertErr.code === 'PGRST204') {
                            delete insertPayload[c];
                        }
                    });
                    const retryRes = await supabaseAdmin
                        .from('projects')
                        .insert([insertPayload])
                        .select();
                    insertedData = retryRes.data;
                    insertErr = retryRes.error;
                }

                if (insertErr) {
                    const retryConflict = insertErr.code === '23505' ||
                        String(insertErr.message || '').includes('uq_projects_open_expected_amount');
                    if (retryConflict) {
                        triedAmounts.add(usedAlloc.expectedAmount);
                        lastInsertErr = insertErr;
                        continue;
                    }
                    lastInsertErr = insertErr;
                    break;
                }

                resultProject = insertedData && insertedData[0];
                lastInsertErr = null;
                break;
            }

            if (lastInsertErr || !resultProject) {
                console.error('[API] Supabase Insert Error:', lastInsertErr);
                return res.status(500).json({
                    error: (lastInsertErr && lastInsertErr.message) || 'Gagal mengalokasikan tagihan unik pesanan.',
                    details: 'Gagal memasukkan data ke tabel projects.'
                });
            }

            sendOrderConfirmationEmail({
                to: ownerEmail,
                customerName: orderData.business_name || orderData.sender_name || 'Pelanggan',
                domainName,
                templateName: orderData.template_id || 'Custom Website',
                totalPrice: usedAlloc.expectedAmount
            }).catch(e => console.error('[MAILER] Gagal kirim email customer:', e));

            sendAdminNewOrderAlert({
                adminEmail: process.env.ADMIN_ALERT_EMAIL || 'admin@webdagang.id',
                customerEmail: ownerEmail,
                customerName: orderData.business_name || orderData.sender_name || 'Pelanggan',
                domainName,
                totalPrice: usedAlloc.expectedAmount
            }).catch(e => console.error('[MAILER] Gagal kirim alert admin:', e));

            return res.status(201).json({
                success: true,
                message: 'Pesanan berhasil dibuat. Silakan transfer sesuai nominal persis.',
                project: resultProject,
                payment_instruction: {
                    order_id: resultProject.id || null,
                    domain_name: domainName,
                    status: initialStatus,
                    base_amount: baseAmount,
                    unique_code: usedAlloc.uniqueCode,
                    expected_amount: usedAlloc.expectedAmount,
                    payment_deadline: paymentDeadlineIso,
                    bank_accounts: getBankTransferAccounts(),
                    order_access_token: orderAccessToken
                }
            });
        } catch (err) {
            const status = err.statusCode || 500;
            console.error('[API] Checkout Error:', err);
            return res.status(status).json({ error: err.message || 'Internal Server Error' });
        }
    });

    const adminAuth = async (req, res, next) => {
        let token = null;
        const authHeader = req.headers['authorization'];
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        } else if (req.cookies && req.cookies.token) {
            token = req.cookies.token;
        }

        if (token) {
            try {
                const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
                if (!error && user) {
                    const { isAdmin } = require('../utils/roles');
                    if (isAdmin(user)) {
                        req.user = user;
                        return next();
                    }
                }
            } catch (e) {
                console.error('[Admin Auth] Token verification error:', e.message);
            }
        }

        return res.status(401).json({ error: 'Akses ditolak: Token otentikasi admin yang valid diperlukan.' });
    };

    function hasOrderAccess(req, project, explicitToken = null) {
        if (!project) return { authorized: false, status: 404, error: 'Pesanan tidak ditemukan.' };
        const { isAdmin } = require('../utils/roles');
        if (req.user && isAdmin(req.user)) return { authorized: true };
        if (
            req.user &&
            req.user.email &&
            project.owner_email &&
            req.user.email.toLowerCase() === project.owner_email.toLowerCase()
        ) {
            return { authorized: true };
        }

        const rawToken = explicitToken || req.query?.token || req.headers['x-order-token'] || null;
        if (rawToken) {
            const expectedHash = project.order_access_token_hash || project.live_content?.orderAccessTokenHash || '';
            if (verifyOrderAccessToken(String(rawToken).trim(), expectedHash)) {
                return { authorized: true };
            }
            return { authorized: false, status: 403, error: 'Token akses pesanan tidak valid.' };
        }

        if (req.user) {
            return { authorized: false, status: 403, error: 'Anda tidak memiliki akses ke pesanan ini.' };
        }
        return { authorized: false, status: 401, error: 'Token akses pesanan wajib disertakan.' };
    }

    // Endpoint Klien: Cek status & instruksi transfer (dengan order_access_token atau JWT pemilik)
    router.get('/:id/status', optionalAuth, async (req, res) => {
        try {
            const project = await findProjectByIdOrDomain(supabaseAdmin, req.params.id);
            if (!project) {
                return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
            }

            const access = hasOrderAccess(req, project);
            if (!access.authorized) {
                return res.status(access.status).json({ error: access.error });
            }

            const isPaid = PAID_OR_ACTIVE_STATUSES.includes(project.status);
            return res.status(200).json({
                success: true,
                id: project.id,
                domain_name: project.domain_name,
                status: project.status,
                is_paid: isPaid,
                base_amount: Number(project.live_content?.baseAmount || project.live_content?.amount || 0),
                unique_code: Number(project.unique_code ?? project.live_content?.uniqueCode ?? 0),
                expected_amount: Number(project.expected_amount || project.live_content?.expectedAmount || project.live_content?.amount || 0),
                payment_deadline: project.payment_deadline || project.live_content?.paymentDeadline || null,
                has_proof: Boolean(project.proof_object_key || project.live_content?.proofObjectKey),
                bank_accounts: getBankTransferAccounts()
            });
        } catch (err) {
            return res.status(500).json({ error: 'Gagal memeriksa status pesanan.' });
        }
    });

    // Endpoint Klien: Unggah bukti transfer opsional setelah order dibuat (Order-First Flow)
    router.post('/:id/proof', proofLimiter, optionalAuth, async (req, res) => {
        try {
            const project = await findProjectByIdOrDomain(supabaseAdmin, req.params.id);
            if (!project) {
                return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
            }

            const preToken = req.query?.token || req.headers['x-order-token'] || null;
            if (preToken || req.user) {
                const preAccess = hasOrderAccess(req, project, preToken);
                if (!preAccess.authorized) {
                    return res.status(preAccess.status).json({ error: preAccess.error });
                }
            } else {
                const ct = String(req.headers['content-type'] || '').toLowerCase();
                if (!ct.includes('multipart/form-data')) {
                    return res.status(401).json({ error: 'Token akses pesanan wajib disertakan.' });
                }
            }

            proofUpload.single('file')(req, res, async (err) => {
                if (err) {
                    return res.status(400).json({ error: err.message });
                }

                const access = hasOrderAccess(req, project, req.body?.order_access_token || preToken);
                if (!access.authorized) {
                    safeUnlink(req.file?.path);
                    return res.status(access.status).json({ error: access.error });
                }

                if (!req.file) {
                    return res.status(400).json({ error: 'File bukti pembayaran wajib dilampirkan.' });
                }

                try {
                    const stored = await processAndStoreProofImage(req, req.file.path);
                    const nextStatus = project.status === 'awaiting_transfer' ? 'payment_review' : project.status;

                    const updatePayload = {
                        proof_object_key: stored.proof_key,
                        status: nextStatus,
                        updated_at: new Date().toISOString(),
                        live_content: Object.assign({}, project.live_content || {}, {
                            proofObjectKey: stored.proof_key,
                            proofUploadedAt: new Date().toISOString()
                        })
                    };

                    if (req.body?.sender_bank) updatePayload.sender_bank = String(req.body.sender_bank).slice(0, 80);
                    if (req.body?.sender_name) updatePayload.sender_name = String(req.body.sender_name).slice(0, 120);

                    let { error: upErr } = await supabaseAdmin
                        .from('projects')
                        .update(updatePayload)
                        .eq('id', project.id);

                    if (upErr && (upErr.code === '42703' || String(upErr.message || '').includes('proof_object_key'))) {
                        delete updatePayload.proof_object_key;
                        const retry = await supabaseAdmin.from('projects').update(updatePayload).eq('id', project.id);
                        upErr = retry.error;
                    }

                    if (upErr) {
                        return res.status(500).json({ error: 'Gagal menyimpan referensi bukti pembayaran.' });
                    }

                    return res.status(200).json({
                        success: true,
                        status: nextStatus,
                        proof_key: stored.proof_key,
                        message: 'Bukti pembayaran berhasil diunggah dan masuk antrean peninjauan.'
                    });
                } catch (uploadErr) {
                    safeUnlink(req.file?.path);
                    const status = uploadErr.statusCode || 500;
                    return res.status(status).json({ error: uploadErr.message || 'Gagal memproses bukti pembayaran.' });
                }
            });
        } catch (outerErr) {
            return res.status(500).json({ error: 'Gagal memproses bukti pembayaran.' });
        }
    });

    // Endpoint Admin: Mengambil gambar bukti transfer secara privat lewat stream backend
    router.get('/admin/:id/proof', adminAuth, async (req, res) => {
        try {
            const project = await findProjectByIdOrDomain(supabaseAdmin, req.params.id);
            if (!project) {
                return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
            }

            const proofKey = project.proof_object_key || project.live_content?.proofObjectKey;
            if (!proofKey) {
                return res.status(404).json({ error: 'Bukti transfer belum tersedia di storage aman.' });
            }

            const buffer = await readProofObjectBuffer(proofKey);
            res.setHeader('Content-Type', 'image/webp');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Content-Disposition', 'inline');
            res.setHeader('Cache-Control', 'private, no-store');
            return res.status(200).send(buffer);
        } catch (err) {
            const status = err.statusCode || 500;
            return res.status(status).json({ error: err.message || 'Gagal memuat bukti pembayaran.' });
        }
    });

    // Endpoint Admin: Satu pintu resmi konfirmasi transfer manual (memicu provisioning penuh)
    router.post('/:id/confirm-transfer', adminAuth, async (req, res) => {
        try {
            const result = await markOrderPaid(supabaseAdmin, req.params.id, {
                source: 'admin_manual',
                reference: req.body?.reference || null,
                actorEmail: req.user?.email || 'admin',
                verifiedAmount: req.body?.verified_amount,
                originHeader: req.headers.origin
            });

            return res.status(200).json({
                success: true,
                ...result,
                message: result.alreadyPaid
                    ? 'Pesanan sudah berstatus lunas sebelumnya (idempoten).'
                    : 'Pembayaran transfer berhasil dikonfirmasi dan provisioning otomatis berjalan.'
            });
        } catch (err) {
            const status = err.statusCode || 500;
            return res.status(status).json({ error: err.message || 'Gagal mengonfirmasi transfer.' });
        }
    });

    // 2. Endpoint Admin: Menyetujui pesanan (menerima projectId ATAU domain_name)
    router.post('/approve', adminAuth, async (req, res) => {
        try {
            const { projectId, domain_name, custom_html, deploy_now = false } = req.body || {};
            const targetKey = projectId || domain_name;

            if (!targetKey) {
                return res.status(400).json({ error: 'projectId atau domain_name wajib diisi' });
            }

            const currentProject = await findProjectByIdOrDomain(supabaseAdmin, targetKey);
            const resolvedDomain = (currentProject && currentProject.domain_name) || domain_name;

            console.log(`[API] Admin menyetujui pesanan untuk target: ${resolvedDomain || targetKey}`);

            // Alur Concierge selesai setup -> siap deploy (tetap pertahankan expires_at awal)
            if (currentProject && currentProject.status === 'setup_concierge' && deploy_now === true) {
                const updatePayload = {
                    status: 'approved_for_deploy',
                    updated_at: new Date().toISOString()
                };
                const htmlToArchive = custom_html || currentProject.custom_html || '';
                if (custom_html !== undefined && custom_html !== null) {
                    updatePayload.custom_html = custom_html;
                }
                if (htmlToArchive && supabaseAdmin.storage && typeof supabaseAdmin.storage.from === 'function') {
                    const { storageUploaded, artifactPath } = await uploadSiteArtifactsToStorage(
                        supabaseAdmin,
                        currentProject,
                        htmlToArchive
                    );
                    if (storageUploaded) {
                        updatePayload.storage_artifact_path = artifactPath;
                    }
                }
                await supabaseAdmin.from('projects').update(updatePayload).eq('id', currentProject.id);
                return res.status(200).json({
                    success: true,
                    status: 'approved_for_deploy',
                    message: 'Setup Terima Beres selesai, situs masuk antrean deploy VPS.'
                });
            }

            // Jika tanpa custom_html override dan proyek ada, delegasikan ke satu pintu resmi markOrderPaid
            if (currentProject && (custom_html === undefined || custom_html === null)) {
                const settled = await markOrderPaid(supabaseAdmin, currentProject.id, {
                    source: 'admin_approve',
                    actorEmail: req.user?.email || 'admin',
                    originHeader: req.headers.origin
                });
                return res.status(200).json({
                    success: true,
                    status: settled.status,
                    message: settled.status === 'setup_concierge'
                        ? 'Pembayaran diverifikasi. Proyek masuk antrean Setup Terima Beres dan klien telah diundang ke portal.'
                        : 'Pesanan berhasil disetujui, akun diundang, dan siap di-deploy'
                });
            }

            const durationYears = parseInt(currentProject?.live_content?.durationYears, 10) || 1;
            const expiresAtIso = computeNewExpiryIso(currentProject?.expires_at || null, durationYears);
            const serviceTier = String(currentProject?.service_tier || currentProject?.live_content?.serviceTier || 'diy').toLowerCase().trim();
            const isInitialConciergeReview = serviceTier === 'managed_setup' &&
                (currentProject?.status === 'payment_review' || currentProject?.status === 'awaiting_transfer') &&
                deploy_now !== true;

            const nextStatus = isInitialConciergeReview ? 'setup_concierge' : 'approved_for_deploy';

            const couponCode = currentProject?.coupon_code || currentProject?.live_content?.couponCode || null;
            let couponRedeemedAt = currentProject?.live_content?.couponRedeemedAt || null;
            if (couponCode && !couponRedeemedAt) {
                const redeemRes = await redeemCouponOnSettlement(supabaseAdmin, couponCode);
                if (redeemRes.redeemed) {
                    couponRedeemedAt = new Date().toISOString();
                }
            }

            const updatePayload = {
                status: nextStatus,
                expires_at: expiresAtIso,
                updated_at: new Date().toISOString()
            };

            if (currentProject && currentProject.live_content) {
                updatePayload.live_content = Object.assign({}, currentProject.live_content, {
                    paymentStatus: 'paid',
                    serviceExpiresAt: expiresAtIso,
                    ...(couponRedeemedAt ? { couponRedeemedAt } : {})
                });
            }

            const htmlToArchive = custom_html || (currentProject && currentProject.custom_html) || '';
            if (custom_html !== undefined && custom_html !== null) {
                updatePayload.custom_html = custom_html;
            }

            if (htmlToArchive && supabaseAdmin.storage && typeof supabaseAdmin.storage.from === 'function') {
                const { storageUploaded, artifactPath } = await uploadSiteArtifactsToStorage(
                    supabaseAdmin,
                    currentProject || { domain_name: resolvedDomain },
                    htmlToArchive
                );
                if (storageUploaded) {
                    updatePayload.storage_artifact_path = artifactPath;
                }
            }

            const matchCol = currentProject ? 'id' : 'domain_name';
            const matchVal = currentProject ? currentProject.id : resolvedDomain;
            let { error } = await supabaseAdmin.from('projects')
                .update(updatePayload)
                .eq(matchCol, matchVal);

            if (error && String(error.message || '').includes('expires_at')) {
                delete updatePayload.expires_at;
                const retryRes = await supabaseAdmin.from('projects')
                    .update(updatePayload)
                    .eq(matchCol, matchVal);
                error = retryRes.error;
            }

            if (error) {
                console.error('[API] Supabase Update Error:', error);
                return res.status(500).json({ error: error.message, details: 'Gagal mengupdate status di Supabase.' });
            }

            if (currentProject) {
                await ensureCustomerPortalInvite(supabaseAdmin, currentProject, req.headers.origin);
                await ensureDomainProvisioned(supabaseAdmin, currentProject, durationYears, expiresAtIso);
            }

            return res.status(200).json({
                success: true,
                status: nextStatus,
                message: nextStatus === 'setup_concierge'
                    ? 'Pembayaran diverifikasi. Proyek masuk antrean Setup Terima Beres dan klien telah diundang ke portal.'
                    : 'Pesanan berhasil disetujui, akun diundang, dan siap di-deploy'
            });
        } catch (err) {
            console.error('[API] Approve Error:', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
    });

    // 3. Endpoint Admin: Update status pesanan (dilarang melunaskan order lewat endpoint ini)
    router.post('/update-status', adminAuth, async (req, res) => {
        try {
            const { projectId, domain_name, status } = req.body || {};

            if ((!projectId && !domain_name) || !status) {
                return res.status(400).json({ error: 'domain_name / projectId dan status wajib diisi' });
            }

            const allowedManualStatuses = new Set([
                'payment_rejected',
                'cancelled',
                'payment_expired',
                'suspended',
                'in_progress',
                'approved_for_deploy',
                'live_active'
            ]);

            if (status === 'paid' || !allowedManualStatuses.has(status)) {
                return res.status(400).json({
                    error: 'Gunakan endpoint /api/orders/:id/confirm-transfer atau /api/orders/approve untuk menandai pesanan lunas.'
                });
            }

            const existingProj = await findProjectByIdOrDomain(supabaseAdmin, projectId || domain_name);
            const unpaidStatuses = new Set(['awaiting_transfer', 'payment_review', 'pending_payment', 'pending', 'payment_expired']);
            if (existingProj && unpaidStatuses.has(existingProj.status) && ['in_progress', 'approved_for_deploy', 'live_active'].includes(status)) {
                return res.status(400).json({
                    error: 'Pesanan belum lunas. Gunakan endpoint /api/orders/:id/confirm-transfer untuk memverifikasi pembayaran terlebih dahulu.'
                });
            }

            const updateData = {
                status,
                updated_at: new Date().toISOString()
            };

            if (status === 'approved_for_deploy' && existingProj && existingProj.custom_html && supabaseAdmin.storage) {
                try {
                    const { storageUploaded, artifactPath } = await uploadSiteArtifactsToStorage(
                        supabaseAdmin,
                        existingProj,
                        existingProj.custom_html
                    );
                    if (storageUploaded) {
                        updateData.storage_artifact_path = artifactPath;
                    }
                } catch (syncErr) {
                    console.warn('[API] Non-fatal storage sync warning:', syncErr.message);
                }
            }

            const matchCol = existingProj ? 'id' : 'domain_name';
            const matchVal = existingProj ? existingProj.id : domain_name;
            const { error } = await supabaseAdmin.from('projects')
                .update(updateData)
                .eq(matchCol, matchVal);

            if (error) {
                return res.status(500).json({ error: error.message, details: 'Gagal mengupdate status di Supabase.' });
            }

            return res.status(200).json({ success: true, message: 'Status berhasil diupdate' });
        } catch (err) {
            console.error('[API] Update Status Error:', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
    });

    // Endpoint Admin: Antrean Mutasi Bank Belum Cocok / Ambigu (Moota)
    router.get('/admin/bank-mutations', adminAuth, async (req, res) => {
        try {
            const filterStatus = String(req.query?.status || 'open').trim();
            let query = supabaseAdmin
                .from('bank_mutations')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(100);

            if (filterStatus === 'open') {
                if (typeof query.in === 'function') query = query.in('match_status', ['unmatched', 'ambiguous']);
            } else if (filterStatus && filterStatus !== 'all') {
                query = query.eq('match_status', filterStatus);
            }

            const { data: mutations, error } = await query;
            if (error) {
                return res.status(200).json({ data: [], candidates: [] });
            }

            let candidateOrders = [];
            try {
                let cQ = supabaseAdmin
                    .from('projects')
                    .select('id, domain_name, owner_email, business_name, status, expected_amount, unique_code, live_content, created_at')
                    .order('created_at', { ascending: false })
                    .limit(100);
                if (typeof cQ.in === 'function') {
                    cQ = cQ.in('status', ['awaiting_transfer', 'payment_review', 'payment_expired']);
                }
                const { data: openProjs } = await cQ;
                candidateOrders = (openProjs || []).filter(p => ['awaiting_transfer', 'payment_review', 'payment_expired'].includes(p.status));
            } catch (_) {}

            return res.status(200).json({
                data: mutations || [],
                candidates: candidateOrders
            });
        } catch (err) {
            return res.status(500).json({ error: 'Gagal memuat antrean mutasi bank.' });
        }
    });

    // Endpoint Admin: Cocokkan Mutasi Bank ke Pesanan Secara Manual
    router.post('/admin/bank-mutations/:mutationId/match', adminAuth, async (req, res) => {
        try {
            const { mutationId } = req.params;
            const { projectId } = req.body || {};
            if (!projectId) {
                return res.status(400).json({ error: 'projectId tujuan wajib dipilih.' });
            }

            const { data: mutation, error: mutErr } = await supabaseAdmin
                .from('bank_mutations')
                .select('*')
                .eq('id', mutationId)
                .maybeSingle();

            if (mutErr || !mutation) {
                return res.status(404).json({ error: 'Data mutasi bank tidak ditemukan.' });
            }
            if (mutation.match_status === 'matched') {
                return res.status(409).json({ error: 'Mutasi bank ini sudah dicocokkan sebelumnya.' });
            }

            const settled = await markOrderPaid(supabaseAdmin, projectId, {
                source: 'moota_manual_match',
                reference: mutation.provider_mutation_id,
                actorEmail: req.user?.email || 'admin',
                verifiedAmount: mutation.amount,
                originHeader: req.headers.origin
            });

            await supabaseAdmin
                .from('bank_mutations')
                .update({
                    match_status: 'matched',
                    matched_project_id: projectId
                })
                .eq('id', mutationId);

            return res.status(200).json({
                success: true,
                ...settled,
                message: 'Mutasi berhasil dicocokkan dan pesanan telah diproses lunas.'
            });
        } catch (err) {
            const status = err.statusCode || 500;
            return res.status(status).json({ error: err.message || 'Gagal mencocokkan mutasi bank.' });
        }
    });

    // 4. Endpoint Admin: Mengambil semua pesanan dengan status aktivasi (bebas batas 50 user)
    router.get('/admin/all', adminAuth, async (req, res) => {
        try {
            const { data: projects, error } = await supabaseAdmin
                .from('projects')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) {
                return res.status(500).json({ error: error.message });
            }

            const userMap = await buildAuthUserMap(supabaseAdmin);

            const enrichedProjects = projects.map(p => {
                let activation_status = 'pending';
                if (p.auth_user_id) {
                    const u = userMap[p.auth_user_id];
                    if (u) {
                        if (u.is_suspended) activation_status = 'suspended';
                        else if (u.is_active) activation_status = 'active';
                        else activation_status = 'invited';
                    } else {
                        activation_status = 'invited';
                    }
                }
                return {
                    ...p,
                    activation_status
                };
            });

            return res.status(200).json({ data: enrichedProjects });
        } catch (err) {
            console.error('[API] Admin Get All Orders Error:', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
    });

    // 5. Endpoint Admin: Audit Trail Append-Only di Supabase
    router.get('/admin/audit-logs', adminAuth, async (req, res) => {
        try {
            const { data, error } = await supabaseAdmin
                .from('admin_audit_logs')
                .select('id, admin_email, action, detail, created_at')
                .order('created_at', { ascending: false })
                .limit(100);

            if (error) {
                return res.status(200).json({ data: [] });
            }
            return res.status(200).json({ data: data || [] });
        } catch (err) {
            return res.status(200).json({ data: [] });
        }
    });

    router.post('/admin/audit-logs', adminAuth, async (req, res) => {
        try {
            const { action, detail } = req.body || {};
            if (!action) {
                return res.status(400).json({ error: 'action wajib diisi' });
            }

            const row = {
                admin_email: req.user?.email || 'admin',
                action: String(action).slice(0, 160),
                detail: String(detail || '').slice(0, 500)
            };

            const { data, error } = await supabaseAdmin
                .from('admin_audit_logs')
                .insert([row])
                .select()
                .maybeSingle();

            if (error) {
                return res.status(200).json({ success: false, fallback: true });
            }

            return res.status(201).json({ success: true, log: data });
        } catch (err) {
            return res.status(200).json({ success: false, fallback: true });
        }
    });

    // 6. Endpoint Admin: Memicu eksekusi pengecekan pengingat pembayaran, expired deadline, & perpanjangan
    router.post('/cron/run-reminders', adminAuth, async (req, res) => {
        try {
            const {
                processPendingPaymentReminders,
                processDomainExpiryReminders,
                expireOverdueManualTransfers
            } = require('../services/reminder-scheduler');

            const expiryDeadlineResult = await expireOverdueManualTransfers(supabaseAdmin);
            const paymentResult = await processPendingPaymentReminders(supabaseAdmin);
            const expiryResult = await processDomainExpiryReminders(supabaseAdmin);

            return res.status(200).json({
                success: true,
                message: 'Eksekusi pengingat & kedaluwarsa pesanan selesai.',
                expiredDeadlines: expiryDeadlineResult,
                payments: paymentResult,
                expiries: expiryResult
            });
        } catch (cronErr) {
            console.error('[API] Run Reminders Error:', cronErr);
            return res.status(500).json({ error: cronErr.message });
        }
    });

    return router;
};
