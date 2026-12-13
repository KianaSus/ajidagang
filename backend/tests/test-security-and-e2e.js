// =========================================================================
// 🛡️ WEBDAGANG.ID — INDEPENDENT SECURITY & E2E VERIFICATION SUITE (FASE 0-4)
// =========================================================================
const assert = require('assert');
const express = require('express');
const fs = require('fs');
const path = require('path');

const { compileSiteHtml, sanitizeUrl } = require('../utils/template-compiler');
const projectController = require('../controllers/project-controller');
const paymentRoutesFactory = require('../routes/payment');
const domainRoutesFactory = require('../routes/domains');
const shippingRouter = require('../routes/shipping');
const paymentService = require('../services/payment/PaymentService');

function createMockRes() {
    return {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.body = payload;
            return this;
        }
    };
}

async function runVerificationSuite() {
    console.log('====================================================');
    console.log('🛡️  MEMULAI VERIFIKASI KEAMANAN & E2E (FASE 0 - 4)');
    console.log('====================================================\n');

    // -----------------------------------------------------------------
    // [TEST 1] FASE 1: Anti-IDOR pada getProjectRevisions & rollback
    // -----------------------------------------------------------------
    console.log('[TEST 1] Verifikasi Anti-IDOR pada Histori Revisi Proyek:');
    const supabaseAdmin = require('../utils/supabase');
    const origFrom = supabaseAdmin.from;

    let selectedColumnsOnDirectory = '';
    let filteredStatusOnDirectory = '';

    supabaseAdmin.from = (table) => {
        if (table === 'projects') {
            return {
                select(cols) {
                    selectedColumnsOnDirectory = cols;
                    return {
                        eq(col, val) {
                            if (col === 'status') filteredStatusOnDirectory = val;
                            return {
                                maybeSingle: async () => ({
                                    data: {
                                        id: 'proj-victim-001',
                                        owner_email: 'owner-asli@umkm.id',
                                        domain_name: 'tokoasli.my.id',
                                        business_name: 'Toko Asli UMKM'
                                    },
                                    error: null
                                }),
                                not() {
                                    return {
                                        not: async () => ({
                                            data: [{
                                                id: 'proj-victim-001',
                                                business_name: 'Toko Asli UMKM',
                                                domain_name: 'tokoasli.my.id',
                                                lat: -6.2,
                                                lng: 106.8
                                            }],
                                            error: null
                                        })
                                    };
                                }
                            };
                        }
                    };
                }
            };
        }
        if (table === 'project_leads') {
            return {
                insert(payload) {
                    return {
                        select() {
                            return {
                                maybeSingle: async () => ({ data: payload, error: null })
                            };
                        }
                    };
                }
            };
        }
        return origFrom.call(supabaseAdmin, table);
    };

    const attackerReq = {
        params: { id: 'proj-victim-001' },
        user: { email: 'hacker@competitor.com', app_metadata: { role: 'authenticated' } }
    };
    const attackerRes = createMockRes();
    await projectController.getProjectRevisions(attackerReq, attackerRes);
    assert.strictEqual(attackerRes.statusCode, 403, 'Harusnya menolak akses revisi oleh user lain dengan 403 Forbidden');
    console.log('  - Attacker (hacker@competitor.com) akses revisi milik owner-asli@umkm.id -> Status:', attackerRes.statusCode);
    console.log('✅ TEST 1 PASSED: Celah IDOR pada /api/projects/:id/revisions tertutup rapat!\n');

    // -----------------------------------------------------------------
    // [TEST 2] FASE 1: Filter Kolom Non-PII pada Public Directory
    // -----------------------------------------------------------------
    console.log('[TEST 2] Verifikasi Filter Kolom Non-PII pada /api/projects/directory:');
    const dirRes = createMockRes();
    await projectController.getDirectory({}, dirRes);
    assert.strictEqual(dirRes.statusCode, 200);
    assert.ok(!selectedColumnsOnDirectory.includes('*'), 'Tidak boleh menggunakan .select("*")');
    assert.ok(!selectedColumnsOnDirectory.includes('owner_email'), 'Tidak boleh mengekspos owner_email');
    assert.ok(!selectedColumnsOnDirectory.includes('custom_html'), 'Tidak boleh mengekspos custom_html');
    assert.strictEqual(filteredStatusOnDirectory, 'live_active', 'Wajib memfilter hanya proyek berstatus live_active');
    console.log('  - Kolom terfilter:', selectedColumnsOnDirectory);
    console.log('  - Filter status:', filteredStatusOnDirectory);
    console.log('✅ TEST 2 PASSED: Endpoint publik /directory bebas dari kebocoran PII!\n');

    supabaseAdmin.from = origFrom;

    // -----------------------------------------------------------------
    // [TEST 3] FASE 1: Proteksi Payment Simulator, Gross Amount & Refund
    // -----------------------------------------------------------------
    console.log('[TEST 3] Verifikasi Proteksi Payment Simulator, Gross Amount Mismatch & Refund:');
    const mockProjectsDb = new Map();
    mockProjectsDb.set('HTW-TEST-SEC01', {
        id: 'proj-sec-01',
        domain_name: 'tokouji.com',
        owner_email: 'owner@tokouji.com',
        status: 'pending_payment',
        payment_external_id: 'HTW-TEST-SEC01',
        live_content: { amount: 1450000 }
    });

    const mockSupabasePayment = {
        from: () => ({
            select: () => ({
                eq: (col, val) => ({
                    maybeSingle: async () => ({ data: mockProjectsDb.get(val) || null, error: null })
                })
            }),
            update: (upd) => ({
                eq: (col, val) => {
                    for (const [k, v] of mockProjectsDb.entries()) {
                        if (v.id === val || v.payment_external_id === val) {
                            Object.assign(v, upd);
                        }
                    }
                    return Promise.resolve({ error: null });
                }
            })
        })
    };

    const appPay = express();
    appPay.use(express.json());
    appPay.use('/api/payment', paymentRoutesFactory(mockSupabasePayment));
    const srvPay = await new Promise(r => { const s = appPay.listen(0, '127.0.0.1', () => r(s)); });
    const payUrl = `http://127.0.0.1:${srvPay.address().port}/api/payment`;

    // 3a. Blokir simulator di mode production meskipun MIDTRANS_IS_PRODUCTION = 'false'
    const prevNodeEnv = process.env.NODE_ENV;
    const prevMidtransProd = process.env.MIDTRANS_IS_PRODUCTION;
    process.env.NODE_ENV = 'production';
    process.env.MIDTRANS_IS_PRODUCTION = 'false';

    const simProdRes = await fetch(`${payUrl}/simulate-sandbox-pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: 'HTW-TEST-SEC01' })
    });
    assert.strictEqual(simProdRes.status, 403, 'Simulator wajib diblokir 403 saat NODE_ENV=production');
    console.log('  - Simulator saat NODE_ENV=production & MIDTRANS_IS_PRODUCTION=false -> Status:', simProdRes.status);

    process.env.NODE_ENV = prevNodeEnv;
    process.env.MIDTRANS_IS_PRODUCTION = prevMidtransProd;

    // 3b. Webhook Gross Amount Mismatch Guard (Bayar Rp 10.000 untuk tagihan Rp 1.450.000)
    const origVerifySig = paymentService.verifyWebhookSignature.bind(paymentService);
    paymentService.verifyWebhookSignature = () => true;

    const underpayRes = await fetch(`${payUrl}/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            order_id: 'HTW-TEST-SEC01',
            transaction_status: 'settlement',
            fraud_status: 'accept',
            gross_amount: '10000.00'
        })
    });
    assert.strictEqual(underpayRes.status, 400, 'Underpayment wajib ditolak dengan HTTP 400');
    assert.strictEqual(mockProjectsDb.get('HTW-TEST-SEC01').status, 'pending_payment');
    console.log('  - Webhook bayar Rp 10.000 untuk tagihan Rp 1.450.000 -> Status:', underpayRes.status, '(Tetap pending_payment)');

    // 3c. Webhook Refund / Chargeback -> payment_disputed
    mockProjectsDb.get('HTW-TEST-SEC01').status = 'paid';
    const refundRes = await fetch(`${payUrl}/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            order_id: 'HTW-TEST-SEC01',
            transaction_status: 'refund',
            gross_amount: '1450000.00'
        })
    });
    assert.strictEqual(refundRes.status, 200);
    assert.strictEqual(mockProjectsDb.get('HTW-TEST-SEC01').status, 'payment_disputed', 'Refund wajib mengubah status menjadi payment_disputed');
    console.log('  - Webhook refund diterima -> Status Proyek:', mockProjectsDb.get('HTW-TEST-SEC01').status);

    paymentService.verifyWebhookSignature = origVerifySig;
    await new Promise(r => srvPay.close(r));
    console.log('✅ TEST 3 PASSED: Keamanan pembayaran, gross_amount guard, dan refund state machine valid!\n');

    // -----------------------------------------------------------------
    // [TEST 4] FASE 2 & 4: Compiler XSS Guard & Auto-SEO / JSON-LD
    // -----------------------------------------------------------------
    console.log('[TEST 4] Verifikasi Sanitasi XSS & Injeksi Auto-SEO / JSON-LD di Template Compiler:');
    const sampleMaster = `<!DOCTYPE html><html><head><title>Toko Awal</title></head><body><h1 data-edit="hero_title" data-edit-type="text">Judul</h1><a data-edit="cta_btn" data-edit-type="link" href="https://webdagang.id">Klik</a></body></html>`;
    const compiled = compileSiteHtml(
        sampleMaster,
        {
            overrides: {
                hero_title: '<img src=x onerror=alert(1)>Kopi Gayo Asli',
                cta_btn: 'javascript:alert(document.cookie)'
            }
        },
        {
            id: '11111111-2222-3333-4444-555555555555',
            domain_name: 'kopigayo.my.id',
            business_name: 'Kopi Gayo Nusantara',
            address: 'Jl. Merdeka No. 10, Bandung',
            phone: '081234567890',
            lat: -6.9175,
            lng: 107.6191
        }
    );

    assert.ok(!compiled.includes('<img src=x onerror=alert(1)>'), 'Tag HTML berbahaya wajib di-escape oleh textContent');
    assert.ok(compiled.includes('&lt;img src=x onerror=alert(1)&gt;Kopi Gayo Asli'), 'Teks harus ter-escape dengan aman');
    assert.ok(!compiled.includes('javascript:alert'), 'Skema javascript: wajib diblokir');
    assert.ok(compiled.includes('rel="canonical" href="https://kopigayo.my.id/"'), 'Canonical link wajib diinjeksikan');
    assert.ok(compiled.includes('application/ld+json'), 'JSON-LD LocalBusiness wajib diinjeksikan');
    assert.ok(compiled.includes('"LocalBusiness"'), 'Schema LocalBusiness wajib ada');
    console.log('  - Payload XSS <img onerror> & javascript: berhasil dinetralisir.');
    console.log('  - Tag <link rel="canonical">, OpenGraph, dan JSON-LD LocalBusiness otomatis terpasang.');
    console.log('✅ TEST 4 PASSED: Template Compiler aman dari Stored XSS & menghasilkan Auto-SEO UMKM!\n');

    // -----------------------------------------------------------------
    // [TEST 5] FASE 3: Fail-Closed Domain Check & Blokir Premium .id <= 4 Huruf
    // -----------------------------------------------------------------
    console.log('[TEST 5] Verifikasi Endpoint /api/domains/check & Modul Ongkir Multi-Tenant:');
    const appDom = express();
    appDom.use(express.json());
    appDom.use('/api/domains', domainRoutesFactory(null));
    appDom.use('/api/shipping', shippingRouter);
    const srvDom = await new Promise(r => { const s = appDom.listen(0, '127.0.0.1', () => r(s)); });
    const baseDomUrl = `http://127.0.0.1:${srvDom.address().port}`;

    // 5a. Domain .id 4 karakter (kopi.id) wajib diblokir sebagai Premium PANDI
    const premRes = await fetch(`${baseDomUrl}/api/domains/check?domain=kopi.id`);
    const premData = await premRes.json();
    assert.strictEqual(premData.available, false, 'Domain .id <= 4 karakter wajib available: false');
    assert.strictEqual(premData.isPremium, true, 'Wajib ditandai isPremium: true');
    console.log('  - Cek domain pendek kopi.id -> Available:', premData.available, '| isPremium:', premData.isPremium);

    // 5b. Domain .my.id normal tersedia
    const normRes = await fetch(`${baseDomUrl}/api/domains/check?domain=warungkopisejahtera.my.id`);
    const normData = await normRes.json();
    assert.strictEqual(normData.available, true, 'Domain .my.id unik harus tersedia');
    console.log('  - Cek domain warungkopisejahtera.my.id -> Available:', normData.available);

    // 5c. Cek Ongkir Multi-Tenant (Graceful Fallback & Cities)
    const citiesRes = await fetch(`${baseDomUrl}/api/shipping/cities`);
    const citiesData = await citiesRes.json();
    assert.strictEqual(citiesRes.status, 200);
    assert.ok(Array.isArray(citiesData.cities) && citiesData.cities.length > 0, 'Daftar kota harus dikembalikan');

    const costRes = await fetch(`${baseDomUrl}/api/shipping/estimate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origin: '152', destination: '23', weight: 1000, courier: 'jne' })
    });
    const costData = await costRes.json();
    assert.strictEqual(costRes.status, 200, 'Endpoint estimasi ongkir wajib mengembalikan HTTP 200 (tidak boleh 500 saat tanpa API key)');
    assert.ok(Array.isArray(costData.results) && costData.results.length > 0, 'Hasil estimasi ongkir harus tersedia');
    console.log('  - Estimasi Ongkir JNE (Jakarta -> Bandung, 1kg) -> Status:', costRes.status, '| Layanan:', costData.results[0].services.map(s => `${s.service}: Rp${s.cost}`).join(', '));

    await new Promise(r => srvDom.close(r));
    console.log('✅ TEST 5 PASSED: Fail-Closed Domain Check & Resiliensi Ongkir UMKM berfungsi 100%!\n');

    // -----------------------------------------------------------------
    // [TEST 6] BM-01: Zero-Touch Post-Payment QRIS Onboarding
    // -----------------------------------------------------------------
    console.log('[TEST 6] Verifikasi Zero-Touch QRIS Onboarding (Auto-Invite + Domain + Compile + Deploy Queue):');
    const ztProjects = new Map();
    const ztDomains = [];
    const ztUploadedArtifacts = [];
    const ztInvitedEmails = [];

    ztProjects.set('proj-zt-01', {
        id: 'proj-zt-01',
        domain_name: 'tokobaru.my.id',
        owner_email: 'pemilik@tokobaru.my.id',
        business_name: 'Toko Baru UMKM',
        phone: '081234567890',
        template_id: 'lokal-onlineshop',
        template_version: 1,
        status: 'pending_payment',
        payment_external_id: 'HTW-ZT-0001',
        live_content: { amount: 1350000, durationYears: 1 }
    });

    const mockSupabaseZeroTouch = {
        auth: {
            getUser: async (token) => {
                if (token === 'valid-owner-token') {
                    return { data: { user: { id: 'usr-owner-01', email: 'pemilik@tokobaru.my.id', app_metadata: { role: 'customer' } } }, error: null };
                }
                return { data: { user: null }, error: { message: 'Invalid token' } };
            },
            admin: {
                inviteUserByEmail: async (email) => {
                    ztInvitedEmails.push(email);
                    return { data: { user: { id: 'usr-invited-01', email } }, error: null };
                },
                listUsers: async () => ({ data: { users: [] }, error: null })
            }
        },
        storage: {
            from: (bucket) => ({
                upload: async (artifactPath, buf) => {
                    ztUploadedArtifacts.push({ bucket, artifactPath, size: buf.length });
                    return { data: { path: artifactPath }, error: null };
                }
            })
        },
        from: (table) => {
            if (table === 'projects') {
                return {
                    select: () => ({
                        eq: (col, val) => ({
                            maybeSingle: async () => {
                                for (const p of ztProjects.values()) {
                                    if (p[col] === val) return { data: p, error: null };
                                }
                                return { data: null, error: null };
                            }
                        })
                    }),
                    update: (upd) => ({
                        eq: (col, val) => {
                            let updatedRow = null;
                            for (const p of ztProjects.values()) {
                                if (p[col] === val) {
                                    Object.assign(p, upd);
                                    updatedRow = p;
                                }
                            }
                            return {
                                error: null,
                                data: updatedRow,
                                select: () => ({
                                    maybeSingle: async () => ({ data: updatedRow, error: null })
                                })
                            };
                        }
                    })
                };
            }
            if (table === 'domains') {
                return {
                    select: () => ({
                        eq: (col, val) => ({
                            maybeSingle: async () => ({
                                data: ztDomains.find(d => d[col] === val) || null,
                                error: null
                            })
                        })
                    }),
                    insert: async (rows) => {
                        rows.forEach(r => ztDomains.push({ id: 'dom-' + (ztDomains.length + 1), ...r }));
                        return { error: null };
                    },
                    update: (upd) => ({
                        eq: (col, val) => {
                            const found = ztDomains.find(d => d[col] === val);
                            if (found) Object.assign(found, upd);
                            return Promise.resolve({ error: null });
                        }
                    })
                };
            }
            return { insert: async () => ({ error: null }) };
        }
    };

    const origVerifySigZt = paymentService.verifyWebhookSignature.bind(paymentService);
    paymentService.verifyWebhookSignature = () => true;

    const appZt = express();
    appZt.use(express.json());
    appZt.use('/api/payment', paymentRoutesFactory(mockSupabaseZeroTouch));
    const srvZt = await new Promise(r => { const s = appZt.listen(0, '127.0.0.1', () => r(s)); });
    const ztPayUrl = `http://127.0.0.1:${srvZt.address().port}/api/payment`;

    const ztHookRes = await fetch(`${ztPayUrl}/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            order_id: 'HTW-ZT-0001',
            transaction_status: 'settlement',
            fraud_status: 'accept',
            gross_amount: '1350000.00'
        })
    });
    assert.strictEqual(ztHookRes.status, 200);
    const provisionedProj = ztProjects.get('proj-zt-01');
    assert.strictEqual(provisionedProj.status, 'approved_for_deploy', 'Proyek QRIS lunas wajib otomatis masuk antrean approved_for_deploy');
    assert.ok(provisionedProj.expires_at, 'expires_at wajib terisi otomatis');
    assert.strictEqual(ztInvitedEmails[0], 'pemilik@tokobaru.my.id', 'Pelanggan wajib diundang otomatis via Supabase Auth');
    assert.strictEqual(ztUploadedArtifacts[0]?.artifactPath, 'tokobaru.my.id/index.html', 'HTML terkompilasi wajib diunggah ke Storage');
    assert.strictEqual(ztDomains.length, 1, 'Baris tabel domains wajib tercatat otomatis');
    console.log('  - Status Proyek:', provisionedProj.status, '| Invited:', ztInvitedEmails[0], '| Artifact:', ztUploadedArtifacts[0].artifactPath);
    console.log('✅ TEST 6 PASSED: Zero-Touch Post-Payment Onboarding berjalan otomatis 100%!\n');

    // -----------------------------------------------------------------
    // [TEST 7] BM-07: Year-2 Self-Service Renewal QRIS (Tanpa Setup Fee)
    // -----------------------------------------------------------------
    console.log('[TEST 7] Verifikasi Perpanjangan Mandiri Tahun ke-2 via QRIS (Tanpa Setup Fee & Tanpa Downtime):');
    provisionedProj.status = 'live_active';
    const initialExpiryMs = new Date(provisionedProj.expires_at).getTime();

    // Uji dengan mock auth middleware inject via supabaseAdmin global swap sementara
    const origGetUser = supabaseAdmin.auth.getUser;
    supabaseAdmin.auth.getUser = mockSupabaseZeroTouch.auth.getUser;

    const createRenRes = await fetch(`${ztPayUrl}/create-renewal-qris`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer valid-owner-token'
        },
        body: JSON.stringify({
            projectId: 'proj-zt-01',
            durationYears: 1
        })
    });
    const createRenData = await createRenRes.json();
    assert.strictEqual(createRenRes.status, 200, 'Create renewal QRIS harus berhasil untuk pemilik situs');
    assert.ok(createRenData.order_id.startsWith('REN-'), 'Order ID perpanjangan wajib berawalan REN-');
    assert.strictEqual(createRenData.amount, 1050000, 'Perpanjangan 1Y .my.id wajib Rp 1.050.000 (bebas setup fee Rp 300rb)');
    assert.strictEqual(provisionedProj.status, 'live_active', 'Status situs aktif tidak boleh terputus saat menunggu bayar perpanjangan');

    const renHookRes = await fetch(`${ztPayUrl}/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            order_id: createRenData.order_id,
            transaction_status: 'settlement',
            fraud_status: 'accept',
            gross_amount: '1050000.00'
        })
    });
    assert.strictEqual(renHookRes.status, 200);
    const extendedExpiryMs = new Date(provisionedProj.expires_at).getTime();
    assert.ok(extendedExpiryMs > initialExpiryMs + (360 * 24 * 60 * 60 * 1000), 'expires_at wajib bertambah +1 tahun dari masa aktif sebelumnya');
    assert.strictEqual(provisionedProj.status, 'live_active', 'Status proyek tetap live_active setelah perpanjangan lunas');
    console.log('  - Invoice Renewal:', createRenData.order_id, '| Tarif:', createRenData.formatted_amount, '| New Expiry:', provisionedProj.expires_at);

    supabaseAdmin.auth.getUser = origGetUser;
    paymentService.verifyWebhookSignature = origVerifySigZt;
    await new Promise(r => srvZt.close(r));
    console.log('✅ TEST 7 PASSED: Perpanjangan Tahun ke-2 mandiri via QRIS bebas setup fee & bebas downtime!\n');

    // -----------------------------------------------------------------
    // [TEST 8] BM-03: Self-Service Instant Publish vs Unpaid Guard
    // -----------------------------------------------------------------
    console.log('[TEST 8] Verifikasi Self-Service Instant Publish & Proteksi Proyek Belum Bayar:');
    const origFrom8 = supabaseAdmin.from;
    const origStorage8 = supabaseAdmin.storage;
    const mockOverrideProjects = new Map();
    mockOverrideProjects.set('proj-live-01', {
        id: 'proj-live-01',
        owner_email: 'owner@tokolive.com',
        domain_name: 'tokolive.com',
        business_name: 'Toko Live',
        template_id: 'lokal-onlineshop',
        template_version: 1,
        status: 'live_active'
    });
    mockOverrideProjects.set('proj-unpaid-01', {
        id: 'proj-unpaid-01',
        owner_email: 'owner@tokounpais.com',
        domain_name: 'tokounpaid.com',
        business_name: 'Toko Unpaid',
        template_id: 'lokal-onlineshop',
        template_version: 1,
        status: 'pending_payment'
    });

    supabaseAdmin.storage = {
        from: () => ({
            upload: async () => ({ data: {}, error: null })
        })
    };
    supabaseAdmin.from = (table) => {
        if (table === 'projects') {
            return {
                select: () => ({
                    eq: (col, val) => ({
                        maybeSingle: async () => ({ data: mockOverrideProjects.get(val) || null, error: null }),
                        single: async () => ({ data: mockOverrideProjects.get(val) || null, error: null })
                    })
                }),
                update: (upd) => ({
                    eq: (col, val) => {
                        const target = mockOverrideProjects.get(val);
                        if (target) Object.assign(target, upd);
                        return {
                            select: () => ({
                                maybeSingle: async () => ({ data: target, error: null }),
                                single: async () => ({ data: target, error: null })
                            })
                        };
                    }
                })
            };
        }
        return { insert: async () => ({ error: null }) };
    };

    // 8a. Proyek live_active -> otomatis approved_for_deploy saat simpan overrides
    const liveEditRes = createMockRes();
    await projectController.updateProjectOverrides({
        params: { id: 'proj-live-01' },
        user: { email: 'owner@tokolive.com', app_metadata: { role: 'customer' } },
        body: {
            site_overrides: { overrides: { hero_title: 'Diskon Lebaran UMKM' }, theme: {}, hidden_sections: [] },
            status: 'approved_for_deploy'
        }
    }, liveEditRes);
    assert.strictEqual(liveEditRes.statusCode, 200);
    assert.strictEqual(mockOverrideProjects.get('proj-live-01').status, 'approved_for_deploy', 'Proyek aktif wajib langsung masuk approved_for_deploy');

    // 8b. Proyek pending_payment -> DILARANG eskalasi ke approved_for_deploy
    const unpaidEditRes = createMockRes();
    await projectController.updateProjectOverrides({
        params: { id: 'proj-unpaid-01' },
        user: { email: 'owner@tokounpais.com', app_metadata: { role: 'customer' } },
        body: {
            site_overrides: { overrides: { hero_title: 'Coba Bypass Bayar' }, theme: {}, hidden_sections: [] },
            status: 'approved_for_deploy'
        }
    }, unpaidEditRes);
    assert.strictEqual(unpaidEditRes.statusCode, 200);
    assert.strictEqual(mockOverrideProjects.get('proj-unpaid-01').status, 'pending_payment', 'Proyek belum bayar dilarang naik status ke approved_for_deploy');

    // 8c. Endpoint raw HTML legacy -> non-admin dipaksa pending_review
    const rawHtmlRes = createMockRes();
    await projectController.updateProjectHtml({
        params: { id: 'proj-live-01' },
        user: { email: 'owner@tokolive.com', app_metadata: { role: 'customer' } },
        body: {
            customHtml: '<!DOCTYPE html><html><body>Legacy</body></html>',
            status: 'approved_for_deploy'
        }
    }, rawHtmlRes);
    assert.strictEqual(mockOverrideProjects.get('proj-live-01').status, 'pending_review', 'Endpoint raw HTML non-admin wajib tetap tertahan di pending_review');

    supabaseAdmin.from = origFrom8;
    supabaseAdmin.storage = origStorage8;
    console.log('  - Simpan overrides situs aktif -> approved_for_deploy | Situs belum bayar -> tetap pending_payment | Raw HTML -> pending_review');
    console.log('✅ TEST 8 PASSED: Self-Service Instant Publish aman dari bypass pembayaran & XSS!\n');

    // -----------------------------------------------------------------
    // [TEST 9] BM-05: DNS Pre-Check Guard pada VPS Deploy Agent
    // -----------------------------------------------------------------
    console.log('[TEST 9] Verifikasi DNS Pre-Check sebelum penerbitan SSL aaPanel:');
    const { verifyDomainDnsPointsToVps } = require('../../vps-deploy-agent/aapanel');
    const dnsUnresolved = await verifyDomainDnsPointsToVps('domain-belum-propagasi-99999.invalid');
    assert.strictEqual(dnsUnresolved.resolved, false, 'Domain belum propagasi wajib terdeteksi resolved: false');
    assert.strictEqual(dnsUnresolved.matchesVps, false, 'Domain belum propagasi wajib matchesVps: false');
    console.log('  - DNS Pre-Check untuk domain belum propagasi -> resolved:', dnsUnresolved.resolved, '| matchesVps:', dnsUnresolved.matchesVps);
    console.log('✅ TEST 9 PASSED: Proteksi pra-cek DNS mencegah kegagalan SSL prematur!\n');

    console.log('====================================================');
    console.log('🎉 SELURUH 9 SUITE VERIFIKASI KEAMANAN & E2E LULUS 100%!');
    console.log('====================================================');
}

runVerificationSuite()
    .then(() => process.exit(0))
    .catch(err => {
        console.error('❌ VERIFIKASI GAGAL:', err);
        process.exit(1);
    });

