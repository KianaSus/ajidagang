// supabase_client.js
// Initialize Supabase Client
const SUPABASE_URL = 'https://fawppqhuqihcafgszmje.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZhd3BwcWh1cWloY2FmZ3N6bWplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM5NDQ2MzAsImV4cCI6MjA5OTUyMDYzMH0.iZ90UK6IKVtwyxlFrlBzlUEmA8PdD0Ogw-90NMPWHHM'; // ORIGINAL ANON KEY UNTUK KEAMANAN FRONTEND

// We assume window.supabase is available from the CDN import
const supabaseInstance = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Attach to window so other scripts can access it easily
window.supabaseClient = supabaseInstance;

// =========================================================================
// 🌐 KONFIGURASI SERVER PUSAT (LINUX MINT HUB ENDPOINT)
// =========================================================================
// Jika Anda mengakses dari HP atau laptop Windows lain dan ingin semua request
// tertuju ke laptop Linux Mint Anda, isi alamat IP LAN Linux Mint Anda di sini:
// Contoh: window.LINUX_MINT_IP = "192.168.1.15";
window.LINUX_MINT_IP = ""; // Kosongkan ("") jika menggunakan autodeteksi Nginx LAN

window.getBackendApiUrl = function() {
    if (window.CUSTOM_BACKEND_API_URL && window.CUSTOM_BACKEND_API_URL.trim() !== "") {
        return window.CUSTOM_BACKEND_API_URL.trim().replace(/\/+$/, '');
    }
    if (window.LINUX_MINT_IP && window.LINUX_MINT_IP.trim() !== "") {
        return `http://${window.LINUX_MINT_IP.trim()}:5000`;
    }
    // [PUBLIC CLOUDFLARE / VERCEL / NETLIFY / PRODUCTION DOMAIN SUPPORT]
    // Jika diakses lewat domain publik ber-SSL (misal: webdagang.my.id / webdagang.id / *.vercel.app / *.netlify.app)
    if (window.location.hostname && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1' && window.location.protocol !== 'file:') {
        const host = window.location.hostname.toLowerCase();
        // Pada Vercel, Netlify, atau Cloudflare Pages, API di-proxy pada origin yang sama (/api/*)
        if (host.endsWith('.vercel.app') || host.endsWith('.netlify.app') || host.endsWith('.pages.dev')) {
            return window.location.origin;
        }
        if (
            host === 'webdagang.id' || host === 'www.webdagang.id' || host === 'app.webdagang.id' ||
            host === 'webdagang.my.id' || host === 'www.webdagang.my.id' || host === 'app.webdagang.my.id'
        ) {
            const rootDomain = host.replace(/^(www\.|app\.)/, '');
            return `${window.location.protocol}//api.${rootDomain}`;
        }
        // Jika diakses melalui reverse-proxy Nginx / Host domain lain
        return window.location.origin;
    }
    // [LOCAL DEVELOPMENT ON PORT 3000]
    if (window.location.protocol !== 'file:' && window.location.port === '3000') {
        return 'http://localhost:5000';
    }
    if (window.location.protocol === 'file:' || window.location.origin.includes('localhost')) {
        return 'http://localhost:5000';
    }
    return `${window.location.protocol}//${window.location.hostname}:5000`;
};
// =========================================================================
