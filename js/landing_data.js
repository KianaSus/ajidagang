// =========================================================================
// 🌐 HATITIGA PLATFORM — DATA & SITE COPYWRITING
// =========================================================================

const CONFIG = {
    brandName: "HatiTiga",
    whatsappNumber: (typeof window !== 'undefined' && window.HATITIGA_CONFIG && window.HATITIGA_CONFIG.company && window.HATITIGA_CONFIG.company.whatsappBusiness) || "6281122334455",
    email: (typeof window !== 'undefined' && window.HATITIGA_CONFIG && window.HATITIGA_CONFIG.company && window.HATITIGA_CONFIG.company.email) || "halo@hatitiga.com",
    defaultCurrency: "Rp",
    mapboxToken: "", // Masukkan Mapbox Access Token Anda di sini untuk Geocoding super akurat
};

// Data Copywriting Eksklusif Halaman Layanan (Segmen: Ekspor, UMKM, Toko Online, Pesanan Khusus)
        const SERVICE_DATA = {
            ekspor: {
                id: 'ekspor',
                title: 'Ekspor',
                name: 'Website & Digital Profile Ekspor',
                icon: 'fa-earth-americas',
                badgeColor: 'bg-brand-50 text-brand-700 border-brand-200',
                gradient: 'from-brand-600 to-brand-700',
                headline: 'Buyer Global Cari Anda di Google. <span class="text-brand-600">Apa yang Mereka Temukan?</span>',
                subheadline: 'Sebelum negosiasi dimulai, buyer luar negeri sudah mengecek Anda dulu. Pastikan yang mereka temukan meyakinkan.',
                problemText: 'Katalog PDF dan chat WhatsApp memang cukup buat komunikasi harian, tapi buyer B2B biasanya melakukan pengecekan mandiri dulu sebelum serius bernegosiasi. Kalau nama bisnis Anda tidak muncul di pencarian, atau muncul tapi terkesan seadanya, kepercayaan itu hilang sebelum sempat dibangun — dan buyer pindah ke kompetitor yang terlihat lebih siap.',
                solutionIntro: 'HatiTiga membangun company profile yang dirancang untuk konteks ekspor:',
                solutionPoints: [
                    'Profil perusahaan dwibahasa (Indonesia–Inggris)',
                    'Struktur SEO dasar agar mudah ditemukan buyer internasional',
                    'Katalog produk yang bisa langsung dibagikan sebagai tautan profesional',
                    'Tampilan yang meyakinkan sejak kesan pertama dibuka'
                ],
                valueAngle: 'Website ini bukan toko online — fungsinya sebagai kartu nama digital pertama sebelum deal besar terjadi. Kami fokus membangun kredibilitas yang relevan untuk proses ekspor, bukan fitur yang tidak Anda butuhkan.',
                ctaText: 'Siapkan Profil Ekspor Anda',
                waMessage: 'Halo Tim HatiTiga webdagang.id, saya ingin menyiapkan profil website Ekspor untuk bisnis saya agar siap diverifikasi buyer global. Mohon sarannya.',
                categoryFilter: 'Export Company'
            },
            umkm: {
                id: 'umkm',
                title: 'UMKM',
                name: 'Company Profile & Katalog UMKM',
                icon: 'fa-store',
                badgeColor: 'bg-brand-50 text-brand-700 border-brand-200',
                gradient: 'from-brand-600 to-brand-700',
                headline: 'Usaha Sudah Jalan. <span class="text-brand-600">Sekarang Saatnya Terlihat Serius.</span>',
                subheadline: 'Dari modal Instagram dan WhatsApp, menuju kehadiran digital yang bisa dipercaya siapa saja.',
                problemText: 'Banyak usaha yang sebenarnya sudah berjalan baik, tapi jejak digitalnya masih terbatas di media sosial. Customer baru — apalagi yang butuh transaksi dengan nilai lebih besar atau kerja sama jangka panjang — sering ragu: "ini usaha beneran atau bukan?" Tanpa kehadiran digital yang independen, keraguan itu sulit dipatahkan.',
                solutionIntro: 'HatiTiga membantu UMKM punya:',
                solutionPoints: [
                    'Company profile yang rapi dan cepat online',
                    'Katalog produk/jasa yang mudah diperbarui',
                    'Kehadiran digital yang tidak bergantung sepenuhnya pada satu platform sosial'
                ],
                valueAngle: 'Kami percaya pada prinsip mulai dari yang perlu dulu (MVP-first). Anda tidak perlu bayar mahal untuk fitur yang belum dibutuhkan sekarang. Cukup untuk terlihat legit dan profesional dulu — upgrade bisa menyusul kalau memang sudah waktunya.',
                ctaText: 'Bangun Profil Usaha Anda',
                waMessage: 'Halo Tim HatiTiga webdagang.id, usaha saya sudah jalan dan saya mau konsultasi pembuatan company profile UMKM agar lebih terpercaya.',
                categoryFilter: 'Company Profile'
            },
            tokoonline: {
                id: 'tokoonline',
                title: 'Toko Online',
                name: 'E-Commerce & Toko Online Mandiri',
                icon: 'fa-bag-shopping',
                badgeColor: 'bg-brand-50 text-brand-700 border-brand-200',
                gradient: 'from-brand-600 to-brand-700',
                headline: 'Toko Anda, <span class="text-brand-600">Aturan Anda, Data Anda.</span>',
                subheadline: 'Checkout penuh tanpa potongan komisi marketplace, dan kendali penuh atas brand Anda sendiri.',
                problemText: 'Jualan lewat DM atau transfer manual makin sulit diandalkan saat pesanan bertambah. Di sisi lain, marketplace memang praktis di awal, tapi seiring usaha berkembang, potongan komisi menumpuk dan Anda tetap tidak punya kendali penuh atas branding maupun data pelanggan sendiri.',
                solutionIntro: 'HatiTiga membangun toko online dengan:',
                solutionPoints: [
                    'Keranjang belanja dan hitung estimasi ongkir kurir lokal',
                    'Checkout pesanan otomatis langsung ke WhatsApp penjual',
                    'Kendali penuh atas tampilan, harga, dan promosi tanpa potongan komisi pihak ketiga'
                ],
                valueAngle: 'Ini soal kepemilikan. Toko ini milik Anda sepenuhnya, bukan lapak yang dipinjam dari platform orang lain. Data pelanggan, katalog produk, dan branding berada di tangan Anda.',
                ctaText: 'Mulai Bangun Toko Online Anda',
                waMessage: 'Halo Tim HatiTiga webdagang.id, saya ingin bangun Toko Online mandiri tanpa potongan komisi marketplace dengan sistem checkout yang rapi.',
                categoryFilter: 'UMKM Online Shop'
            },
            custom: {
                id: 'custom',
                title: 'Pesanan Khusus',
                name: 'Custom Website & Sistem Digital',
                icon: 'fa-wand-magic-sparkles',
                badgeColor: 'bg-brand-50 text-brand-700 border-brand-200',
                gradient: 'from-brand-600 to-brand-700',
                headline: 'Kebutuhan Anda Tidak Masuk Kategori? <span class="text-brand-600">Kita Rancang Bareng.</span>',
                subheadline: 'Website dan sistem digital yang dibangun sesuai alur kerja bisnis Anda yang sebenarnya.',
                problemText: 'Tidak semua bisnis cocok dengan template siap pakai. Ada yang butuh sistem internal, integrasi dengan tools yang sudah dipakai, atau alur kerja yang cukup spesifik sehingga solusi generik justru terasa memaksakan.',
                solutionIntro: 'Tim HatiTiga menggali dulu kebutuhan riil Anda sebelum mulai membangun — baik itu sistem custom, integrasi khusus, atau kombinasi keduanya:',
                solutionPoints: [
                    'Sistem custom dan arsitektur website yang eksklusif',
                    'Integrasi khusus dengan tools dan alur kerja operasional',
                    'Kombinasi desain profesional dan fungsionalitas advanced'
                ],
                valueAngle: 'Prinsip MVP-first tetap kami pegang di sini: kita pastikan dulu apa yang benar-benar dibutuhkan, supaya solusinya tidak over-engineered dan biaya tidak membengkak tanpa alasan jelas.',
                ctaText: 'Diskusikan Kebutuhan Anda',
                waMessage: 'Halo Tim HatiTiga webdagang.id, saya tertarik dengan layanan Pesanan Khusus (Custom Website & Sistem Digital) untuk bisnis saya. Ingin konsultasi alur kerja.',
                categoryFilter: 'Semua'
            }
        };

// Expose globally for browser usage
if (typeof window !== 'undefined') {
    window.CONFIG = CONFIG;
    window.SERVICE_DATA = SERVICE_DATA;
    window.LANDING_DATA = { CONFIG, SERVICE_DATA };
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CONFIG, SERVICE_DATA };
}
