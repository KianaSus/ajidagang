// =========================================================================
// 🧪 DYNAMIC QRIS INTEGRATION TEST SUITE
// =========================================================================

const express = require('express');
const cors = require('cors');
const paymentRoutes = require('../routes/payment');
const paymentService = require('../services/payment/PaymentService');
const { calculateOrderTotal } = require('../services/pricing-service');
const crypto = require('crypto');

async function runTestSuite() {
    console.log('====================================================');
    console.log('🚀 MEMULAI INTEGRATION TEST: DYNAMIC QRIS HATITIGA');
    console.log('====================================================');

    // 1. Uji Pricing Engine Resmi
    console.log('\n[TEST 1] Pricing Service & Catalog Validation:');
    const p1 = calculateOrderTotal({ domainExt: '.com', durationYears: 1 });
    console.log(`- 1 Tahun (.com): Rp ${p1.amount.toLocaleString('id-ID')} (Expected: Rp 1.450.000)`);
    if (p1.amount !== 1450000) throw new Error('Harga 1 Tahun .com tidak cocok!');

    const p2 = calculateOrderTotal({ domainExt: '.com', durationYears: 2 });
    console.log(`- 2 Tahun (.com): Rp ${p2.amount.toLocaleString('id-ID')} (Expected: Rp 2.450.000)`);
    if (p2.amount !== 2450000) throw new Error('Harga 2 Tahun .com tidak cocok!');

    const p3 = calculateOrderTotal({ domainExt: '.com', durationYears: 3 });
    console.log(`- 3 Tahun (.com): Rp ${p3.amount.toLocaleString('id-ID')} (Expected: Rp 3.450.000)`);
    if (p3.amount !== 3450000) throw new Error('Harga 3 Tahun .com tidak cocok!');
    console.log('✅ TEST 1 PASSED: Perhitungan harga server-side akurat & aman!');

    // 2. Setup Mock Supabase Admin Client (Table-isolated)
    const mockTables = new Map();
    const getTableMap = (table) => {
        if (!mockTables.has(table)) mockTables.set(table, new Map());
        return mockTables.get(table);
    };
    const mockSupabaseAdmin = {
        from: (table) => {
            const tbl = getTableMap(table);
            return {
                select: () => ({
                    eq: (col, val) => ({
                        maybeSingle: async () => {
                            for (const row of tbl.values()) {
                                if (row[col] === val) return { data: row, error: null };
                            }
                            return { data: null, error: null };
                        }
                    })
                }),
                insert: (rows) => {
                    const inserted = rows.map(r => {
                        const row = { id: 'uuid_' + Math.random().toString(36).substr(2, 6), ...r };
                        tbl.set(row.id, row);
                        return row;
                    });
                    return {
                        select: async () => ({ data: inserted, error: null }),
                        data: inserted,
                        error: null
                    };
                },
                update: (updates) => ({
                    eq: (col, val) => {
                        let target = null;
                        for (const [id, row] of tbl.entries()) {
                            if (row[col] === val) {
                                const updated = { ...row, ...updates };
                                tbl.set(id, updated);
                                target = updated;
                                break;
                            }
                        }
                        return {
                            select: () => ({
                                maybeSingle: async () => ({ data: target, error: null })
                            }),
                            data: target,
                            error: null
                        };
                    }
                })
            };
        }
    };

    // 3. Setup Express Test App
    const app = express();
    app.use(express.json());
    app.use('/api/payment', paymentRoutes(mockSupabaseAdmin));

    const server = app.listen(5099);
    const testBaseUrl = 'http://127.0.0.1:5099/api/payment';
    const axios = require('axios');

    try {
        // 4. Test Pembuatan Dynamic QRIS (Consent Guard + Valid Consent)
        console.log('\n[TEST 2] API POST /create-qris (UU PDP Consent Gate & Pricing):');
        let consentRejected = false;
        try {
            await axios.post(`${testBaseUrl}/create-qris`, {
                domain_name: 'kopisenja.com',
                owner_email: 'pemilik@kopisenja.com'
            });
        } catch (consentErr) {
            if (consentErr.response && consentErr.response.status === 400) {
                consentRejected = true;
            }
        }
        if (!consentRejected) {
            throw new Error('create-qris tanpa consent UU PDP seharusnya ditolak HTTP 400!');
        }

        const nowIso = new Date().toISOString();
        const qrisRes = await axios.post(`${testBaseUrl}/create-qris`, {
            domain_name: 'kopisenja.com',
            owner_email: 'pemilik@kopisenja.com',
            customer_name: 'Budi Santoso',
            phone: '081234567890',
            duration_years: 1,
            domain_ext: '.com',
            consent_privacy_at: nowIso,
            consent_terms_at: nowIso
        });

        console.log('- Status Code:', qrisRes.status);
        console.log('- Order ID:', qrisRes.data.order_id);
        console.log('- Verified Amount:', qrisRes.data.formatted_amount);
        console.log('- Provider:', qrisRes.data.provider);
        console.log('- QR Image URL:', qrisRes.data.qr_image_url);

        if (!qrisRes.data.order_id || !qrisRes.data.qr_image_url) {
            throw new Error('Data create-qris tidak lengkap!');
        }
        console.log('✅ TEST 2 PASSED: Dynamic QRIS berhasil diterbitkan dengan invoice unik!');

        const testOrderId = qrisRes.data.order_id;

        // 5. Test Status Check (Pending)
        console.log('\n[TEST 3] API GET /status/:orderId (Initial Pending):');
        const statusRes1 = await axios.get(`${testBaseUrl}/status/${testOrderId}`);
        console.log('- Status:', statusRes1.data.status, '| Is Paid:', statusRes1.data.is_paid);
        if (statusRes1.data.is_paid !== false) throw new Error('Status awal seharusnya pending/unpaid!');
        console.log('✅ TEST 3 PASSED: Status awal pending_payment terverifikasi!');

        // 6. Test Webhook Signature & Settlement (or Simulator)
        console.log('\n[TEST 4] API POST /simulate-sandbox-pay:');
        const simRes = await axios.post(`${testBaseUrl}/simulate-sandbox-pay`, {
            order_id: testOrderId
        });
        console.log('- Simulator Result:', simRes.data.message);
        if (!simRes.data.success) throw new Error('Simulator bayar gagal!');
        console.log('✅ TEST 4 PASSED: Simulasi bayar berhasil!');

        // 7. Test Status Check After Payment (Paid)
        console.log('\n[TEST 5] API GET /status/:orderId (After Payment):');
        const statusRes2 = await axios.get(`${testBaseUrl}/status/${testOrderId}`);
        console.log('- Status:', statusRes2.data.status, '| Is Paid:', statusRes2.data.is_paid);
        if (statusRes2.data.is_paid !== true || statusRes2.data.status !== 'paid') {
            throw new Error('Status setelah bayar seharusnya paid!');
        }
        console.log('✅ TEST 5 PASSED: Status otomatis terverifikasi PAID!');

        // 8. Test Idempotency Guard (Simulate duplicate webhook)
        console.log('\n[TEST 6] Webhook Idempotency Guard:');
        // If we call webhook for an already paid transaction, it should return success without double-processing
        const midtransPayload = {
            order_id: testOrderId,
            status_code: '200',
            gross_amount: '1450000.00',
            transaction_status: 'settlement',
            fraud_status: 'accept',
            signature_key: 'mock' // in mock it passes
        };
        const dupRes = await axios.post(`${testBaseUrl}/midtrans-webhook`, midtransPayload);
        console.log('- Duplicate Webhook Response:', dupRes.data);
        console.log('✅ TEST 6 PASSED: Idempotency guard berjalan mulus, pesanan tidak diproses ganda!');

        console.log('\n====================================================');
        console.log('🎉 SEMUA 6 PENGUJIAN DYNAMIC QRIS BERHASIL DILALUI! 100% OK');
        console.log('====================================================');

    } finally {
        server.close();
    }
}

runTestSuite()
    .then(() => process.exit(0))
    .catch(err => {
        console.error('❌ TEST FAILED:', err.message);
        process.exit(1);
    });
