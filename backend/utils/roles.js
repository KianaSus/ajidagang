// =========================================================================
// 🔐 HATITIGA — CENTRALIZED ROLE CHECK (SINGLE SOURCE OF TRUTH)
// =========================================================================
// Satu fungsi untuk menentukan apakah user adalah admin.
// SUMBER KEBENARAN: hanya app_metadata.role === 'admin'
// yang di-set via Supabase Admin API (tidak bisa di-set oleh user sendiri).
//
// JANGAN tambahkan hardcoded email whitelist di sini atau di tempat lain.
// Untuk menambah admin baru:
//   supabaseAdmin.auth.admin.updateUserById(userId, { app_metadata: { role: 'admin' } })
// =========================================================================

/**
 * Cek apakah user object memiliki role admin.
 * @param {Object} user - Supabase Auth user object (dari getUser() atau req.user)
 * @returns {boolean}
 */
function isAdmin(user) {
    if (!user) return false;
    
    // Primary check: app_metadata.role (set by Supabase Admin API, NOT user-settable)
    if (user.app_metadata && user.app_metadata.role === 'admin') return true;
    
    return false;
}

module.exports = { isAdmin };
