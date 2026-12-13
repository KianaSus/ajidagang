const supabaseAdmin = require('../utils/supabase');
const { isAdmin: checkIsAdmin } = require('../utils/roles');

// Middleware 1: Autentikasi Token via Supabase Auth
const authenticateToken = async (req, res, next) => {
    let token = null;
    const authHeader = req.headers['authorization'];
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
        token = req.cookies.token;
    }

    if (!token) {
        return res.status(401).json({ error: 'Akses ditolak: Token otentikasi tidak ditemukan.' });
    }

    try {
        const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
        
        if (error || !user) {
            return res.status(401).json({ error: 'Akses ditolak: Token otentikasi tidak valid atau sudah kadaluarsa.' });
        }
        
        req.user = user;
        next();
    } catch (err) {
        console.error('[Auth Middleware Error]:', err);
        return res.status(401).json({ error: 'Akses ditolak: Gagal memverifikasi sesi.' });
    }
};

// Middleware 1.5: Optional Auth (Mengekstrak token jika ada, tapi tidak error jika tidak ada)
const optionalAuth = async (req, res, next) => {
    let token = null;
    const authHeader = req.headers['authorization'];
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
        token = req.cookies.token;
    }

    if (!token) {
        return next();
    }

    try {
        const { data: { user } } = await supabaseAdmin.auth.getUser(token);
        if (user) req.user = user;
    } catch (err) {
        console.warn('[Optional Auth Warning]:', err.message);
    }
    
    next();
};

// Middleware 2: Role-Based Access Control (RBAC) - Khusus Admin
// [SECURITY FIX] Menggunakan fungsi terpusat isAdmin() dari utils/roles.js
// Hanya memeriksa app_metadata.role — tidak ada hardcoded email whitelist
const requireAdmin = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'Akses ditolak: Identitas pengguna tidak diketahui.' });
    }

    if (!checkIsAdmin(req.user)) {
        return res.status(403).json({ error: 'Akses ditolak: Hanya Administrator yang diizinkan melakukan tindakan ini.' });
    }

    next();
};

module.exports = {
    authenticateToken,
    optionalAuth,
    requireAdmin
};

