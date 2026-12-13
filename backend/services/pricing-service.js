// =========================================================================
// HATITIGA PRICING SERVICE (SINGLE SOURCE OF TRUTH)
// [SECURITY RULE] Harga selalu dihitung di backend berdasarkan katalog resmi.
// Frontend hanya mengirimkan durasi tahun, ekstensi domain, service tier, & kode kupon.
// =========================================================================

const crypto = require('crypto');

const OFFICIAL_CATALOG = {
    domainPrices: {
        '.com': 150000,
        '.id': 250000,
        '.my.id': 50000,
        '.co.id': 300000
    },
    base: {
        setupFee: 300000,
        managedSetupConciergeFee: 400000,
        hostingPerYear: 500000,
        templatePerYear: 300000,
        supportPerYear: 200000,
        minNetOperatingFloorPerYear: 450000
    },
    discounts: {
        1: 0,
        2: 150000,
        3: 300000
    },
    fixedPackages: {
        'starter_1y': 1450000,
        'business_1y': 1450000,
        'business_2y': 2450000,
        'pro_3y': 3450000
    }
};

function normalizeServiceTier(serviceTier) {
    return String(serviceTier || 'diy').toLowerCase().trim() === 'managed_setup'
        ? 'managed_setup'
        : 'diy';
}

function evaluateCouponRecord(couponRecord, context = {}) {
    if (!couponRecord || typeof couponRecord !== 'object') {
        return { valid: false, discountAmount: 0, reason: 'Kupon tidak ditemukan.' };
    }

    const code = String(couponRecord.code || '').toUpperCase().trim();
    if (!code || couponRecord.is_active === false) {
        return { valid: false, discountAmount: 0, reason: 'Kode kupon sudah tidak aktif.' };
    }

    if (couponRecord.expires_at) {
        const expMs = Date.parse(couponRecord.expires_at);
        if (!Number.isNaN(expMs) && expMs <= Date.now()) {
            return { valid: false, discountAmount: 0, reason: 'Kode kupon sudah kadaluarsa.' };
        }
    }

    const maxUses = couponRecord.max_uses !== null && couponRecord.max_uses !== undefined
        ? Number(couponRecord.max_uses)
        : null;
    const usedCount = Number(couponRecord.used_count || 0);
    if (maxUses !== null && Number.isFinite(maxUses) && usedCount >= maxUses) {
        return { valid: false, discountAmount: 0, reason: 'Kuota pemakaian kode kupon telah habis.' };
    }

    const minYears = Math.max(parseInt(couponRecord.min_years, 10) || 1, 1);
    const years = Math.max(parseInt(context.durationYears, 10) || 1, 1);
    if (years < minYears) {
        return { valid: false, discountAmount: 0, reason: `Kupon ${code} berlaku untuk minimal ${minYears} tahun layanan.` };
    }

    if (Array.isArray(couponRecord.allowed_packages) && couponRecord.allowed_packages.length > 0 && context.packageId) {
        if (!couponRecord.allowed_packages.includes(context.packageId)) {
            return { valid: false, discountAmount: 0, reason: 'Kupon tidak berlaku untuk paket yang dipilih.' };
        }
    }

    const subtotal = Math.max(Number(context.subtotal || 0), 0);
    const val = Math.max(Number(couponRecord.discount_value || 0), 0);
    let rawDiscount = 0;

    if (couponRecord.discount_type === 'percentage') {
        const safePct = Math.min(val, 80);
        rawDiscount = Math.round((subtotal * safePct) / 100);
    } else if (couponRecord.discount_type === 'fixed_idr') {
        rawDiscount = Math.round(val);
    } else {
        return { valid: false, discountAmount: 0, reason: 'Tipe diskon kupon tidak dikenali.' };
    }

    return {
        valid: rawDiscount > 0,
        code,
        affiliateCode: couponRecord.affiliate_code || null,
        discountAmount: rawDiscount,
        reason: null
    };
}

/**
 * Menghitung total tagihan pembelian baru secara konsisten untuk seluruh TLD:
 * - .my.id (1Y DIY): Rp 1.350.000 | (2Y): Rp 2.250.000 | (3Y): Rp 3.150.000
 * - .com   (1Y DIY): Rp 1.450.000 | (2Y): Rp 2.450.000 | (3Y): Rp 3.450.000
 * - .id    (1Y DIY): Rp 1.550.000 | (2Y): Rp 2.650.000 | (3Y): Rp 3.750.000
 * - .co.id (1Y DIY): Rp 1.600.000 | (2Y): Rp 2.750.000 | (3Y): Rp 3.900.000
 * - Paket Terima Beres (managed_setup): +Rp 400.000 satu kali di awal.
 */
function calculateOrderTotal(options = {}) {
    const {
        domainExt = '.com',
        durationYears = 1,
        packageId = null,
        serviceTier = 'diy',
        couponRecord = null
    } = options;

    const ext = (domainExt || '.com').toLowerCase().trim();
    const normalizedExt = ext.startsWith('.') ? ext : `.${ext}`;
    const domainPrice = Object.prototype.hasOwnProperty.call(OFFICIAL_CATALOG.domainPrices, normalizedExt)
        ? OFFICIAL_CATALOG.domainPrices[normalizedExt]
        : OFFICIAL_CATALOG.domainPrices['.com'];

    const years = Math.min(Math.max(parseInt(durationYears, 10) || 1, 1), 3);
    const normalizedTier = normalizeServiceTier(serviceTier);
    const managedSetupFee = normalizedTier === 'managed_setup'
        ? OFFICIAL_CATALOG.base.managedSetupConciergeFee
        : 0;

    const recurringPerYear = domainPrice +
        OFFICIAL_CATALOG.base.hostingPerYear +
        OFFICIAL_CATALOG.base.templatePerYear +
        OFFICIAL_CATALOG.base.supportPerYear;

    const multiYearDiscount = OFFICIAL_CATALOG.discounts[years] || 0;
    let subtotalBeforeCoupon = OFFICIAL_CATALOG.base.setupFee + (recurringPerYear * years) - multiYearDiscount;

    if (packageId && OFFICIAL_CATALOG.fixedPackages[packageId]) {
        subtotalBeforeCoupon = OFFICIAL_CATALOG.fixedPackages[packageId];
    }

    subtotalBeforeCoupon += managedSetupFee;

    // Margin floor guard: net price must never drop below domain HPP + operating floor + concierge fee
    const minFloor = ((domainPrice + OFFICIAL_CATALOG.base.minNetOperatingFloorPerYear) * years) + managedSetupFee;

    let couponDiscount = 0;
    let appliedCouponCode = null;
    let affiliateCode = null;

    if (couponRecord) {
        const evalRes = evaluateCouponRecord(couponRecord, {
            durationYears: years,
            packageId,
            subtotal: subtotalBeforeCoupon
        });
        if (evalRes.valid) {
            const maxAllowedDiscount = Math.max(subtotalBeforeCoupon - minFloor, 0);
            couponDiscount = Math.min(evalRes.discountAmount, maxAllowedDiscount);
            appliedCouponCode = evalRes.code;
            affiliateCode = evalRes.affiliateCode;
        }
    }

    const finalAmount = Math.max(subtotalBeforeCoupon - couponDiscount, minFloor);

    return {
        amount: finalAmount,
        subtotalBeforeCoupon,
        currency: 'IDR',
        durationYears: years,
        domainExt: normalizedExt,
        domainPrice,
        serviceTier: normalizedTier,
        managedSetupFee,
        couponCode: appliedCouponCode,
        couponDiscount,
        affiliateCode,
        minFloor,
        renewalTotal: recurringPerYear,
        breakdown: {
            setupFee: OFFICIAL_CATALOG.base.setupFee,
            managedSetupFee,
            domainPricePerYear: domainPrice,
            hostingPricePerYear: OFFICIAL_CATALOG.base.hostingPerYear,
            templatePricePerYear: OFFICIAL_CATALOG.base.templatePerYear,
            supportPricePerYear: OFFICIAL_CATALOG.base.supportPerYear,
            discount: multiYearDiscount,
            couponDiscount
        }
    };
}

/**
 * Menghitung tagihan perpanjangan tahunan (tanpa biaya setup awal & tanpa biaya setup concierge)
 */
function calculateRenewalTotal(options = {}) {
    const { domainExt = '.com', durationYears = 1 } = options;
    const ext = (domainExt || '.com').toLowerCase().trim();
    const normalizedExt = ext.startsWith('.') ? ext : `.${ext}`;
    const domainPrice = Object.prototype.hasOwnProperty.call(OFFICIAL_CATALOG.domainPrices, normalizedExt)
        ? OFFICIAL_CATALOG.domainPrices[normalizedExt]
        : OFFICIAL_CATALOG.domainPrices['.com'];

    const years = Math.min(Math.max(parseInt(durationYears, 10) || 1, 1), 3);
    const recurringPerYear = domainPrice +
        OFFICIAL_CATALOG.base.hostingPerYear +
        OFFICIAL_CATALOG.base.templatePerYear +
        OFFICIAL_CATALOG.base.supportPerYear;
    const discount = OFFICIAL_CATALOG.discounts[years] || 0;
    const amount = (recurringPerYear * years) - discount;

    return {
        amount,
        currency: 'IDR',
        durationYears: years,
        domainExt: normalizedExt,
        domainPrice,
        recurringPerYear,
        discount,
        breakdown: {
            setupFee: 0,
            domainPricePerYear: domainPrice,
            hostingPricePerYear: OFFICIAL_CATALOG.base.hostingPerYear,
            templatePricePerYear: OFFICIAL_CATALOG.base.templatePerYear,
            supportPricePerYear: OFFICIAL_CATALOG.base.supportPerYear,
            discount
        }
    };
}

async function validateCouponFromDb(supabaseAdmin, rawCode, pricingOptions = {}) {
    const cleanCode = String(rawCode || '').toUpperCase().trim();
    if (!cleanCode) {
        return { valid: false, reason: 'Kode kupon kosong.' };
    }
    if (!/^[A-Z0-9_-]{3,32}$/.test(cleanCode)) {
        return { valid: false, reason: 'Format kode kupon tidak valid.' };
    }
    if (!supabaseAdmin || typeof supabaseAdmin.from !== 'function') {
        return { valid: false, reason: 'Layanan validasi kupon tidak tersedia.' };
    }

    try {
        const { data: couponRow, error } = await supabaseAdmin
            .from('coupons')
            .select('*')
            .eq('code', cleanCode)
            .maybeSingle();

        if (error || !couponRow) {
            return { valid: false, reason: 'Kode kupon tidak ditemukan.' };
        }

        const basePricing = calculateOrderTotal({
            ...pricingOptions,
            couponRecord: null
        });

        const check = evaluateCouponRecord(couponRow, {
            durationYears: basePricing.durationYears,
            packageId: pricingOptions.packageId || null,
            subtotal: basePricing.subtotalBeforeCoupon
        });

        if (!check.valid) {
            return { valid: false, reason: check.reason || 'Kupon tidak dapat digunakan.' };
        }

        const discountedPricing = calculateOrderTotal({
            ...pricingOptions,
            couponRecord: couponRow
        });

        if (discountedPricing.couponDiscount <= 0) {
            return { valid: false, reason: 'Harga paket sudah berada pada batas promo terendah.' };
        }

        return {
            valid: true,
            couponRecord: couponRow,
            code: discountedPricing.couponCode,
            discountAmount: discountedPricing.couponDiscount,
            pricing: discountedPricing
        };
    } catch (err) {
        return { valid: false, reason: 'Gagal memvalidasi kode kupon.' };
    }
}

async function redeemCouponOnSettlement(supabaseAdmin, rawCode) {
    const cleanCode = String(rawCode || '').toUpperCase().trim();
    if (!cleanCode || !supabaseAdmin) return { redeemed: false };

    if (typeof supabaseAdmin.rpc === 'function') {
        try {
            const { data, error } = await supabaseAdmin.rpc('redeem_coupon_atomic', {
                coupon_code_input: cleanCode
            });
            if (!error && Array.isArray(data) && data.length > 0) {
                return { redeemed: true, usedCount: data[0].used_count };
            }
            if (!error && Array.isArray(data) && data.length === 0) {
                return { redeemed: false, reason: 'quota_exhausted_or_inactive' };
            }
        } catch (_) {
            // Fall through to conditional update when RPC is absent in test mocks
        }
    }

    if (typeof supabaseAdmin.from === 'function') {
        try {
            const { data: row } = await supabaseAdmin
                .from('coupons')
                .select('*')
                .eq('code', cleanCode)
                .maybeSingle();
            if (!row || row.is_active === false) return { redeemed: false };
            if (row.max_uses !== null && row.max_uses !== undefined && Number(row.used_count || 0) >= Number(row.max_uses)) {
                return { redeemed: false, reason: 'quota_exhausted' };
            }
            const nextCount = Number(row.used_count || 0) + 1;
            await supabaseAdmin
                .from('coupons')
                .update({ used_count: nextCount, updated_at: new Date().toISOString() })
                .eq('code', cleanCode);
            return { redeemed: true, usedCount: nextCount };
        } catch (_) {}
    }

    return { redeemed: false };
}

const inFlightExpectedAmounts = new Map(); // expectedAmount -> timestamp ms (mencegah race condition intra-proses sebelum insert DB)

function cleanupInFlightAmounts(ttlMs = 15000) {
    const cutoff = Date.now() - ttlMs;
    for (const [amt, ts] of inFlightExpectedAmounts.entries()) {
        if (ts < cutoff) inFlightExpectedAmounts.delete(amt);
    }
}

async function allocateUniqueCode(supabaseAdmin, options = {}) {
    const baseAmount = Math.round(Number(options.baseAmount || 0));
    const minFloor = Math.round(Number(options.minFloor || 0));
    const configuredMax = Math.min(
        Math.max(parseInt(options.maxCode ?? process.env.UNIQUE_CODE_MAX ?? '499', 10) || 499, 1),
        999
    );
    const headroom = Math.max(0, baseAmount - minFloor);
    const effectiveMax = Math.min(configuredMax, headroom);

    if (effectiveMax < 1) {
        return {
            uniqueCode: 0,
            expectedAmount: baseAmount
        };
    }

    cleanupInFlightAmounts();
    const usedAmounts = new Set(inFlightExpectedAmounts.keys());
    if (options.excludeAmounts && typeof options.excludeAmounts[Symbol.iterator] === 'function') {
        for (const a of options.excludeAmounts) usedAmounts.add(Number(a));
    }

    if (supabaseAdmin && typeof supabaseAdmin.from === 'function') {
        try {
            const q = supabaseAdmin
                .from('projects')
                .select('expected_amount, status, live_content');
            const res = (q && typeof q.in === 'function')
                ? await q.in('status', ['awaiting_transfer', 'payment_review'])
                : await q;
            const rows = (res && Array.isArray(res.data)) ? res.data : [];
            for (const row of rows) {
                if (!row) continue;
                if (row.status && !['awaiting_transfer', 'payment_review'].includes(row.status)) continue;
                const amt = Number(row.expected_amount || row.live_content?.expectedAmount || 0);
                if (amt > 0) usedAmounts.add(amt);
            }
        } catch (_) {
            // Abaikan error kueri pada mock minimal; proteksi DB unique index tetap menjaga saat insert
        }
    }

    const availableCodes = [];
    for (let code = 1; code <= effectiveMax; code++) {
        const candidate = baseAmount - code;
        if (candidate >= minFloor && !usedAmounts.has(candidate)) {
            availableCodes.push(code);
        }
    }

    if (availableCodes.length === 0) {
        throw Object.assign(
            new Error('Seluruh slot kode unik sementara terisi penuh. Silakan coba beberapa menit lagi atau gunakan QRIS instan.'),
            { statusCode: 503, code: 'unique_code_exhausted' }
        );
    }

    const chosenCode = availableCodes[crypto.randomInt(0, availableCodes.length)];
    const expectedAmount = baseAmount - chosenCode;
    inFlightExpectedAmounts.set(expectedAmount, Date.now());

    return {
        uniqueCode: chosenCode,
        expectedAmount
    };
}

function generateOrderId(prefix = 'HTW') {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `${prefix}-${year}${month}${day}-${randomHex}`;
}

module.exports = {
    OFFICIAL_CATALOG,
    normalizeServiceTier,
    evaluateCouponRecord,
    calculateOrderTotal,
    calculateRenewalTotal,
    validateCouponFromDb,
    redeemCouponOnSettlement,
    allocateUniqueCode,
    generateOrderId
};
