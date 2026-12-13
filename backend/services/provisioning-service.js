const fs = require('fs');
const path = require('path');
const domainService = require('./domain/DomainService');
const { compileSiteHtml } = require('../utils/template-compiler');
const { findAuthUserByEmail } = require('../utils/auth-lookup');
const { redeemCouponOnSettlement } = require('./pricing-service');

const TEMPLATE_DIR_MAP = {
    'lokal-onlineshop': 'lokalonlineshop',
    'lokalonlineshop': 'lokalonlineshop',
    'tpl_lokalshop': 'lokalonlineshop',
    'agriorganic-landing': 'agriorganic',
    'agri-organic-supply': 'agriorganic',
    'agriorganic': 'agriorganic',
    'tpl_agriorganic': 'agriorganic',
    'brew-haven': 'brewhaven',
    'brew-haven-coffee': 'brewhaven',
    'brewhaven': 'brewhaven',
    'brew_haven': 'brewhaven',
    'tpl_brewhaven': 'brewhaven',
    'corptrust-profile': 'corptrust',
    'corptrust': 'corptrust',
    'tpl_corptrust': 'corptrust',
    'globaltrade-export': 'globaltrade',
    'export-global-trade': 'globaltrade',
    'globaltrade': 'globaltrade',
    'tpl_globaltrade': 'globaltrade'
};

function resolveMasterTemplateHtml(templateId, version = 1) {
    const cleanId = (templateId || 'lokalonlineshop').trim();
    const dirName = TEMPLATE_DIR_MAP[cleanId] || cleanId || 'lokalonlineshop';
    const versionFileName = `v${version || 1}.html`;

    const candidates = [
        path.join(process.cwd(), 'templates', dirName, versionFileName),
        path.join(__dirname, '../../templates', dirName, versionFileName),
        path.join('/app/templates', dirName, versionFileName),
        path.join(process.cwd(), 'templates/lokalonlineshop/v1.html'),
        path.join(__dirname, '../../templates/lokalonlineshop/v1.html'),
        path.join('/app/templates/lokalonlineshop/v1.html')
    ];

    for (const candidate of candidates) {
        if (candidate && fs.existsSync(candidate)) {
            return fs.readFileSync(candidate, 'utf-8');
        }
    }
    return null;
}

function getSafePortalRedirectUrl(originHeader) {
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
        || 'https://webdagang.id';
    const safeBase = allowed.includes(origin) ? origin : defaultHost.replace(/\/+$/, '');
    return `${safeBase}/set-password.html`;
}

function computeNewExpiryIso(baseDateInput, durationYears = 1) {
    const years = Math.min(Math.max(parseInt(durationYears, 10) || 1, 1), 5);
    const now = new Date();
    let start = now;
    if (baseDateInput) {
        const parsed = new Date(baseDateInput);
        if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > now.getTime()) {
            start = new Date(parsed.getTime());
        }
    }
    const target = new Date(start.getTime());
    target.setFullYear(target.getFullYear() + years);
    return target.toISOString();
}

async function ensureCustomerPortalInvite(supabaseAdmin, project, originHeader = '') {
    if (!project || !project.owner_email) return { invited: false, reason: 'missing_email' };
    if (project.auth_user_id) return { invited: true, alreadyLinked: true, authUserId: project.auth_user_id };
    if (!supabaseAdmin || !supabaseAdmin.auth || !supabaseAdmin.auth.admin) {
        return { invited: false, skipped: true, reason: 'auth_admin_unavailable' };
    }

    const email = String(project.owner_email).toLowerCase().trim();
    const redirectUrl = getSafePortalRedirectUrl(originHeader);
    const nowIso = new Date().toISOString();

    try {
        let authUserId = null;

        const existing = await findAuthUserByEmail(supabaseAdmin, email);
        if (existing && existing.id) {
            authUserId = existing.id;
            if (!existing.email_confirmed_at && !existing.banned_until && typeof supabaseAdmin.auth.admin.inviteUserByEmail === 'function') {
                await supabaseAdmin.auth.admin.inviteUserByEmail(email, { redirectTo: redirectUrl }).catch(() => {});
            }
        }

        if (!authUserId && typeof supabaseAdmin.auth.admin.inviteUserByEmail === 'function') {
            const { data: newInvite, error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
                redirectTo: redirectUrl
            });
            if (!inviteErr && newInvite && newInvite.user) {
                authUserId = newInvite.user.id;
            } else if (inviteErr) {
                console.warn(`[PROVISIONING] Gagal auto-invite ${email}:`, inviteErr.message);
                return { invited: false, error: inviteErr.message };
            }
        }

        if (authUserId) {
            await supabaseAdmin
                .from('projects')
                .update({
                    auth_user_id: authUserId,
                    invited_at: nowIso
                })
                .eq('id', project.id);
            return { invited: true, authUserId };
        }
    } catch (err) {
        console.warn('[PROVISIONING] Non-fatal invite warning:', err.message);
    }
    return { invited: false };
}

async function ensureDomainProvisioned(supabaseAdmin, project, durationYears = 1, expiresAtIso = null) {
    if (!project || !project.domain_name) return { registered: false };
    const cleanDomain = String(project.domain_name).toLowerCase().trim();
    const years = Math.min(Math.max(parseInt(durationYears, 10) || 1, 1), 5);
    const idempotencyKey = `DOM-${project.payment_external_id || project.id}`;
    const registrant = {
        name: project.live_content?.customerName || project.business_name || 'Pelanggan Webdagang',
        email: project.owner_email || '',
        phone: project.phone || project.live_content?.whatsapp || '',
        address: project.address || 'Indonesia'
    };

    let regRes = null;
    let dnsRecords = [];
    let lastError = null;

    try {
        regRes = await domainService.registerDomain({
            domainName: cleanDomain,
            durationYears: years,
            registrant,
            nameservers: ['ns1.webdagang.id', 'ns2.webdagang.id'],
            idempotencyKey
        });

        if (regRes && regRes.success) {
            const vpsIp = (process.env.VPS_PUBLIC_IP || '').trim();
            if (vpsIp) {
                const dnsRes = await domainService.setDnsRecords(cleanDomain, [
                    { type: 'A', name: '@', content: vpsIp },
                    { type: 'CNAME', name: 'www', content: cleanDomain }
                ]);
                if (dnsRes && Array.isArray(dnsRes.records)) {
                    dnsRecords = dnsRes.records;
                }
            }
        } else if (regRes && regRes.error) {
            lastError = regRes.error;
        }
    } catch (domErr) {
        lastError = domErr.message;
        console.warn(`[PROVISIONING] Registrasi domain otomatis gagal untuk ${cleanDomain}:`, domErr.message);
    }

    if (supabaseAdmin && typeof supabaseAdmin.from === 'function' && project.id) {
        try {
            const source = cleanDomain.endsWith('.webdagang.id') || cleanDomain.endsWith('.webdagang.my.id')
                ? 'free_subdomain'
                : 'bought_through_us';
            const domainRow = {
                project_id: project.id,
                domain_name: cleanDomain,
                source,
                status: regRes && regRes.success ? (dnsRecords.length > 0 ? 'ssl_pending' : 'dns_pending') : 'pending_approval',
                registrar_name: domainService.getActiveProviderName() || 'mock',
                registrar_order_id: regRes?.orderId || null,
                registrant_contact: registrant,
                dns_records: dnsRecords,
                ssl_status: 'pending',
                idempotency_key: idempotencyKey,
                expires_at: expiresAtIso || computeNewExpiryIso(null, years),
                last_error: lastError,
                updated_at: new Date().toISOString()
            };

            const existingRes = await supabaseAdmin
                .from('domains')
                .select('id, project_id')
                .eq('domain_name', cleanDomain)
                .maybeSingle();

            if (existingRes && existingRes.data && existingRes.data.id && existingRes.data.project_id) {
                await supabaseAdmin.from('domains').update(domainRow).eq('id', existingRes.data.id);
            } else {
                await supabaseAdmin.from('domains').insert([domainRow]);
            }
        } catch (_) {
            // Ignore when running against minimal unit test mocks
        }
    }

    return {
        registered: !!(regRes && regRes.success),
        orderId: regRes?.orderId || null,
        error: lastError
    };
}

async function uploadSiteArtifactsToStorage(supabaseAdmin, project, compiledIndexHtml, extraOptions = {}) {
    let storageUploaded = false;
    const artifactPath = `${project.domain_name}/index.html`;
    let bundlePath = null;

    if (!compiledIndexHtml || !supabaseAdmin || !supabaseAdmin.storage || typeof supabaseAdmin.storage.from !== 'function') {
        return { storageUploaded: false, artifactPath, bundlePath: null };
    }

    try {
        const { error: stErr } = await supabaseAdmin.storage
            .from('client-site-artifacts')
            .upload(artifactPath, Buffer.from(compiledIndexHtml, 'utf-8'), {
                contentType: 'text/html; charset=utf-8',
                upsert: true
            });
        if (!stErr) {
            storageUploaded = true;
        }
    } catch (stEx) {
        console.warn('[PROVISIONING] Upload index.html dilewati:', stEx.message);
    }

    // Build and upload multi-page atomic bundle (.tar.gz) when multipage-builder is available
    try {
        const builderModulePath = path.join(__dirname, '../utils/multipage-builder.js');
        if (fs.existsSync(builderModulePath)) {
            const { buildMultiPageSiteBundle } = require('../utils/multipage-builder');
            const bundleRes = await buildMultiPageSiteBundle({
                project,
                compiledIndexHtml,
                products: extraOptions.products || [],
                articles: extraOptions.articles || [],
                useWorker: extraOptions.useWorker !== false
            });
            if (bundleRes && bundleRes.tarGzBuffer) {
                const targetBundlePath = `${project.domain_name}/site-bundle.tar.gz`;
                const { error: bundleErr } = await supabaseAdmin.storage
                    .from('client-site-artifacts')
                    .upload(targetBundlePath, bundleRes.tarGzBuffer, {
                        contentType: 'application/gzip',
                        upsert: true
                    });
                if (!bundleErr) {
                    bundlePath = targetBundlePath;
                }
            }
        }
    } catch (bundleEx) {
        console.warn('[PROVISIONING] Multi-page bundle dilewati:', bundleEx.message);
    }

    return { storageUploaded, artifactPath, bundlePath };
}

async function provisionInitialPaidProject(supabaseAdmin, project, options = {}) {
    const durationYears = parseInt(project.live_content?.durationYears, 10) || 1;
    const expiresAtIso = computeNewExpiryIso(project.expires_at || null, durationYears);
    const serviceTier = String(project.service_tier || project.live_content?.serviceTier || 'diy').toLowerCase().trim() === 'managed_setup'
        ? 'managed_setup'
        : 'diy';

    // 1. Compile clean master HTML with Auto-SEO & JSON-LD
    let compiledHtml = project.custom_html || '';
    try {
        const masterHtml = resolveMasterTemplateHtml(project.template_id, project.template_version || 1);
        if (masterHtml) {
            compiledHtml = compileSiteHtml(masterHtml, project.site_overrides || {}, project);
        }
    } catch (compErr) {
        console.warn('[PROVISIONING] Gagal kompilasi template awal, fallback ke HTML eksisting:', compErr.message);
    }

    // 2. Upload index.html + atomic site-bundle.tar.gz to Supabase Storage
    const { storageUploaded, artifactPath, bundlePath } = await uploadSiteArtifactsToStorage(
        supabaseAdmin,
        project,
        compiledHtml
    );

    const hasStorageClient = Boolean(supabaseAdmin && supabaseAdmin.storage && typeof supabaseAdmin.storage.from === 'function');
    let targetStatus = 'paid';
    if (serviceTier === 'managed_setup' && options.forceDeploy !== true) {
        targetStatus = 'setup_concierge';
    } else if (options.autoQueueDeploy !== false && compiledHtml && (storageUploaded || hasStorageClient)) {
        targetStatus = 'approved_for_deploy';
    }

    // Redeem coupon atomically once on first settlement
    const couponCode = project.coupon_code || project.live_content?.couponCode || null;
    let couponRedeemedAt = project.live_content?.couponRedeemedAt || null;
    if (couponCode && !couponRedeemedAt) {
        const redeemRes = await redeemCouponOnSettlement(supabaseAdmin, couponCode);
        if (redeemRes.redeemed) {
            couponRedeemedAt = new Date().toISOString();
        }
    }

    const updatedLiveContent = Object.assign({}, project.live_content || {}, {
        paymentStatus: 'paid',
        paidAt: options.paidAt || new Date().toISOString(),
        transactionId: options.transactionId || project.live_content?.transactionId || null,
        verifiedAmount: options.verifiedAmount || project.live_content?.amount || null,
        serviceExpiresAt: expiresAtIso,
        serviceTier,
        bundleArtifactPath: bundlePath || project.live_content?.bundleArtifactPath || null,
        ...(couponRedeemedAt ? { couponRedeemedAt } : {})
    });

    const updatePayload = {
        status: targetStatus,
        live_content: updatedLiveContent,
        expires_at: expiresAtIso,
        updated_at: new Date().toISOString()
    };

    if (compiledHtml) {
        updatePayload.custom_html = compiledHtml;
    }
    if (storageUploaded) {
        updatePayload.storage_artifact_path = artifactPath;
    }

    let updateRes = await supabaseAdmin
        .from('projects')
        .update(updatePayload)
        .eq('id', project.id);

    if (updateRes && updateRes.error && String(updateRes.error.message || '').includes('expires_at')) {
        delete updatePayload.expires_at;
        updateRes = await supabaseAdmin
            .from('projects')
            .update(updatePayload)
            .eq('id', project.id);
    }

    if (updateRes && updateRes.error) {
        throw new Error(updateRes.error.message || 'Database update failed');
    }

    // 3. Auto-invite portal & register domain immediately for both DIY and Managed Setup
    const inviteOutcome = await ensureCustomerPortalInvite(supabaseAdmin, project, options.originHeader);
    const domainOutcome = await ensureDomainProvisioned(supabaseAdmin, project, durationYears, expiresAtIso);

    return {
        status: targetStatus,
        serviceTier,
        expiresAt: expiresAtIso,
        invited: inviteOutcome.invited,
        domainRegistered: domainOutcome.registered
    };
}

async function provisionPaidRenewal(supabaseAdmin, project, renewalInfo = {}, paidMeta = {}) {
    const addYears = parseInt(renewalInfo.durationYears, 10) || 1;
    const baseExpiry = project.expires_at || project.live_content?.serviceExpiresAt || project.created_at;
    const newExpiresAt = computeNewExpiryIso(baseExpiry, addYears);

    const updatedRenewal = Object.assign({}, renewalInfo, {
        status: 'paid',
        paidAt: paidMeta.paidAt || new Date().toISOString(),
        transactionId: paidMeta.transactionId || null,
        verifiedAmount: paidMeta.verifiedAmount || renewalInfo.amount
    });

    const renewalHistory = Array.isArray(project.live_content?.renewalHistory)
        ? [...project.live_content.renewalHistory, updatedRenewal]
        : [updatedRenewal];

    const updatedLiveContent = Object.assign({}, project.live_content || {}, {
        serviceExpiresAt: newExpiresAt,
        pendingRenewal: updatedRenewal,
        renewalHistory
    });

    const restoredStatus = ['grace_period', 'expired', 'suspended'].includes(project.status)
        ? 'approved_for_deploy'
        : project.status;

    const updatePayload = {
        status: restoredStatus,
        expires_at: newExpiresAt,
        live_content: updatedLiveContent,
        updated_at: new Date().toISOString()
    };

    let updateRes = await supabaseAdmin
        .from('projects')
        .update(updatePayload)
        .eq('id', project.id);

    if (updateRes && updateRes.error && String(updateRes.error.message || '').includes('expires_at')) {
        delete updatePayload.expires_at;
        updateRes = await supabaseAdmin
            .from('projects')
            .update(updatePayload)
            .eq('id', project.id);
    }

    if (supabaseAdmin && typeof supabaseAdmin.from === 'function') {
        try {
            await supabaseAdmin
                .from('domains')
                .update({ expires_at: newExpiresAt, updated_at: new Date().toISOString() })
                .eq('domain_name', project.domain_name);
        } catch (_) {}
    }

    return {
        status: restoredStatus,
        expiresAt: newExpiresAt
    };
}

module.exports = {
    TEMPLATE_DIR_MAP,
    resolveMasterTemplateHtml,
    getSafePortalRedirectUrl,
    computeNewExpiryIso,
    ensureCustomerPortalInvite,
    ensureDomainProvisioned,
    uploadSiteArtifactsToStorage,
    provisionInitialPaidProject,
    provisionPaidRenewal
};
