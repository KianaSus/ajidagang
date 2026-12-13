// =========================================================================
// 🏢 HATITIGA SITE CONFIGURATION — SUMBER DATA PUSAT
// =========================================================================
// File ini adalah satu-satunya sumber kebenaran untuk data bisnis HatiTiga.
// Semua komponen (footer, halaman legal, dsb.) membaca dari sini.
// ISI DATA REAL ANDA di field yang masih kosong sebelum go-live.
// =========================================================================

const HATITIGA_CONFIG = {
    company: {
        legalName: 'HatiTiga',
        brandUrl: 'webdagang.id',
        fullUrl: 'https://webdagang.id',
        // ⬇️ ISI ALAMAT OPERASIONAL REAL ANDA
        operationalAddress: '',
        // ⬇️ ISI EMAIL DOMAIN RESMI (misal: halo@webdagang.id)
        email: 'halo@webdagang.id',
        // ⬇️ ISI NOMOR WHATSAPP BUSINESS (format: 6281234567890)
        whatsappBusiness: '',
        // ⬇️ ISI NOMOR TELEPON KANTOR (opsional)
        phone: '',
    },

    legal: {
        // ⬇️ KOSONG sampai resmi terdaftar — JANGAN isi angka palsu!
        nib: '',          // Nomor Induk Berusaha dari OSS
        pse: '',          // Nomor Tanda Daftar PSE dari Kominfo
        npwp: '',         // NPWP Badan/Pribadi
    },

    social: {
        instagram: '',
        linkedin: '',
        facebook: '',
        tiktok: '',
    },

    policies: {
        privacyUrl: 'kebijakan-privasi.html',
        termsUrl: 'syarat-ketentuan.html',
        refundUrl: 'kebijakan-pengembalian.html',
    },

    // Integrasi Pihak Ketiga & Peta (token disuplai lewat env MAPBOX_ACCESS_TOKEN via /api/config/public)
    maps: {
        mapboxToken: '',
    },

    // Metadata teknis
    security: {
        sslEnabled: true,
        authProvider: 'Supabase Auth',
        passwordHashing: 'bcrypt (Supabase GoTrue default)',
        paymentModel: 'redirect-only',  // Tidak menyimpan data kartu
    }
};

// Expose globally
if (typeof window !== 'undefined') {
    window.HATITIGA_CONFIG = HATITIGA_CONFIG;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HATITIGA_CONFIG;
}
