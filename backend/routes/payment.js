// =========================================================================
// HATITIGA PAYMENT ROUTER (DYNAMIC QRIS, ZERO-TOUCH PROVISIONING & RENEWAL)
// =========================================================================

const express = require('express');
const paymentService = require('../services/payment/PaymentService');
const {
    calculateOrderTotal,
    calculateRenewalTotal,
    validateCouponFromDb,
    generateOrderId
} = require('../services/pricing-service');
const {
    resolveMasterTemplateHtml,
    provisionInitialPaidProject,
    provisionPaidRenewal
} = require('../services/provisioning-service');
const {
    isPlatformInternalDomain,
    markOrderPaid
} = require('../services/manual-transfer-service');
const { compileSiteHtml } = require('../utils/template-compiler');
const { isAdmin } = require('../utils/roles');
const rateLimit = require('express-rate-limit');

const qrisLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak permintaan pembayaran. Silakan tunggu 1 menit.' }
});

function isValidIsoTimestamp(val) {
    if (!val || typeof val !== 'string') return false;
    return !Number.isNaN(Date.parse(val));
}

module.exports = (supabaseAdmin) => {
    const router = express.Router();

    async function requireAuthenticatedUser(req, res, next) {
        let token = null;
        const authHeader = req.headers['authorization'];
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        } else if (req.cookies && req.cookies.token) {
            token = req.cookies.token;
        }
        if (!token) {
            return res.status(401).json({ error: 'Akses ditolak: Token otentikasi diperlukan.' });
        }
        try {
            const authClient = (supabaseAdmin && supabaseAdmin.auth) ? supabaseAdmin.auth : require('../utils/supabase').auth;
            const { data, error } = await authClient.getUser(token);
            if (error || !data || !data.user) {
                return res.status(401).json({ error: 'Token otentikasi tidak valid atau kadaluarsa.' });
            }
            req.user = data.user;
            return next();
        } catch (err) {
            return res.status(401).json({ error: 'Gagal memverifikasi sesi pengguna.' });
        }
    }

    /**
     * 1. POST /api/payment/create-qris
     * Endpoint utama pembuatan transaksi Dynamic QRIS pembelian baru.
     */
    router.post('/create-qris', qrisLimiter, async (req, res) => {
        try {
            const {
                domain_name,
                owner_email,
                customer_name,
                phone,
                duration_years = 1,
                domain_ext = '',
                template_id = 'agriorganic-landing',
                business_name = '',
                business_type = '',
                address = '',
                package_id = null,
                service_tier = 'diy',
                coupon_code = null,
                consent_privacy_at = null,
                consent_terms_at = null,
                consent_doc_version = 'v1.0-2026'
            } = req.body;

            if (!domain_name || !owner_email) {
                return res.status(400).json({ error: 'domain_name dan owner_email wajib diisi.' });
            }

            if (!isValidIsoTimestamp(consent_privacy_at) || !isValidIsoTimestamp(consent_terms_at)) {
                return res.status(400).json({
                    error: 'Persetujuan Syarat & Ketentuan serta Kebijakan Privasi (UU PDP) wajib dicentang sebelum menerbitkan QRIS.'
                });
            }

            const cleanDomain = String(domain_name).toLowerCase().trim();
            const domainRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;
            if (!domainRegex.test(cleanDomain) || isPlatformInternalDomain(cleanDomain)) {
                return res.status(400).json({ error: 'Format domain_name tidak valid atau merupakan domain internal platform.' });
            }

            const cleanEmail = String(owner_email).toLowerCase().trim();
            const cleanName = String(customer_name || business_name || 'Pelanggan HatiTiga').trim();
            const cleanPhone = String(phone || '081200000000').trim();
            const inferredExt = domain_ext || ('.' + cleanDomain.split('.').slice(1).join('.'));

            let couponRecord = null;
            if (coupon_code && String(coupon_code).trim() !== '') {
                const couponValidation = await validateCouponFromDb(supabaseAdmin, coupon_code, {
                    domainExt: inferredExt,
                    durationYears: parseInt(duration_years, 10) || 1,
                    packageId: package_id,
                    serviceTier: service_tier
                });
                if (!couponValidation.valid) {
                    return res.status(400).json({ error: couponValidation.reason || 'Kode kupon tidak valid.' });
                }
                couponRecord = couponValidation.couponRecord;
            }

            const verifiedPricing = calculateOrderTotal({
                domainExt: inferredExt,
                durationYears: parseInt(duration_years, 10) || 1,
                packageId: package_id,
                serviceTier: service_tier,
                couponRecord
            });

            const verifiedAmount = verifiedPricing.amount;
            console.log(`[PAYMENT API] Menghitung harga resmi: Rp ${verifiedAmount.toLocaleString('id-ID')} untuk ${cleanDomain} (${verifiedPricing.serviceTier})`);

            const { data: existingProject } = await supabaseAdmin
                .from('projects')
                .select('id, domain_name, status, payment_external_id, live_content')
                .eq('domain_name', cleanDomain)
                .maybeSingle();

            const activeStatuses = ['paid', 'setup', 'setup_concierge', 'approved_for_deploy', 'live_active'];
            if (existingProject && activeStatuses.includes(existingProject.status)) {
                return res.status(409).json({
                    error: 'Domain ini sudah aktif atau sudah dibayar.',
                    status: existingProject.status
                });
            }

            const orderId = generateOrderId('HTW');
            const tierLabel = verifiedPricing.serviceTier === 'managed_setup' ? 'Terima Beres' : 'Mandiri';

            const qrisResult = await paymentService.createDynamicQris({
                orderId,
                amount: verifiedAmount,
                customer: {
                    name: cleanName,
                    email: cleanEmail,
                    phone: cleanPhone
                },
                items: [{
                    id: `PKG-${verifiedPricing.durationYears}Y-${verifiedPricing.serviceTier.toUpperCase()}`,
                    price: verifiedAmount,
                    quantity: 1,
                    name: `Paket Website ${tierLabel} ${verifiedPricing.durationYears} Tahun (${cleanDomain})`
                }],
                expiryMinutes: 15
            });

            const liveContent = {
                orderId,
                customerName: cleanName,
                email: cleanEmail,
                whatsapp: cleanPhone,
                businessName: business_name || cleanName,
                durationYears: verifiedPricing.durationYears,
                domainExt: verifiedPricing.domainExt,
                serviceTier: verifiedPricing.serviceTier,
                managedSetupFee: verifiedPricing.managedSetupFee,
                couponCode: verifiedPricing.couponCode,
                couponDiscount: verifiedPricing.couponDiscount,
                affiliateCode: verifiedPricing.affiliateCode,
                subtotalBeforeCoupon: verifiedPricing.subtotalBeforeCoupon,
                amount: verifiedAmount,
                qrImageUrl: qrisResult.qrImageUrl,
                qrString: qrisResult.qrString,
                expiresAt: qrisResult.expiresAt,
                paymentProvider: qrisResult.provider,
                paymentStatus: 'pending_payment',
                consentPrivacyAt: consent_privacy_at,
                consentTermsAt: consent_terms_at,
                consentDocVersion: consent_doc_version || 'v1.0-2026'
            };

            if (existingProject) {
                const updatePayload = {
                    payment_external_id: orderId,
                    payment_invoice_url: qrisResult.qrImageUrl,
                    status: 'pending_payment',
                    service_tier: verifiedPricing.serviceTier,
                    coupon_code: verifiedPricing.couponCode,
                    discount_amount: verifiedPricing.couponDiscount,
                    consent_privacy_at,
                    consent_terms_at,
                    consent_doc_version: consent_doc_version || 'v1.0-2026',
                    live_content: liveContent,
                    updated_at: new Date().toISOString()
                };

                let { error: updateErr } = await supabaseAdmin
                    .from('projects')
                    .update(updatePayload)
                    .eq('id', existingProject.id);

                if (updateErr) {
                    delete updatePayload.service_tier;
                    delete updatePayload.coupon_code;
                    delete updatePayload.discount_amount;
                    delete updatePayload.consent_privacy_at;
                    delete updatePayload.consent_terms_at;
                    delete updatePayload.consent_doc_version;
                    const retryUpdate = await supabaseAdmin
                        .from('projects')
                        .update(updatePayload)
                        .eq('id', existingProject.id);
                    updateErr = retryUpdate.error;
                }

                if (updateErr) {
                    console.error('[PAYMENT API] Gagal update project:', updateErr);
                }
            } else {
                let initialHtml = '';
                try {
                    const masterHtml = resolveMasterTemplateHtml(template_id, 1);
                    if (masterHtml) {
                        initialHtml = compileSiteHtml(masterHtml, {}, {
                            domain_name: cleanDomain,
                            business_name: business_name || cleanName,
                            address: address || '',
                            phone: cleanPhone
                        });
                    }
                } catch (tplErr) {
                    console.warn('[PAYMENT API] Gagal memuat master template awal:', tplErr.message);
                }

                const insertPayload = {
                    domain_name: cleanDomain,
                    owner_email: cleanEmail,
                    template_id,
                    custom_html: initialHtml || undefined,
                    business_name: business_name || cleanName,
                    business_type: business_type || '',
                    address: address || '',
                    phone: cleanPhone,
                    payment_external_id: orderId,
                    payment_invoice_url: qrisResult.qrImageUrl,
                    status: 'pending_payment',
                    service_tier: verifiedPricing.serviceTier,
                    coupon_code: verifiedPricing.couponCode,
                    discount_amount: verifiedPricing.couponDiscount,
                    consent_privacy_at,
                    consent_terms_at,
                    consent_doc_version: consent_doc_version || 'v1.0-2026',
                    live_content: liveContent
                };

                let { error: insertErr } = await supabaseAdmin
                    .from('projects')
                    .insert([insertPayload]);

                if (insertErr) {
                    delete insertPayload.service_tier;
                    delete insertPayload.coupon_code;
                    delete insertPayload.discount_amount;
                    delete insertPayload.consent_privacy_at;
                    delete insertPayload.consent_terms_at;
                    delete insertPayload.consent_doc_version;
                    const retryInsert = await supabaseAdmin
                        .from('projects')
                        .insert([insertPayload]);
                    insertErr = retryInsert.error;
                }

                if (insertErr) {
                    console.error('[PAYMENT API] Gagal insert project:', insertErr);
                }
            }

            return res.status(200).json({
                success: true,
                order_id: orderId,
                amount: verifiedAmount,
                subtotal_before_coupon: verifiedPricing.subtotalBeforeCoupon,
                discount_amount: verifiedPricing.couponDiscount,
                coupon_code: verifiedPricing.couponCode,
                service_tier: verifiedPricing.serviceTier,
                formatted_amount: `Rp ${verifiedAmount.toLocaleString('id-ID')}`,
                currency: 'IDR',
                qr_image_url: qrisResult.qrImageUrl,
                qr_string: qrisResult.qrString,
                expires_at: qrisResult.expiresAt,
                provider: qrisResult.provider,
                is_mock: !!qrisResult.isMock
            });
        } catch (err) {
            console.error('[PAYMENT API] Error Create Dynamic QRIS:', err.message);
            return res.status(500).json({ error: 'Gagal menerbitkan QRIS dinamis: ' + err.message });
        }
    });

    /**
     * 1b. POST /api/payment/create-renewal-qris
     * Perpanjangan layanan tahunan mandiri (tanpa setup fee, tidak memutus status live_active).
     */
    router.post('/create-renewal-qris', qrisLimiter, requireAuthenticatedUser, async (req, res) => {
        try {
            const body = req.body || {};
            const targetProjectId = body.project_id || body.projectId;
            const rawDuration = body.duration_years !== undefined ? body.duration_years : body.durationYears;
            if (!targetProjectId) {
                return res.status(400).json({ error: 'project_id wajib diisi.' });
            }

            const { data: project, error: projErr } = await supabaseAdmin
                .from('projects')
                .select('*')
                .eq('id', targetProjectId)
                .maybeSingle();

            if (projErr || !project) {
                return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
            }

            const userIsAdmin = isAdmin(req.user);
            const isOwner = project.owner_email && req.user?.email &&
                project.owner_email.toLowerCase() === req.user.email.toLowerCase();

            if (!userIsAdmin && !isOwner) {
                return res.status(403).json({ error: 'Akses ditolak: Anda bukan pemilik situs ini.' });
            }

            const cleanDomain = String(project.domain_name || '').toLowerCase().trim();
            const domainExt = '.' + cleanDomain.split('.').slice(1).join('.');
            const renewalPricing = calculateRenewalTotal({
                domainExt,
                durationYears: parseInt(rawDuration, 10) || 1
            });

            const renewalOrderId = generateOrderId('REN');
            const qrisResult = await paymentService.createDynamicQris({
                orderId: renewalOrderId,
                amount: renewalPricing.amount,
                customer: {
                    name: project.business_name || 'Pelanggan HatiTiga',
                    email: project.owner_email,
                    phone: project.phone || '081200000000'
                },
                items: [{
                    id: `REN-${renewalPricing.durationYears}Y`,
                    price: renewalPricing.amount,
                    quantity: 1,
                    name: `Perpanjangan ${renewalPricing.durationYears} Tahun (${cleanDomain})`
                }],
                expiryMinutes: 15
            });

            const pendingRenewal = {
                orderId: renewalOrderId,
                amount: renewalPricing.amount,
                durationYears: renewalPricing.durationYears,
                domainExt: renewalPricing.domainExt,
                qrImageUrl: qrisResult.qrImageUrl,
                qrString: qrisResult.qrString,
                expiresAt: qrisResult.expiresAt,
                provider: qrisResult.provider,
                status: 'pending_payment',
                createdAt: new Date().toISOString()
            };

            const updatedLiveContent = Object.assign({}, project.live_content || {}, {
                pendingRenewal
            });

            await supabaseAdmin
                .from('projects')
                .update({
                    payment_external_id: renewalOrderId,
                    live_content: updatedLiveContent,
                    updated_at: new Date().toISOString()
                })
                .eq('id', project.id);

            return res.status(200).json({
                success: true,
                is_renewal: true,
                order_id: renewalOrderId,
                domain_name: cleanDomain,
                amount: renewalPricing.amount,
                formatted_amount: `Rp ${renewalPricing.amount.toLocaleString('id-ID')}`,
                duration_years: renewalPricing.durationYears,
                qr_image_url: qrisResult.qrImageUrl,
                qr_string: qrisResult.qrString,
                expires_at: qrisResult.expiresAt,
                provider: qrisResult.provider,
                is_mock: !!qrisResult.isMock
            });
        } catch (err) {
            console.error('[PAYMENT API] Error Create Renewal QRIS:', err.message);
            return res.status(500).json({ error: 'Gagal membuat tagihan perpanjangan: ' + err.message });
        }
    });

    /**
     * 2. POST /api/payment/midtrans-webhook (dan alias /webhook)
     */
    async function handlePaymentWebhook(req, res) {
        try {
            const payload = req.body;
            const headers = req.headers;

            console.log(`[PAYMENT WEBHOOK] Menerima notifikasi untuk Order: ${payload.order_id || payload.external_id}`);

            const isSignatureValid = paymentService.verifyWebhookSignature(payload, headers);
            if (!isSignatureValid) {
                console.warn('[PAYMENT WEBHOOK] DITOLAK: Signature tidak valid!');
                return res.status(403).json({ error: 'Invalid Webhook Signature' });
            }

            const parsed = paymentService.parseWebhookPayload(payload, headers);
            console.log(`[PAYMENT WEBHOOK] Status Transaksi ${parsed.orderId}: ${parsed.status} (Raw: ${parsed.rawStatus})`);

            const { data: project, error: findErr } = await supabaseAdmin
                .from('projects')
                .select('*')
                .eq('payment_external_id', parsed.orderId)
                .maybeSingle();

            if (findErr || !project) {
                console.warn(`[PAYMENT WEBHOOK] Proyek dengan ID transaksi ${parsed.orderId} tidak ditemukan.`);
                return res.status(200).json({ success: true, message: 'Transaction acknowledged (no matching project)' });
            }

            if (parsed.status === 'REFUNDED') {
                await supabaseAdmin
                    .from('projects')
                    .update({
                        status: 'payment_disputed',
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', project.id);
                console.warn(`[PAYMENT WEBHOOK] Order ${parsed.orderId} berstatus REFUND/CHARGEBACK! Proyek ditandai payment_disputed.`);
                return res.status(200).json({ success: true, status: 'payment_disputed' });
            }

            const isRenewalOrder = String(parsed.orderId || '').startsWith('REN-') ||
                (project.live_content?.pendingRenewal?.orderId === parsed.orderId);

            if (isRenewalOrder) {
                const pendingRenewal = project.live_content?.pendingRenewal || {};
                if (pendingRenewal.status === 'paid') {
                    return res.status(200).json({ success: true, message: 'Renewal already processed (idempotent)' });
                }
                if (parsed.status === 'PAID') {
                    const expectedRenewalAmount = Number(pendingRenewal.amount || 0);
                    if (expectedRenewalAmount > 0 && Math.round(Number(parsed.amount || 0)) < Math.round(expectedRenewalAmount)) {
                        return res.status(400).json({ error: 'Gross amount mismatch' });
                    }
                    const renResult = await provisionPaidRenewal(supabaseAdmin, project, pendingRenewal, {
                        paidAt: parsed.paidAt,
                        transactionId: parsed.transactionId,
                        verifiedAmount: parsed.amount
                    });
                    return res.status(200).json({ success: true, is_renewal: true, expires_at: renResult.expiresAt });
                }
                return res.status(200).json({ success: true });
            }

            const alreadyProcessedStatuses = ['paid', 'setup', 'setup_concierge', 'approved_for_deploy', 'live_active'];
            if (alreadyProcessedStatuses.includes(project.status)) {
                console.log(`[PAYMENT WEBHOOK] Proyek ${project.domain_name} sudah berstatus '${project.status}'. Skip idempotency.`);
                return res.status(200).json({ success: true, message: 'Already processed (idempotent)' });
            }

            if (parsed.status === 'PAID') {
                const expectedAmount = Number(project.live_content?.amount || 0);
                if (expectedAmount > 0 && Math.round(Number(parsed.amount || 0)) < Math.round(expectedAmount)) {
                    console.error(`[PAYMENT WEBHOOK] Gross amount mismatch untuk ${parsed.orderId}: diterima Rp ${parsed.amount}, seharusnya Rp ${expectedAmount}`);
                    return res.status(400).json({ error: 'Gross amount mismatch' });
                }

                const provResult = await markOrderPaid(supabaseAdmin, project.id, {
                    source: 'qris_webhook',
                    reference: parsed.transactionId || parsed.orderId,
                    actorEmail: 'system:qris-webhook',
                    verifiedAmount: parsed.amount,
                    originHeader: req.headers.origin,
                    sendNotifications: true
                });

                console.log(`[PAYMENT WEBHOOK] Order ${parsed.orderId} LUNAS -> status=${provResult.status}, invited=${provResult.invited}, domain=${provResult.domainRegistered}`);

            } else if (parsed.status === 'EXPIRED') {
                await supabaseAdmin
                    .from('projects')
                    .update({
                        status: 'payment_expired',
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', project.id);
            } else if (parsed.status === 'FAILED') {
                await supabaseAdmin
                    .from('projects')
                    .update({
                        status: 'payment_failed',
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', project.id);
            }

            return res.status(200).json({ success: true });
        } catch (err) {
            console.error('[PAYMENT WEBHOOK] Exception:', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
    }

    router.post('/midtrans-webhook', handlePaymentWebhook);
    router.post('/webhook', handlePaymentWebhook);

    /**
     * 3. GET /api/payment/status/:orderId
     */
    router.get('/status/:orderId', async (req, res) => {
        try {
            const { orderId } = req.params;

            const { data: project } = await supabaseAdmin
                .from('projects')
                .select('*')
                .eq('payment_external_id', orderId)
                .maybeSingle();

            if (!project) {
                return res.status(404).json({ error: 'Order tidak ditemukan' });
            }

            const isRenewalOrder = String(orderId || '').startsWith('REN-') ||
                (project.live_content?.pendingRenewal?.orderId === orderId);

            if (isRenewalOrder) {
                const pendingRenewal = project.live_content?.pendingRenewal || {};
                let isRenewalPaid = pendingRenewal.status === 'paid';
                let serviceExpiresAt = project.expires_at || project.live_content?.serviceExpiresAt || null;

                if (!isRenewalPaid) {
                    try {
                        const gwStatus = await paymentService.checkTransactionStatus(orderId);
                        if (gwStatus && gwStatus.status === 'PAID') {
                            const renRes = await provisionPaidRenewal(supabaseAdmin, project, pendingRenewal, {
                                paidAt: new Date().toISOString(),
                                verifiedAmount: pendingRenewal.amount
                            });
                            isRenewalPaid = true;
                            serviceExpiresAt = renRes.expiresAt;
                        }
                    } catch (_) {}
                }

                return res.status(200).json({
                    success: true,
                    is_renewal: true,
                    order_id: orderId,
                    status: isRenewalPaid ? 'paid' : (pendingRenewal.status || 'pending_payment'),
                    is_paid: isRenewalPaid,
                    domain_name: project.domain_name,
                    service_expires_at: serviceExpiresAt,
                    amount: pendingRenewal.amount || null
                });
            }

            let currentStatus = project.status;
            let isPaid = ['paid', 'setup', 'setup_concierge', 'approved_for_deploy', 'live_active'].includes(currentStatus);

            if (!isPaid && currentStatus === 'pending_payment') {
                try {
                    const gwStatus = await paymentService.checkTransactionStatus(orderId);
                    if (gwStatus && gwStatus.status === 'PAID') {
                        const provRes = await markOrderPaid(supabaseAdmin, project.id, {
                            source: 'qris_status_poll',
                            reference: orderId,
                            actorEmail: 'system:qris-status-poll',
                            verifiedAmount: project.live_content?.amount,
                            originHeader: req.headers.origin
                        });
                        currentStatus = provRes.status;
                        isPaid = true;
                    } else if (gwStatus && gwStatus.status === 'EXPIRED') {
                        await supabaseAdmin
                            .from('projects')
                            .update({ status: 'payment_expired' })
                            .eq('id', project.id);
                        currentStatus = 'payment_expired';
                    }
                } catch (_) {
                    // Use local DB status if gateway status check fails
                }
            }

            return res.status(200).json({
                success: true,
                order_id: orderId,
                status: currentStatus,
                is_paid: isPaid,
                service_tier: project.service_tier || project.live_content?.serviceTier || 'diy',
                domain_name: project.domain_name,
                expires_at: project.live_content?.expiresAt || null,
                service_expires_at: project.expires_at || project.live_content?.serviceExpiresAt || null,
                amount: project.live_content?.amount || null
            });
        } catch (err) {
            console.error('[PAYMENT STATUS API] Error:', err.message);
            return res.status(500).json({ error: 'Gagal memeriksa status pembayaran' });
        }
    });

    /**
     * 4. POST /api/payment/simulate-sandbox-pay
     */
    router.post('/simulate-sandbox-pay', async (req, res) => {
        try {
            const { order_id } = req.body;
            if (!order_id) {
                return res.status(400).json({ error: 'order_id wajib diisi' });
            }

            const allowDemoPay = process.env.ALLOW_DEMO_PAYMENT === 'true' && process.env.MIDTRANS_IS_PRODUCTION !== 'true';
            if ((process.env.NODE_ENV === 'production' && !allowDemoPay) || process.env.MIDTRANS_IS_PRODUCTION === 'true') {
                return res.status(403).json({ error: 'Simulator dinonaktifkan di mode Production' });
            }

            console.log(`[PAYMENT SIMULATOR] Mensimulasikan pembayaran berhasil untuk Order: ${order_id}`);
            paymentService.simulateSandboxSuccess(order_id);

            const { data: existingProject } = await supabaseAdmin
                .from('projects')
                .select('*')
                .eq('payment_external_id', order_id)
                .maybeSingle();

            if (existingProject) {
                const isRenewalOrder = String(order_id || '').startsWith('REN-') ||
                    (existingProject.live_content?.pendingRenewal?.orderId === order_id);

                if (isRenewalOrder) {
                    const renRes = await provisionPaidRenewal(
                        supabaseAdmin,
                        existingProject,
                        existingProject.live_content?.pendingRenewal || {},
                        { paidAt: new Date().toISOString() }
                    );
                    return res.status(200).json({
                        success: true,
                        is_renewal: true,
                        message: `Simulasi perpanjangan untuk ${order_id} berhasil!`,
                        expires_at: renRes.expiresAt
                    });
                }

                const provRes = await provisionInitialPaidProject(supabaseAdmin, existingProject, {
                    paidAt: new Date().toISOString(),
                    verifiedAmount: existingProject.live_content?.amount,
                    originHeader: req.headers.origin,
                    autoQueueDeploy: true
                });

                return res.status(200).json({
                    success: true,
                    message: `Simulasi pembayaran untuk ${order_id} berhasil! Status sekarang: ${provRes.status}.`,
                    status: provRes.status
                });
            }

            const { data: project, error: updateErr } = await supabaseAdmin
                .from('projects')
                .update({
                    status: 'paid',
                    updated_at: new Date().toISOString()
                })
                .eq('payment_external_id', order_id)
                .select()
                .maybeSingle();

            if (updateErr) {
                return res.status(500).json({ error: 'Gagal update database', details: updateErr.message });
            }

            return res.status(200).json({
                success: true,
                message: `Simulasi pembayaran untuk ${order_id} berhasil! Status sekarang: paid.`,
                project
            });
        } catch (err) {
            console.error('[PAYMENT SIMULATOR] Error:', err);
            return res.status(500).json({ error: err.message });
        }
    });

    /**
     * 5. POST /api/payment/create-invoice (Admin-only, server-calculated pricing)
     */
    router.post('/create-invoice', requireAuthenticatedUser, async (req, res) => {
        try {
            if (!isAdmin(req.user)) {
                return res.status(403).json({ error: 'Endpoint pembuatan invoice manual hanya untuk Administrator.' });
            }
            const { order_id, domain_name = 'website.com', email, name, duration_years = 1, service_tier = 'diy' } = req.body || {};
            const cleanDomain = String(domain_name).toLowerCase().trim();
            const inferredExt = '.' + cleanDomain.split('.').slice(1).join('.');
            const pricing = calculateOrderTotal({
                domainExt: inferredExt,
                durationYears: parseInt(duration_years, 10) || 1,
                serviceTier: service_tier
            });

            const qrisRes = await paymentService.createDynamicQris({
                orderId: order_id || generateOrderId('HTW'),
                amount: pricing.amount,
                customer: { name, email },
                items: [{ id: 'SVC-1', price: pricing.amount, quantity: 1, name: `Website ${cleanDomain}` }]
            });

            return res.status(200).json({
                success: true,
                amount: pricing.amount,
                invoice_url: qrisRes.qrImageUrl,
                invoice_id: qrisRes.transactionId,
                qr_string: qrisRes.qrString
            });
        } catch (err) {
            return res.status(500).json({ error: err.message });
        }
    });

    return router;
};
