const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config(); // Fallback to cwd .env if present
const supabaseAdmin = require('./utils/supabase');

const app = express();
const PORT = process.env.PORT || 5000; // Menggunakan port 5000 agar tidak bentrok dengan frontend di 3000

// Trust proxy saat berjalan di balik Nginx Reverse Proxy
app.set('trust proxy', 1);

// Webhook mutasi bank (Moota) dipasang SEBELUM express.json() agar HMAC-SHA256 dihitung atas raw body byte-exact
const bankWebhookRoutes = require('./routes/bank-webhook');
app.use('/api/webhooks', bankWebhookRoutes(supabaseAdmin));

// Middleware Body Parser (Mendukung upload payload HTML hingga 10MB)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Konfigurasi CORS agar bisa menerima request dari domain resmi, deployment Vercel/Netlify, dan localhost
function normalizeOriginCandidate(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim().replace(/\/+$/, '');
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
}

const getAllowedOrigins = () => {
    const origins = [
        'http://localhost:3000',
        'http://localhost:5000',
        'https://webdagang.my.id',
        'https://www.webdagang.my.id',
        'https://api.webdagang.my.id',
        'https://webdagang.id',
        'https://www.webdagang.id',
        'https://api.webdagang.id',
        'https://hatitiga.com',
        'https://www.hatitiga.com',
        ...(process.env.NODE_ENV === 'production' ? [] : ['https://webdagang.vercel.app', 'https://hatitiga.vercel.app'])
    ];

    const envCandidates = [
        process.env.APP_URL,
        process.env.VERCEL_URL,
        process.env.VERCEL_BRANCH_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
        process.env.URL,
        process.env.DEPLOY_PRIME_URL,
        ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : [])
    ];
    for (const candidate of envCandidates) {
        const normalized = normalizeOriginCandidate(candidate);
        if (normalized && !origins.includes(normalized)) {
            origins.push(normalized);
        }
    }
    return origins;
};

function isTrustedPlatformOrigin(origin, reqHost = '') {
    if (!origin) return true;
    const cleanOrigin = String(origin).trim().replace(/\/+$/, '');
    if (getAllowedOrigins().includes(cleanOrigin)) return true;
    try {
        const url = new URL(cleanOrigin);
        // Izinkan same-origin request pada deployment aktif (Vercel, Netlify, custom domain reverse proxy)
        if (reqHost) {
            const cleanReqHost = String(reqHost).split(',')[0].trim().toLowerCase();
            if (cleanReqHost && url.host.toLowerCase() === cleanReqHost) {
                return true;
            }
        }
        if (
            url.hostname === 'webdagang.my.id' ||
            url.hostname.endsWith('.webdagang.my.id') ||
            url.hostname === 'webdagang.id' ||
            url.hostname.endsWith('.webdagang.id') ||
            (process.env.NODE_ENV !== 'production' && url.hostname.endsWith('.trycloudflare.com'))
        ) {
            return true;
        }
    } catch (e) {
        return false;
    }
    return false;
}

// Public widget endpoints called from customer custom domains without credentials
function isPublicTenantWidgetRequest(req) {
    const reqPath = (req.path || '').replace(/\/+$/, '');
    const method = (req.method || '').toUpperCase();
    if (!['GET', 'POST', 'OPTIONS'].includes(method)) return false;

    if (
        reqPath === '/api/shipping/provinces' ||
        reqPath === '/api/shipping/cities' ||
        reqPath === '/api/shipping/estimate' ||
        reqPath === '/api/shipping/cost' ||
        reqPath.startsWith('/api/shipping/track/')
    ) {
        return true;
    }

    if (/^\/api\/projects\/[^/]+\/leads$/i.test(reqPath)) {
        if (method === 'POST') return true;
        if (method === 'OPTIONS') {
            const requestedMethod = String(req.headers['access-control-request-method'] || '').toUpperCase();
            return !requestedMethod || requestedMethod === 'POST';
        }
    }

    return false;
}

const strictPlatformCors = cors((req, callback) => {
    const origin = req.headers.origin;
    const reqHost = req.headers['x-forwarded-host'] || req.headers.host || '';
    if (isTrustedPlatformOrigin(origin, reqHost)) {
        return callback(null, { origin: true, credentials: true });
    }
    if (process.env.NODE_ENV === 'production') {
        return callback(null, { origin: false, credentials: true });
    }
    console.warn(`⚠️ [CORS] Allowing non-whitelisted origin in dev mode: ${origin}`);
    return callback(null, { origin: true, credentials: true });
});

const publicWidgetCors = cors({
    origin: '*',
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    credentials: false
});

app.use((req, res, next) => {
    const origin = req.headers.origin;
    const reqHost = req.headers['x-forwarded-host'] || req.headers.host || '';
    if (!origin || isTrustedPlatformOrigin(origin, reqHost)) {
        return strictPlatformCors(req, res, next);
    }
    if (isPublicTenantWidgetRequest(req)) {
        return publicWidgetCors(req, res, next);
    }
    if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({ error: 'CORS: Origin not allowed' });
    }
    return strictPlatformCors(req, res, next);
});

// Initialize Supabase Admin Client di-handle oleh utils/supabase.js

// Basic health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'HatiTiga Secure Backend API is running on Port ' + PORT });
});

// Public non-secret client config (hanya meneruskan public pk.* token jika disetel di env)
app.get('/api/config/public', (req, res) => {
    const rawMapbox = (process.env.MAPBOX_ACCESS_TOKEN || '').trim();
    const safePublicMapbox = rawMapbox.startsWith('pk.') ? rawMapbox : '';
    res.json({ mapboxToken: safePublicMapbox });
});

// === IMPORT ROUTES ===
const orderRoutes = require('./routes/orders');
const uploadRoutes = require('./routes/upload'); // Route baru untuk Backblaze B2
const projectRoutes = require('./routes/projects'); // Route untuk profil dan direktori bisnis
const reviewRoutes = require('./routes/reviews'); // Route untuk verified reviews
const shippingRoutes = require('./routes/shipping'); // Route untuk estimasi ongkir (RajaOngkir)
const paymentRoutes = require('./routes/payment'); // Route untuk Xendit Payment
const authRoutes = require('./routes/auth'); // Route untuk Sistem Auth (Invite)
const domainRoutes = require('./routes/domains'); // Route untuk pengecekan domain Fail-Closed

// === MIDDLEWARE ROUTES ===
app.use('/api/orders', orderRoutes(supabaseAdmin));
app.use('/api', uploadRoutes); // Mendaftarkan /api/upload & /api/upload/proof
app.use('/api/projects', projectRoutes); // Mendaftarkan /api/projects
app.use('/api/reviews', reviewRoutes); // Mendaftarkan /api/reviews
app.use('/api/shipping', shippingRoutes); // Mendaftarkan /api/shipping
app.use('/api/payment', paymentRoutes(supabaseAdmin)); // Mendaftarkan /api/payment
app.use('/api/auth', authRoutes(supabaseAdmin)); // Mendaftarkan /api/auth
app.use('/api/domains', domainRoutes(supabaseAdmin)); // Mendaftarkan /api/domains
if (process.env.NODE_ENV !== 'production') {
    app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
        setHeaders: (res) => {
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Content-Security-Policy', 'sandbox');
        }
    })); // Serving file upload lokal khusus non-produksi (sandboxed & nosniff)
}
app.use('/assets', express.static(path.join(__dirname, '../assets')));

// === INITIALIZE AUTONOMOUS SCHEDULER ===
const { initScheduler } = require('./services/reminder-scheduler');

if (require.main === module) {
    const server = app.listen(PORT, '0.0.0.0', () => {
        console.log(`=================================================`);
        console.log(`🛡️  HatiTiga Secure API Server is running on port ${PORT}`);
        console.log(`🔗 API Base URL: http://localhost:${PORT}`);
        console.log(`📡 Server Address:`, server.address());
        console.log(`=================================================`);

        // Inisialisasi worker scheduler latar belakang (pengingat bayar, perpanjangan, SRE heartbeat)
        initScheduler(supabaseAdmin);
    });
}

module.exports = app;
module.exports.isTrustedPlatformOrigin = isTrustedPlatformOrigin;
module.exports.isPublicTenantWidgetRequest = isPublicTenantWidgetRequest;
