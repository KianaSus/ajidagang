const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');
const supabaseAdmin = require('../utils/supabase');

// [SECURITY] Rate limiter untuk estimasi ongkir — max 25 request per menit per IP
const shippingLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak permintaan cek ongkir. Silakan coba lagi sebentar.' }
});

// =========================================================================
// 📦 SHIPPING / LOGISTICS API — Multi-Tenant Caching & Graceful Fallback
// =========================================================================

const RAJAONGKIR_API_KEY = process.env.RAJAONGKIR_API_KEY || '';
const RAJAONGKIR_BASE_URL = process.env.RAJAONGKIR_BASE_URL || 'https://api.rajaongkir.com/starter';
const CACHE_TTL_MS = 72 * 60 * 60 * 1000; // 72 Jam
const MAX_MEMORY_CACHE_ENTRIES = 500;

// In-memory LRU Cache
const shippingMemoryCache = new Map();

const FALLBACK_CITIES = [
    { city_id: '151', province_id: '6', province: 'DKI Jakarta', type: 'Kota', city_name: 'Jakarta Barat', postal_code: '11220' },
    { city_id: '152', province_id: '6', province: 'DKI Jakarta', type: 'Kota', city_name: 'Jakarta Pusat', postal_code: '10540' },
    { city_id: '153', province_id: '6', province: 'DKI Jakarta', type: 'Kota', city_name: 'Jakarta Selatan', postal_code: '12230' },
    { city_id: '154', province_id: '6', province: 'DKI Jakarta', type: 'Kota', city_name: 'Jakarta Timur', postal_code: '13330' },
    { city_id: '155', province_id: '6', province: 'DKI Jakarta', type: 'Kota', city_name: 'Jakarta Utara', postal_code: '14140' },
    { city_id: '23', province_id: '9', province: 'Jawa Barat', type: 'Kota', city_name: 'Bandung', postal_code: '40111' },
    { city_id: '55', province_id: '9', province: 'Jawa Barat', type: 'Kota', city_name: 'Bekasi', postal_code: '17121' },
    { city_id: '78', province_id: '9', province: 'Jawa Barat', type: 'Kota', city_name: 'Bogor', postal_code: '16119' },
    { city_id: '115', province_id: '9', province: 'Jawa Barat', type: 'Kota', city_name: 'Depok', postal_code: '16416' },
    { city_id: '457', province_id: '3', province: 'Banten', type: 'Kota', city_name: 'Tangerang Selatan', postal_code: '15435' },
    { city_id: '399', province_id: '10', province: 'Jawa Tengah', type: 'Kota', city_name: 'Semarang', postal_code: '50135' },
    { city_id: '501', province_id: '5', province: 'DI Yogyakarta', type: 'Kota', city_name: 'Yogyakarta', postal_code: '55111' },
    { city_id: '444', province_id: '11', province: 'Jawa Timur', type: 'Kota', city_name: 'Surabaya', postal_code: '60119' },
    { city_id: '256', province_id: '11', province: 'Jawa Timur', type: 'Kota', city_name: 'Malang', postal_code: '65112' },
    { city_id: '114', province_id: '1', province: 'Bali', type: 'Kota', city_name: 'Denpasar', postal_code: '80227' },
    { city_id: '278', province_id: '34', province: 'Sumatera Utara', type: 'Kota', city_name: 'Medan', postal_code: '20228' },
    { city_id: '19', province_id: '15', province: 'Kalimantan Timur', type: 'Kota', city_name: 'Balikpapan', postal_code: '76111' },
    { city_id: '254', province_id: '28', province: 'Sulawesi Selatan', type: 'Kota', city_name: 'Makassar', postal_code: '90111' }
];

function setMemoryCache(key, value) {
    if (shippingMemoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
        const oldestKey = shippingMemoryCache.keys().next().value;
        shippingMemoryCache.delete(oldestKey);
    }
    shippingMemoryCache.set(key, {
        data: value,
        timestamp: Date.now()
    });
}

function getMemoryCache(key) {
    const entry = shippingMemoryCache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
        shippingMemoryCache.delete(key);
        return null;
    }
    // Refresh LRU order
    shippingMemoryCache.delete(key);
    shippingMemoryCache.set(key, entry);
    return entry.data;
}

// Helper: Fetch dari RajaOngkir dengan AbortController timeout (4.5 detik)
async function rajaOngkirRequest(endpoint, method = 'GET', body = null) {
    if (!RAJAONGKIR_API_KEY || RAJAONGKIR_API_KEY.includes('placeholder') || RAJAONGKIR_API_KEY.includes('your_')) {
        throw new Error('RAJAONGKIR_API_KEY belum dikonfigurasi di .env');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    try {
        const options = {
            method,
            signal: controller.signal,
            headers: {
                'key': RAJAONGKIR_API_KEY,
                'Content-Type': 'application/x-www-form-urlencoded'
            }
        };

        if (body && method === 'POST') {
            options.body = new URLSearchParams(body).toString();
        }

        const response = await fetch(`${RAJAONGKIR_BASE_URL}${endpoint}`, options);
        if (!response.ok) {
            const text = await response.text();
            throw new Error(`RajaOngkir API Error (${response.status}): ${text}`);
        }

        const data = await response.json();
        return data.rajaongkir;
    } finally {
        clearTimeout(timeoutId);
    }
}

function buildFallbackRates(origin, destination, weightGrams, courierCode) {
    const weightKg = Math.max(1, Math.ceil((parseInt(weightGrams, 10) || 1000) / 1000));
    const isSameCity = String(origin) === String(destination);
    const basePerKg = isSameCity ? 10000 : 18000;
    const code = (courierCode || 'jne').toUpperCase();

    return [
        {
            courier: code,
            courierName: `Estimasi Kurir ${code} (Standar)`,
            services: [
                {
                    service: 'REG',
                    description: 'Layanan Reguler (Estimasi Otomatis)',
                    cost: basePerKg * weightKg,
                    etd: isSameCity ? '1-2' : '2-4',
                    note: 'Tarif estimasi standar'
                },
                {
                    service: 'KONFIRMASI_WA',
                    description: 'Konfirmasi Ongkir via WhatsApp Admin',
                    cost: 0,
                    etd: 'Dikonfirmasi Penjual',
                    note: 'Bayar ongkir sesuai resi kurir pilihan via WhatsApp'
                }
            ]
        }
    ];
}

// GET /api/shipping/provinces — Daftar provinsi
router.get('/provinces', async (req, res) => {
    try {
        const result = await rajaOngkirRequest('/province');
        res.json({ success: true, provinces: result.results || [] });
    } catch (err) {
        const uniqueProvinces = [];
        const seen = new Set();
        for (const c of FALLBACK_CITIES) {
            if (!seen.has(c.province_id)) {
                seen.add(c.province_id);
                uniqueProvinces.push({ province_id: c.province_id, province: c.province });
            }
        }
        res.json({ success: true, is_fallback: true, provinces: uniqueProvinces });
    }
});

// GET /api/shipping/cities?province=ID — Daftar kota per provinsi
router.get('/cities', async (req, res) => {
    try {
        const provinceId = req.query.province || '';
        const cacheKey = `cities:${provinceId || 'all'}`;
        const cachedCities = getMemoryCache(cacheKey);
        if (cachedCities) {
            return res.json({ success: true, cached: true, cities: cachedCities });
        }

        const endpoint = provinceId ? `/city?province=${provinceId}` : '/city';
        const result = await rajaOngkirRequest(endpoint);
        const cities = result.results || [];
        setMemoryCache(cacheKey, cities);
        res.json({ success: true, cities });
    } catch (err) {
        const provinceId = req.query.province || '';
        const filtered = provinceId
            ? FALLBACK_CITIES.filter(c => c.province_id === String(provinceId))
            : FALLBACK_CITIES;
        res.json({ success: true, is_fallback: true, cities: filtered });
    }
});

// Handler bersama untuk POST /api/shipping/estimate dan POST /api/shipping/cost
async function handleShippingEstimate(req, res) {
    const { origin, destination, weight, courier } = req.body || {};

    if (!origin || !destination || !weight || !courier) {
        return res.status(400).json({
            error: 'Parameter tidak lengkap. Butuh: origin, destination, weight (gram), courier (jne/pos/tiki).'
        });
    }

    const weightInt = Math.max(100, parseInt(weight, 10) || 1000);
    const weightKg = Math.max(1, Math.ceil(weightInt / 1000));
    const courierClean = String(courier).toLowerCase().trim();
    const cacheKey = `${origin}:${destination}:${courierClean}:${weightKg}`;

    // 1. Cek In-Memory LRU Cache (TTL 72 jam)
    const memCached = getMemoryCache(cacheKey);
    if (memCached) {
        return res.json({
            success: true,
            cached: true,
            cache_tier: 'memory',
            origin,
            destination,
            weight: weightInt,
            results: memCached
        });
    }

    // 2. Cek Supabase Cache Table (jika tersedia)
    if (supabaseAdmin) {
        try {
            const minTime = new Date(Date.now() - CACHE_TTL_MS).toISOString();
            const { data: dbCache } = await supabaseAdmin
                .from('shipping_rates_cache')
                .select('results_json, updated_at')
                .eq('cache_key', cacheKey)
                .gte('updated_at', minTime)
                .maybeSingle();

            if (dbCache && dbCache.results_json) {
                setMemoryCache(cacheKey, dbCache.results_json);
                return res.json({
                    success: true,
                    cached: true,
                    cache_tier: 'supabase',
                    origin,
                    destination,
                    weight: weightInt,
                    results: dbCache.results_json
                });
            }
        } catch (dbErr) {
            // Abaikan jika tabel belum dimigrasi
        }
    }

    // 3. Panggil API RajaOngkir dengan timeout 4.5s & fallback ramah UMKM
    try {
        const result = await rajaOngkirRequest('/cost', 'POST', {
            origin: String(origin),
            destination: String(destination),
            weight: weightKg * 1000,
            courier: courierClean
        });

        const costs = result.results || [];
        const formatted = costs.map(c => ({
            courier: c.code?.toUpperCase(),
            courierName: c.name,
            services: (c.costs || []).map(s => ({
                service: s.service,
                description: s.description,
                cost: s.cost?.[0]?.value || 0,
                etd: s.cost?.[0]?.etd || '-',
                note: s.cost?.[0]?.note || ''
            }))
        }));

        setMemoryCache(cacheKey, formatted);

        if (supabaseAdmin) {
            supabaseAdmin
                .from('shipping_rates_cache')
                .upsert({
                    cache_key: cacheKey,
                    origin_city_id: String(origin),
                    destination_city_id: String(destination),
                    courier: courierClean,
                    weight_kg: weightKg,
                    results_json: formatted,
                    updated_at: new Date().toISOString()
                })
                .then(() => {})
                .catch(() => {});
        }

        return res.json({
            success: true,
            cached: false,
            origin,
            destination,
            weight: weightInt,
            results: formatted
        });
    } catch (err) {
        console.warn(`[Shipping] Fallback diaktifkan untuk ${cacheKey}: ${err.message}`);
        const fallbackResults = buildFallbackRates(origin, destination, weightInt, courierClean);
        return res.status(200).json({
            success: true,
            is_fallback: true,
            fallback_reason: 'Estimasi otomatis & opsi konfirmasi WhatsApp diaktifkan.',
            origin,
            destination,
            weight: weightInt,
            results: fallbackResults
        });
    }
}

router.post('/estimate', shippingLimiter, handleShippingEstimate);
router.post('/cost', shippingLimiter, handleShippingEstimate);

// GET /api/shipping/track/:courier/:waybill — Tracking resi
router.get('/track/:courier/:waybill', authenticateToken, async (req, res) => {
    try {
        const { courier, waybill } = req.params;
        if (!courier || !waybill) {
            return res.status(400).json({ error: 'Parameter courier dan waybill wajib diisi.' });
        }

        if (RAJAONGKIR_BASE_URL.includes('/starter')) {
            return res.json({
                success: true,
                message: 'Fitur tracking membutuhkan akun RajaOngkir Pro. Silakan upgrade API key.',
                tracking: {
                    waybill,
                    courier: courier.toUpperCase(),
                    status: 'Fitur belum tersedia di paket Starter',
                    history: []
                }
            });
        }
    } catch (err) {
        console.error('[Shipping] Tracking Error:', err.message);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
