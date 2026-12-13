// =========================================================================
// HATITIGA BANK MUTATION WEBHOOK ROUTER (MOOTA HMAC-SHA256)
// =========================================================================

const express = require('express');
const crypto = require('crypto');
const { markOrderPaid } = require('../services/manual-transfer-service');

const inFlightMutations = new Set();

function verifyMootaHmac(rawBuffer, incomingSignature, secret) {
    if (!secret || !incomingSignature || typeof incomingSignature !== 'string') {
        return false;
    }
    const cleanSig = incomingSignature.trim().toLowerCase();
    const expectedHex = crypto.createHmac('sha256', secret).update(rawBuffer).digest('hex').toLowerCase();
    const bufA = Buffer.from(cleanSig, 'utf8');
    const bufB = Buffer.from(expectedHex, 'utf8');
    if (bufA.length !== bufB.length) {
        return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
}

function normalizeMutationList(parsedBody) {
    if (Array.isArray(parsedBody)) return parsedBody;
    if (parsedBody && Array.isArray(parsedBody.mutations)) return parsedBody.mutations;
    if (parsedBody && Array.isArray(parsedBody.data)) return parsedBody.data;
    if (parsedBody && typeof parsedBody === 'object' && (parsedBody.amount !== undefined || parsedBody.mutation_id !== undefined)) {
        return [parsedBody];
    }
    return [];
}

module.exports = (supabaseAdmin) => {
    const router = express.Router();

    router.post('/moota', express.raw({ type: '*/*', limit: '256kb' }), async (req, res) => {
        const secret = (process.env.MOOTA_WEBHOOK_SECRET || '').trim();
        if (!secret) {
            return res.status(503).json({
                error: 'Webhook mutasi bank belum dikonfigurasi (MOOTA_WEBHOOK_SECRET kosong).'
            });
        }

        const rawBuffer = Buffer.isBuffer(req.body)
            ? req.body
            : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || ''), 'utf8');

        const sigHeaderName = (process.env.MOOTA_SIGNATURE_HEADER || 'signature').toLowerCase().trim();
        const incomingSig = req.headers[sigHeaderName] || req.headers['signature'] || '';

        if (!verifyMootaHmac(rawBuffer, incomingSig, secret)) {
            return res.status(401).json({ error: 'Signature webhook mutasi bank tidak valid.' });
        }

        let parsedBody;
        try {
            parsedBody = JSON.parse(rawBuffer.toString('utf8'));
        } catch (parseErr) {
            return res.status(400).json({ error: 'Payload JSON webhook mutasi tidak valid.' });
        }

        const items = normalizeMutationList(parsedBody);
        let processed = 0;
        let matched = 0;
        let unmatched = 0;
        let ambiguous = 0;
        let idempotentSkips = 0;

        for (const m of items) {
            if (!m || typeof m !== 'object') continue;
            const direction = String(m.type || m.direction || 'CR').toUpperCase().trim();
            if (direction !== 'CR' && direction !== 'CREDIT') continue;

            const amount = Math.round(Number(m.amount || 0));
            if (!Number.isFinite(amount) || amount <= 0) continue;

            const rawId = m.mutation_id || m.id || '';
            const providerMutationId = rawId
                ? String(rawId).slice(0, 120)
                : `hash_${crypto.createHash('sha256').update(JSON.stringify(m)).digest('hex').slice(0, 24)}`;

            const flightKey = `moota:${providerMutationId}`;
            if (inFlightMutations.has(flightKey)) {
                idempotentSkips++;
                continue;
            }
            inFlightMutations.add(flightKey);

            try {
                // Cek idempotensi di database terlebih dahulu
                let existingMutation = null;
                try {
                    const existQ = supabaseAdmin
                        .from('bank_mutations')
                        .select('id, match_status');
                    if (existQ && typeof existQ.eq === 'function') {
                        const q2 = existQ.eq('provider', 'moota');
                        const q3 = (q2 && typeof q2.eq === 'function') ? q2.eq('provider_mutation_id', providerMutationId) : q2;
                        if (q3 && typeof q3.maybeSingle === 'function') {
                            const { data } = await q3.maybeSingle();
                            existingMutation = data || null;
                        }
                    }
                } catch (_) {}

                if (existingMutation) {
                    idempotentSkips++;
                    continue;
                }

                // Cari kandidat order yang menunggu transfer dengan nominal tepat sama
                let candidates = [];
                try {
                    const projQ = supabaseAdmin.from('projects').select('*');
                    const projRes = (projQ && typeof projQ.in === 'function')
                        ? await projQ.in('status', ['awaiting_transfer', 'payment_review', 'payment_expired'])
                        : await projQ;
                    const rows = (projRes && Array.isArray(projRes.data)) ? projRes.data : [];
                    const nowMs = Date.now();
                    const expiredWindowMs = 72 * 3600 * 1000;

                    candidates = rows.filter((p) => {
                        if (!p) return false;
                        if (!['awaiting_transfer', 'payment_review', 'payment_expired'].includes(p.status)) return false;
                        const expected = Math.round(Number(p.expected_amount || p.live_content?.expectedAmount || 0));
                        if (expected !== amount) return false;
                        if (p.status === 'payment_expired') {
                            const dl = Date.parse(p.payment_deadline || p.live_content?.paymentDeadline || p.created_at || '');
                            if (!Number.isNaN(dl) && nowMs - dl > expiredWindowMs) {
                                return false;
                            }
                        }
                        return true;
                    });
                } catch (_) {}

                let matchStatus = 'unmatched';
                let matchedProjectId = null;

                if (candidates.length === 1) {
                    matchStatus = 'matched';
                    matchedProjectId = candidates[0].id;
                } else if (candidates.length > 1) {
                    matchStatus = 'ambiguous';
                }

                const mutRow = {
                    provider: 'moota',
                    provider_mutation_id: providerMutationId,
                    bank_account: String(m.account_number || m.bank_id || m.bank_type || '').slice(0, 80) || null,
                    amount,
                    direction: 'CR',
                    description: String(m.description || m.note || '').slice(0, 500) || null,
                    mutation_at: m.date || m.created_at || new Date().toISOString(),
                    match_status: matchStatus,
                    matched_project_id: matchedProjectId,
                    raw: m
                };

                const insertRes = await supabaseAdmin.from('bank_mutations').insert([mutRow]);
                if (insertRes && insertRes.error) {
                    if (insertRes.error.code === '23505') {
                        idempotentSkips++;
                        continue;
                    }
                    throw new Error(insertRes.error.message || 'Gagal mencatat mutasi bank');
                }

                processed++;
                if (matchStatus === 'matched' && matchedProjectId) {
                    await markOrderPaid(supabaseAdmin, matchedProjectId, {
                        source: 'moota',
                        reference: providerMutationId,
                        actorEmail: 'system:moota-webhook',
                        verifiedAmount: amount
                    });
                    matched++;
                } else if (matchStatus === 'ambiguous') {
                    ambiguous++;
                } else {
                    unmatched++;
                }
            } finally {
                inFlightMutations.delete(flightKey);
            }
        }

        return res.status(200).json({
            success: true,
            processed,
            matched,
            unmatched,
            ambiguous,
            idempotent_skips: idempotentSkips
        });
    });

    return router;
};

