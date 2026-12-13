// =========================================================================
// MANUAL TRANSFER, UNIQUE CODE, MOOTA WEBHOOK & PROOF SECURITY TEST SUITE
// =========================================================================
const assert = require('assert');
const crypto = require('crypto');
const express = require('express');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const { calculateOrderTotal, allocateUniqueCode } = require('../services/pricing-service');
const ordersRoutesFactory = require('../routes/orders');
const bankWebhookFactory = require('../routes/bank-webhook');
const uploadRouter = require('../routes/upload');
const { expireOverdueManualTransfers } = require('../services/reminder-scheduler');

function createInMemorySupabaseMock(options = {}) {
    const projects = new Map();
    const mutations = new Map();
    const domains = [];
    const auditLogs = [];
    const invitedEmails = [];
    const uploadedArtifacts = [];
    let simulateFirstUniqueConflict = Boolean(options.simulateFirstUniqueConflict);
    let seq = 0;

    function buildQueryChain(rowsSource, filterState = []) {
        const execFilter = () => {
            return rowsSource().filter(row => filterState.every(f => {
                if (f.op === 'eq') return row[f.col] === f.val;
                if (f.op === 'in') return f.vals.includes(row[f.col]);
                return true;
            }));
        };
        const chain = {
            eq(col, val) {
                return buildQueryChain(rowsSource, [...filterState, { op: 'eq', col, val }]);
            },
            in(col, vals) {
                return buildQueryChain(rowsSource, [...filterState, { op: 'in', col, vals }]);
            },
            order() { return chain; },
            limit(n) { return Promise.resolve({ data: execFilter().slice(0, n), error: null }); },
            maybeSingle: async () => {
                const list = execFilter();
                return { data: list[0] || null, error: null };
            },
            single: async () => {
                const list = execFilter();
                return { data: list[0] || null, error: list[0] ? null : { message: 'Not found' } };
            },
            then(resolve, reject) {
                return Promise.resolve({ data: execFilter(), error: null }).then(resolve, reject);
            }
        };
        return chain;
    }

    return {
        projects,
        mutations,
        domains,
        auditLogs,
        invitedEmails,
        uploadedArtifacts,
        auth: {
            getUser: async (token) => {
                if (token === 'valid-admin-jwt') {
                    return { data: { user: { id: 'adm-1', email: 'admin@webdagang.id', app_metadata: { role: 'admin' } } }, error: null };
                }
                if (token === 'valid-customer-jwt') {
                    return { data: { user: { id: 'cust-1', email: 'pembeli@umkm.id', app_metadata: { role: 'customer' } } }, error: null };
                }
                return { data: { user: null }, error: { message: 'Invalid JWT' } };
            },
            admin: {
                inviteUserByEmail: async (email) => {
                    invitedEmails.push(email);
                    return { data: { user: { id: 'usr-' + invitedEmails.length, email } }, error: null };
                },
                listUsers: async () => ({ data: { users: [] }, error: null })
            }
        },
        storage: {
            from: (bucket) => ({
                upload: async (artifactPath, buf) => {
                    uploadedArtifacts.push({ bucket, artifactPath, size: buf.length });
                    return { data: { path: artifactPath }, error: null };
                }
            })
        },
        from: (table) => {
            if (table === 'projects') {
                return {
                    select: () => buildQueryChain(() => Array.from(projects.values())),
                    insert: (rows) => {
                        if (simulateFirstUniqueConflict) {
                            simulateFirstUniqueConflict = false;
                            return {
                                select: async () => ({
                                    data: null,
                                    error: { code: '23505', message: 'duplicate key value violates unique constraint "uq_projects_open_expected_amount"' }
                                })
                            };
                        }
                        const inserted = rows.map(r => {
                            seq++;
                            const row = { id: '11111111-1111-4111-8111-' + String(seq).padStart(12, '0'), created_at: new Date().toISOString(), ...r };
                            projects.set(row.id, row);
                            return row;
                        });
                        return {
                            select: async () => ({ data: inserted, error: null }),
                            data: inserted,
                            error: null
                        };
                    },
                    update: (upd) => ({
                        eq: (col, val) => {
                            let updatedRow = null;
                            for (const p of projects.values()) {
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

            if (table === 'bank_mutations') {
                return {
                    select: () => buildQueryChain(() => Array.from(mutations.values())),
                    insert: async (rows) => {
                        for (const r of rows) {
                            for (const existing of mutations.values()) {
                                if (existing.provider === r.provider && existing.provider_mutation_id === r.provider_mutation_id) {
                                    return { error: { code: '23505', message: 'duplicate mutation' } };
                                }
                            }
                            const id = 'mut-' + (mutations.size + 1);
                            mutations.set(id, { id, created_at: new Date().toISOString(), ...r });
                        }
                        return { error: null };
                    },
                    update: (upd) => ({
                        eq: (col, val) => {
                            for (const m of mutations.values()) {
                                if (m[col] === val) Object.assign(m, upd);
                            }
                            return Promise.resolve({ error: null });
                        }
                    })
                };
            }

            if (table === 'domains') {
                return {
                    select: () => buildQueryChain(() => domains),
                    insert: async (rows) => {
                        rows.forEach(r => domains.push({ id: 'dom-' + (domains.length + 1), ...r }));
                        return { error: null };
                    },
                    update: (upd) => ({
                        eq: (col, val) => {
                            const found = domains.find(d => d[col] === val);
                            if (found) Object.assign(found, upd);
                            return Promise.resolve({ error: null });
                        }
                    })
                };
            }

            if (table === 'admin_audit_logs') {
                return {
                    insert: async (rows) => {
                        rows.forEach(r => auditLogs.push({ id: auditLogs.length + 1, created_at: new Date().toISOString(), ...r }));
                        return { error: null };
                    }
                };
            }

            return {
                select: () => buildQueryChain(() => []),
                insert: async () => ({ error: null })
            };
        }
    };
}

async function runManualTransferSuite() {
    console.log('====================================================');
    console.log('🏦 MEMULAI PENGUJIAN TRANSFER MANUAL, KODE UNIK & MOOTA');
    console.log('====================================================\n');

    const prevEnv = {
        NODE_ENV: process.env.NODE_ENV,
        B2_KEY_ID: process.env.B2_KEY_ID,
        B2_APP_KEY: process.env.B2_APP_KEY,
        MOOTA_WEBHOOK_SECRET: process.env.MOOTA_WEBHOOK_SECRET
    };

    // Ensure local mock storage mode for deterministic file tests
    process.env.NODE_ENV = 'test';
    process.env.B2_KEY_ID = 'dummy_key';
    process.env.B2_APP_KEY = 'dummy_secret';

    const mockDb = createInMemorySupabaseMock({ simulateFirstUniqueConflict: true });
    const app = express();
    app.use('/api/webhooks', bankWebhookFactory(mockDb));
    app.use(express.json({ limit: '2mb' }));
    app.use('/api/orders', ordersRoutesFactory(mockDb));
    app.use('/api', uploadRouter);

    const server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const cleanupFiles = [];

    try {
        const nowIso = new Date().toISOString();

        // -----------------------------------------------------------------
        // [TEST 1 & 3] Checkout Abaikan proof_image_url & Retry Unique Index Collision (23505)
        // -----------------------------------------------------------------
        console.log('[TEST 1 & 3] Checkout Order-First (Abaikan URL palsu + Retry Bentrok Unique Index 23505):');
        const checkoutRes = await fetch(`${baseUrl}/api/orders/checkout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                domain_name: 'tokosatu.com',
                owner_email: 'owner1@tokosatu.com',
                business_name: 'Toko Satu UMKM',
                domain_ext: '.com',
                duration_years: 1,
                service_tier: 'diy',
                proof_image_url: "https://evil.example/x.png');alert(1);//",
                consent_privacy_at: nowIso,
                consent_terms_at: nowIso
            })
        });
        const checkoutJson = await checkoutRes.json();
        assert.strictEqual(checkoutRes.status, 201, `Checkout harus 201, dapat: ${JSON.stringify(checkoutJson)}`);
        assert.strictEqual(checkoutJson.project.proof_image_url, null, 'proof_image_url palsu di body wajib diabaikan (null)');
        assert.strictEqual(checkoutJson.payment_instruction.status, 'awaiting_transfer', 'Order tanpa bukti mulai dari awaiting_transfer');
        assert.ok(checkoutJson.payment_instruction.unique_code >= 1 && checkoutJson.payment_instruction.unique_code <= 499);
        assert.strictEqual(
            checkoutJson.payment_instruction.expected_amount,
            1450000 - checkoutJson.payment_instruction.unique_code
        );
        assert.ok(checkoutJson.payment_instruction.order_access_token, 'Token akses order wajib diterbitkan');
        console.log('  - Expected Amount:', checkoutJson.payment_instruction.expected_amount, '| Unique Code:', checkoutJson.payment_instruction.unique_code);
        console.log('✅ TEST 1 & 3 PASSED!\n');

        const order1Id = checkoutJson.payment_instruction.order_id;
        const order1Token = checkoutJson.payment_instruction.order_access_token;
        const order1Expected = checkoutJson.payment_instruction.expected_amount;

        // -----------------------------------------------------------------
        // [TEST 2] 50 Alokasi Kode Unik Paralel Bebas Bentrok & Di Atas Floor
        // -----------------------------------------------------------------
        console.log('[TEST 2] Uji 50 Alokasi Kode Unik Paralel:');
        const basePricing = calculateOrderTotal({ domainExt: '.com', durationYears: 1, serviceTier: 'diy' });
        const allocs = await Promise.all(
            Array.from({ length: 50 }, () => allocateUniqueCode(null, {
                baseAmount: basePricing.amount,
                minFloor: basePricing.minFloor
            }))
        );
        const uniqueAmounts = new Set(allocs.map(a => a.expectedAmount));
        assert.strictEqual(uniqueAmounts.size, 50, '50 panggilan paralel harus menghasilkan 50 nominal unik berbeda');
        assert.ok(allocs.every(a => a.expectedAmount >= basePricing.minFloor), 'Tidak ada nominal di bawah margin floor');
        console.log('✅ TEST 2 PASSED: 50 nominal unik dihasilkan secara paralel tanpa bentrok!\n');

        // -----------------------------------------------------------------
        // [TEST 4 & 5] Webhook Moota Fail-Closed (503 unconfigured, 401 bad signature)
        // -----------------------------------------------------------------
        console.log('[TEST 4 & 5] Webhook Moota Fail-Closed (503 & 401 HMAC):');
        delete process.env.MOOTA_WEBHOOK_SECRET;
        const noSecRes = await fetch(`${baseUrl}/api/webhooks/moota`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify([{ mutation_id: 'MUT-001', amount: order1Expected, type: 'CR' }])
        });
        assert.strictEqual(noSecRes.status, 503, 'Webhook tanpa MOOTA_WEBHOOK_SECRET wajib 503');

        process.env.MOOTA_WEBHOOK_SECRET = 'moota-super-secret-2026';
        const payloadM1 = JSON.stringify([{ mutation_id: 'MUT-001', amount: order1Expected, type: 'CR', description: 'TRSF TOKO SATU' }]);

        const badSigRes = await fetch(`${baseUrl}/api/webhooks/moota`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'signature': 'wronglen' },
            body: payloadM1
        });
        assert.strictEqual(badSigRes.status, 401, 'Signature salah/panjang beda wajib ditolak 401');
        assert.strictEqual(mockDb.mutations.size, 0, 'Tidak boleh ada mutasi tersimpan saat signature invalid');
        console.log('✅ TEST 4 & 5 PASSED!\n');

        // -----------------------------------------------------------------
        // [TEST 6 & 7] Moota Match Tepat 1 Order & Idempotensi Retry
        // -----------------------------------------------------------------
        console.log('[TEST 6 & 7] Moota Match Tepat 1 Order + Idempotensi:');
        const validSig1 = crypto.createHmac('sha256', process.env.MOOTA_WEBHOOK_SECRET).update(payloadM1).digest('hex');
        const okHookRes = await fetch(`${baseUrl}/api/webhooks/moota`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'signature': validSig1 },
            body: payloadM1
        });
        assert.strictEqual(okHookRes.status, 200);
        const okHookJson = await okHookRes.json();
        assert.strictEqual(okHookJson.matched, 1);

        const settledOrder1 = mockDb.projects.get(order1Id);
        assert.strictEqual(settledOrder1.status, 'approved_for_deploy', 'Order DIY lunas via Moota wajib masuk approved_for_deploy');
        assert.ok(settledOrder1.expires_at, 'expires_at wajib terisi');
        assert.ok(mockDb.invitedEmails.includes('owner1@tokosatu.com'), 'Pemilik wajib terundang otomatis');
        assert.strictEqual(mockDb.domains.length, 1, 'Domain wajib tercatat otomatis');

        // Retry webhook yang sama
        const retryHookRes = await fetch(`${baseUrl}/api/webhooks/moota`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'signature': validSig1 },
            body: payloadM1
        });
        const retryHookJson = await retryHookRes.json();
        assert.strictEqual(retryHookRes.status, 200);
        assert.strictEqual(retryHookJson.idempotent_skips, 1, 'Retry mutasi yang sama harus di-skip secara idempoten');
        assert.strictEqual(mockDb.mutations.size, 1, 'Tetap hanya 1 baris di bank_mutations');
        console.log('✅ TEST 6 & 7 PASSED (DIY settlement + idempotensi)!\n');

        // -----------------------------------------------------------------
        // [TEST 7b] Managed Setup -> setup_concierge via Moota
        // -----------------------------------------------------------------
        console.log('[TEST 7b] Managed Setup (Terima Beres) via Moota -> setup_concierge:');
        const co2Res = await fetch(`${baseUrl}/api/orders/checkout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                domain_name: 'terimaberes.id',
                owner_email: 'owner2@terimaberes.id',
                business_name: 'PT Terima Beres',
                domain_ext: '.id',
                duration_years: 1,
                service_tier: 'managed_setup',
                consent_privacy_at: nowIso,
                consent_terms_at: nowIso
            })
        });
        const co2Json = await co2Res.json();
        assert.strictEqual(co2Res.status, 201);
        const order2Id = co2Json.payment_instruction.order_id;
        const payloadM2 = JSON.stringify([{
            mutation_id: 'MUT-002',
            amount: co2Json.payment_instruction.expected_amount,
            type: 'CR'
        }]);
        const validSig2 = crypto.createHmac('sha256', process.env.MOOTA_WEBHOOK_SECRET).update(payloadM2).digest('hex');
        await fetch(`${baseUrl}/api/webhooks/moota`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'signature': validSig2 },
            body: payloadM2
        });
        assert.strictEqual(mockDb.projects.get(order2Id).status, 'setup_concierge');
        console.log('✅ TEST 7b PASSED!\n');

        // -----------------------------------------------------------------
        // [TEST 8] Mutasi Ambigu (Cocok >1 Order) Tidak Melunaskan Apa Pun
        // -----------------------------------------------------------------
        console.log('[TEST 8] Mutasi Ambigu (>1 Kandidat):');
        mockDb.projects.set('ambig-1', { id: 'ambig-1', domain_name: 'a1.com', status: 'awaiting_transfer', expected_amount: 1444321 });
        mockDb.projects.set('ambig-2', { id: 'ambig-2', domain_name: 'a2.com', status: 'awaiting_transfer', expected_amount: 1444321 });
        const payloadAmb = JSON.stringify([{ mutation_id: 'MUT-AMB', amount: 1444321, type: 'CR' }]);
        const sigAmb = crypto.createHmac('sha256', process.env.MOOTA_WEBHOOK_SECRET).update(payloadAmb).digest('hex');
        const ambRes = await fetch(`${baseUrl}/api/webhooks/moota`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'signature': sigAmb },
            body: payloadAmb
        });
        const ambJson = await ambRes.json();
        assert.strictEqual(ambJson.ambiguous, 1);
        assert.strictEqual(mockDb.projects.get('ambig-1').status, 'awaiting_transfer');
        assert.strictEqual(mockDb.projects.get('ambig-2').status, 'awaiting_transfer');
        console.log('✅ TEST 8 PASSED!\n');

        // -----------------------------------------------------------------
        // [TEST 9 & 10] Admin confirm-transfer Auth & Lock update-status
        // -----------------------------------------------------------------
        console.log('[TEST 9 & 10] Konfirmasi Transfer Admin & Penguncian /update-status:');
        const co3Res = await fetch(`${baseUrl}/api/orders/checkout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                domain_name: 'tokotiga.my.id',
                owner_email: 'owner3@tokotiga.my.id',
                business_name: 'Toko Tiga',
                domain_ext: '.my.id',
                duration_years: 1,
                service_tier: 'diy',
                consent_privacy_at: nowIso,
                consent_terms_at: nowIso
            })
        });
        const co3Json = await co3Res.json();
        const order3Id = co3Json.payment_instruction.order_id;
        const order3Token = co3Json.payment_instruction.order_access_token;

        // 9a. confirm-transfer tanpa token -> 401
        const unauthConfirm = await fetch(`${baseUrl}/api/orders/${order3Id}/confirm-transfer`, { method: 'POST' });
        assert.strictEqual(unauthConfirm.status, 401);

        // 10. update-status dengan 'paid' pada unpaid order -> 400
        const bypassUpdate = await fetch(`${baseUrl}/api/orders/update-status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer valid-admin-jwt' },
            body: JSON.stringify({ domain_name: 'tokotiga.my.id', status: 'paid' })
        });
        assert.strictEqual(bypassUpdate.status, 400, '/update-status dilarang menerima status paid');

        // 11. Uji POST /api/orders/:id/proof sebelum pelunasan!
        console.log('[TEST 11 & 12] Upload Proof Token Guard, Re-Encode PNG->WEBP & Blokir JPEG Korup:');
        const validPng = await sharp({
            create: { width: 8, height: 8, channels: 3, background: { r: 20, g: 120, b: 200 } }
        }).png().toBuffer();

        // 11a. Tanpa token -> 401
        const fdNoTok = new FormData();
        fdNoTok.append('file', new Blob([validPng], { type: 'image/png' }), 'struk.png');
        const noTokRes = await fetch(`${baseUrl}/api/orders/${order3Id}/proof`, { method: 'POST', body: fdNoTok });
        assert.strictEqual(noTokRes.status, 401);

        // 11b. Token salah -> 403
        const fdWrong = new FormData();
        fdWrong.append('file', new Blob([validPng], { type: 'image/png' }), 'struk.png');
        const wrongTokRes = await fetch(`${baseUrl}/api/orders/${order3Id}/proof?token=salah-123`, { method: 'POST', body: fdWrong });
        assert.strictEqual(wrongTokRes.status, 403);

        // 12. JPEG magic bytes palsu + isi rusak (sharp gagal) -> 400
        const corruptJpeg = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0xFF, 0x00]);
        const fdCorrupt = new FormData();
        fdCorrupt.append('file', new Blob([corruptJpeg], { type: 'image/jpeg' }), 'rusak.jpg');
        const corruptRes = await fetch(`${baseUrl}/api/orders/${order3Id}/proof?token=${order3Token}`, { method: 'POST', body: fdCorrupt });
        assert.strictEqual(corruptRes.status, 400, 'File magic bytes valid tapi rusak wajib ditolak 400 oleh sharp fail-closed');

        // 11c. Valid token + valid PNG -> 200 WEBP & status payment_review
        const fdOk = new FormData();
        fdOk.append('file', new Blob([validPng], { type: 'image/png' }), 'asli.png');
        const okProofRes = await fetch(`${baseUrl}/api/orders/${order3Id}/proof?token=${order3Token}`, { method: 'POST', body: fdOk });
        const okProofJson = await okProofRes.json();
        assert.strictEqual(okProofRes.status, 200);
        assert.ok(okProofJson.proof_key.startsWith('payment-proofs/proof-') && okProofJson.proof_key.endsWith('.webp'));
        cleanupFiles.push(path.resolve(__dirname, '../uploads', okProofJson.proof_key));
        assert.strictEqual(mockDb.projects.get(order3Id).status, 'payment_review');

        // 11d. Admin stream proof -> Content-Type image/webp + nosniff
        const streamRes = await fetch(`${baseUrl}/api/orders/admin/${order3Id}/proof`, {
            headers: { 'Authorization': 'Bearer valid-admin-jwt' }
        });
        assert.strictEqual(streamRes.status, 200);
        assert.strictEqual(streamRes.headers.get('content-type'), 'image/webp');
        assert.strictEqual(streamRes.headers.get('x-content-type-options'), 'nosniff');

        // 9b. Admin confirm-transfer -> full provisioning
        const okConfirm = await fetch(`${baseUrl}/api/orders/${order3Id}/confirm-transfer`, {
            method: 'POST',
            headers: { 'Authorization': 'Bearer valid-admin-jwt' }
        });
        const okConfirmJson = await okConfirm.json();
        assert.strictEqual(okConfirm.status, 200);
        assert.strictEqual(okConfirmJson.status, 'approved_for_deploy');
        assert.ok(mockDb.projects.get(order3Id).expires_at, 'expires_at wajib terisi setelah confirm-transfer');
        assert.ok(mockDb.invitedEmails.includes('owner3@tokotiga.my.id'));
        console.log('✅ TEST 9, 10, 11, 12 PASSED!\n');

        // -----------------------------------------------------------------
        // [TEST 13] Production Upload tanpa B2 -> 503 Fail-Closed
        // -----------------------------------------------------------------
        console.log('[TEST 13] Uji Production Upload tanpa Kredensial B2 -> 503:');
        process.env.NODE_ENV = 'production';
        process.env.B2_KEY_ID = '';
        process.env.B2_APP_KEY = '';
        const fdProd = new FormData();
        fdProd.append('file', new Blob([validPng], { type: 'image/png' }), 'prod.png');
        const prodUpRes = await fetch(`${baseUrl}/api/upload/proof`, { method: 'POST', body: fdProd });
        assert.strictEqual(prodUpRes.status, 503, 'Production tanpa B2 wajib menolak upload dengan 503');
        process.env.NODE_ENV = 'test';
        process.env.B2_KEY_ID = 'dummy_key';
        process.env.B2_APP_KEY = 'dummy_secret';
        console.log('✅ TEST 13 PASSED!\n');

        // -----------------------------------------------------------------
        // [TEST 14] Cron Expire Overdue Manual Transfers (48 Jam)
        // -----------------------------------------------------------------
        console.log('[TEST 14] Uji Kedaluwarsa Pesanan Transfer Melewati Deadline:');
        mockDb.projects.set('exp-1', {
            id: 'exp-1',
            domain_name: 'telatbayar.com',
            status: 'awaiting_transfer',
            payment_deadline: new Date(Date.now() - 3600 * 1000).toISOString()
        });
        mockDb.projects.set('fresh-1', {
            id: 'fresh-1',
            domain_name: 'barupesan.com',
            status: 'awaiting_transfer',
            payment_deadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString()
        });
        const expRun = await expireOverdueManualTransfers(mockDb);
        assert.strictEqual(expRun.expiredCount, 1);
        assert.strictEqual(mockDb.projects.get('exp-1').status, 'payment_expired');
        assert.strictEqual(mockDb.projects.get('fresh-1').status, 'awaiting_transfer');
        console.log('✅ TEST 14 PASSED!\n');

        // -----------------------------------------------------------------
        // [TEST 15] Static Security Verification js/admin_panel.js
        // -----------------------------------------------------------------
        console.log('[TEST 15] Static Check XSS & Bypass di js/admin_panel.js:');
        const adminJs = fs.readFileSync(path.join(__dirname, '../../js/admin_panel.js'), 'utf8');
        assert.ok(!/onclick="[^"]*\$\{/.test(adminJs), 'Dilarang ada onclick="..." dengan interpolasi ${ di admin_panel.js');
        assert.ok(adminJs.includes('/confirm-transfer'), 'approvePayment wajib memanggil /confirm-transfer');
        assert.ok(!adminJs.includes("window.supabaseClient.from('projects').update"), 'Dilarang fallback update langsung ke Supabase dari admin_panel.js');
        console.log('✅ TEST 15 PASSED!\n');

        console.log('====================================================');
        console.log('🎉 SELURUH 15 PENGUJIAN TRANSFER MANUAL & KEAMANAN BUKTI LULUS 100%!');
        console.log('====================================================');
    } finally {
        process.env.NODE_ENV = prevEnv.NODE_ENV;
        if (prevEnv.B2_KEY_ID !== undefined) process.env.B2_KEY_ID = prevEnv.B2_KEY_ID;
        if (prevEnv.B2_APP_KEY !== undefined) process.env.B2_APP_KEY = prevEnv.B2_APP_KEY;
        if (prevEnv.MOOTA_WEBHOOK_SECRET !== undefined) process.env.MOOTA_WEBHOOK_SECRET = prevEnv.MOOTA_WEBHOOK_SECRET;
        for (const f of cleanupFiles) {
            try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {}
        }
        await new Promise(r => server.close(r));
    }
}

runManualTransferSuite()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error('❌ MANUAL TRANSFER TEST GAGAL:', err);
        process.exit(1);
    });

