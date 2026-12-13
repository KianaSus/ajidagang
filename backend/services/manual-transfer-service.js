// =========================================================================
// HATITIGA MANUAL TRANSFER & UNIFIED SETTLEMENT SERVICE
// =========================================================================

const crypto = require('crypto');
const { provisionInitialPaidProject } = require('./provisioning-service');
const { sendOrderConfirmationEmail, sendAdminNewOrderAlert } = require('../utils/mailer');

const PAID_OR_ACTIVE_STATUSES = [
    'paid',
    'setup',
    'setup_concierge',
    'approved_for_deploy',
    'live_active'
];

function getBankTransferAccounts() {
    const rawJson = (process.env.BANK_TRANSFER_ACCOUNTS || '').trim();
    if (rawJson) {
        try {
            const parsed = JSON.parse(rawJson);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed
                    .filter(a => a && a.bank && a.number)
                    .map(a => ({
                        bank: String(a.bank).slice(0, 40),
                        number: String(a.number).slice(0, 40),
                        holder: String(a.holder || 'HatiTiga Web Solutions').slice(0, 120)
                    }));
            }
        } catch (err) {
            console.warn('[MANUAL TRANSFER] Format JSON BANK_TRANSFER_ACCOUNTS tidak valid:', err.message);
        }
    }

    const fallbackBank = process.env.BANK_TRANSFER_BANK || 'BCA';
    const fallbackNum = process.env.BANK_TRANSFER_NUMBER || 'Hubungi Admin (Belum dikonfigurasi)';
    const fallbackHolder = process.env.BANK_TRANSFER_HOLDER || 'PT HatiTiga Web Solutions';
    return [{ bank: fallbackBank, number: fallbackNum, holder: fallbackHolder }];
}

function isPlatformInternalDomain(domainName) {
    const clean = String(domainName || '').toLowerCase().trim();
    const blockedExact = new Set(['webdagang.id', 'webdagang.my.id', 'hatitiga.com', 'localhost']);
    if (blockedExact.has(clean)) return true;
    return (
        clean.endsWith('.webdagang.id') ||
        clean.endsWith('.webdagang.my.id') ||
        clean.endsWith('.hatitiga.com')
    );
}

function hashOrderAccessToken(rawToken) {
    return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

function verifyOrderAccessToken(rawToken, expectedHash) {
    if (!rawToken || !expectedHash || typeof rawToken !== 'string' || typeof expectedHash !== 'string') {
        return false;
    }
    const candidateHash = hashOrderAccessToken(rawToken);
    const a = Buffer.from(candidateHash, 'utf8');
    const b = Buffer.from(expectedHash, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

async function findProjectByIdOrDomain(supabaseAdmin, projectIdOrDomain) {
    if (!supabaseAdmin || !projectIdOrDomain) return null;
    const key = String(projectIdOrDomain).trim();

    if (!key.includes('.')) {
        const { data, error } = await supabaseAdmin
            .from('projects')
            .select('*')
            .eq('id', key)
            .maybeSingle();
        if (!error && data) return data;
    }

    const { data: byDomain } = await supabaseAdmin
        .from('projects')
        .select('*')
        .eq('domain_name', key.toLowerCase())
        .maybeSingle();
    if (byDomain) return byDomain;

    if (key.includes('.')) {
        const { data: byIdFallback } = await supabaseAdmin
            .from('projects')
            .select('*')
            .eq('id', key)
            .maybeSingle();
        if (byIdFallback) return byIdFallback;
    }

    return null;
}

/**
 * Satu pintu resmi "tandai lunas" yang dipakai bersama oleh:
 * - Webhook QRIS Midtrans/Xendit
 * - Webhook mutasi Moota & pencocokan manual mutasi bank
 * - Konfirmasi transfer manual Admin & /api/orders/approve
 */
async function markOrderPaid(supabaseAdmin, projectIdOrDomain, options = {}) {
    const {
        source = 'admin_manual',
        reference = null,
        actorEmail = 'system',
        verifiedAmount = null,
        originHeader = '',
        sendNotifications = true
    } = options;

    const project = await findProjectByIdOrDomain(supabaseAdmin, projectIdOrDomain);
    if (!project) {
        throw Object.assign(new Error('Proyek / pesanan tidak ditemukan.'), { statusCode: 404 });
    }

    if (PAID_OR_ACTIVE_STATUSES.includes(project.status)) {
        return {
            alreadyPaid: true,
            status: project.status,
            project
        };
    }

    const effectiveAmount = verifiedAmount !== null && verifiedAmount !== undefined
        ? Number(verifiedAmount)
        : Number(project.expected_amount || project.live_content?.expectedAmount || project.live_content?.amount || 0);

    const provResult = await provisionInitialPaidProject(supabaseAdmin, project, {
        paidAt: new Date().toISOString(),
        transactionId: reference || project.payment_external_id || null,
        verifiedAmount: effectiveAmount || undefined,
        originHeader,
        autoQueueDeploy: true
    });

    // Catat metadata pelunasan (schema-resilient: fallback jika kolom paid_via belum bermigrasi)
    try {
        const paidMetaUpdate = {
            paid_via: String(source).slice(0, 60),
            paid_reference: reference ? String(reference).slice(0, 120) : null,
            updated_at: new Date().toISOString()
        };
        const { error: metaErr } = await supabaseAdmin
            .from('projects')
            .update(paidMetaUpdate)
            .eq('id', project.id);
        if (metaErr && String(metaErr.message || '').includes('paid_via')) {
            // Kolom opsional belum ditambahkan pada DB lama -> lanjut tanpa fatal error
        }
    } catch (_) {}

    // Append-only audit log
    try {
        await supabaseAdmin
            .from('admin_audit_logs')
            .insert([{
                admin_email: String(actorEmail || 'system').slice(0, 160),
                action: 'ORDER_MARKED_PAID',
                detail: `[${source}] ${project.domain_name} -> ${provResult.status} (Rp ${Number(effectiveAmount || 0).toLocaleString('id-ID')}${reference ? ', Ref: ' + reference : ''})`.slice(0, 500)
            }]);
    } catch (_) {}

    if (sendNotifications && project.owner_email) {
        sendOrderConfirmationEmail({
            to: project.owner_email,
            customerName: project.business_name || project.sender_name || 'Pelanggan HatiTiga',
            domainName: project.domain_name,
            templateName: project.template_id || 'Website Bisnis',
            totalPrice: effectiveAmount
        }).catch(() => {});

        sendAdminNewOrderAlert({
            adminEmail: process.env.ADMIN_ALERT_EMAIL || 'admin@webdagang.id',
            customerEmail: project.owner_email,
            customerName: project.business_name || project.sender_name || 'Pelanggan HatiTiga',
            domainName: project.domain_name,
            totalPrice: effectiveAmount
        }).catch(() => {});
    }

    return {
        alreadyPaid: false,
        status: provResult.status,
        serviceTier: provResult.serviceTier,
        expiresAt: provResult.expiresAt,
        invited: provResult.invited,
        domainRegistered: provResult.domainRegistered
    };
}

module.exports = {
    PAID_OR_ACTIVE_STATUSES,
    getBankTransferAccounts,
    isPlatformInternalDomain,
    hashOrderAccessToken,
    verifyOrderAccessToken,
    findProjectByIdOrDomain,
    markOrderPaid
};

