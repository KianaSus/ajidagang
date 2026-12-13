function formatRp(num) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num);
}

const DB = {
    categories: [
        "Semua",
        "UMKM Online Shop",
        "Food & Agriculture Export",
        "Company Profile",
        "Export Company",
        "F&B & Coffee Shop"
    ],
    styles: ["Corporate", "Modern Clean", "Earthy", "Minimalist", "Bold Industrial", "Elegant"],

    templates: [
        {
            "id": "lokal-onlineshop", "name": "LokalAja UMKM Shop", "category": "UMKM Online Shop", "style": "Minimalist",
            "description": "Template untuk toko online UMKM. Mendukung keranjang belanja dengan kalkulasi ongkir otomatis dan pembayaran langsung via WhatsApp.",
            "badges": ["Best for Store", "WA Checkout"], "features": ["Product Grid & Filter", "WhatsApp Cart System", "Mobile E-commerce Layout"],
            "fileUrl": "templates/lokalonlineshop/v1.html", "colorPalette": { "primary": "#ea580c" },
            "recommendedFor": ["Toko Online", "Boutique", "Penjual Makanan/Minuman"],
            "pagesIncluded": ["Beranda", "Semua Produk", "Kategori Spesifik", "Keranjang Belanja", "Checkout WhatsApp"], "ctaText": "Gunakan Toko Ini",
            "status": "published"
        },
        {
            "id": "agri-organic-supply", "name": "AgriOrganic Supply", "category": "Food & Agriculture Export", "style": "Earthy",
            "description": "Desain hijau segar yang menonjolkan aspek pertanian organik dan sustainability untuk ekspor hasil bumi. Dengan layout responsif lengkap.",
            "badges": ["Popular", "Mobile Friendly"], "features": ["Farm Tour Gallery", "Product Presentation", "Sustainability Report", "WhatsApp CTA"],
            "fileUrl": "templates/agriorganic/v1.html", "colorPalette": { "primary": "#166534" },
            "recommendedFor": ["Pertanian Organik", "Distributor Buah", "Agrikultur Ekspor"],
            "pagesIncluded": ["Beranda", "Tentang Kami", "Produk", "Layanan", "Sustainability", "Kontak"], "ctaText": "Pilih Template Ini",
            "status": "published"
        },
        {
            "id": "corptrust-profile", "name": "CorpTrust Profile", "category": "Company Profile", "style": "Modern Clean",
            "description": "Template profil perusahaan yang profesional dan modern dengan warna teal yang membangkitkan rasa kepercayaan. Sangat cocok untuk jasa B2B.",
            "badges": ["Premium Design", "Responsive"], "features": ["Visi Misi Interaktif", "Galeri Portofolio Proyek", "Profil Tim Manajemen", "Form Kontak"],
            "fileUrl": "templates/corptrust/v1.html", "colorPalette": { "primary": "#0f766e" },
            "recommendedFor": ["Agensi Digital", "Konsultan Bisnis", "Perusahaan Jasa", "Kontraktor"],
            "pagesIncluded": ["Beranda", "Tentang Perusahaan", "Layanan", "Portofolio", "Tim Kami", "Hubungi Kami"], "ctaText": "Mulai Bangun Profil",
            "status": "published"
        },
        {
            "id": "export-global-trade", "name": "GlobalTrade Pro", "category": "Export Company", "style": "Corporate",
            "description": "Template B2B profesional untuk eksportir. Menampilkan kapabilitas suplai global, sertifikasi pabrik, dan form inquiry standar pembeli internasional.",
            "badges": ["Best for Exporter", "B2B Ready"], "features": ["Sertifikasi & Legalitas Grid", "B2B Product Details", "Global Reach Network", "Inquiry Form"],
            "fileUrl": "templates/globaltrade/v1.html", "colorPalette": { "primary": "#1e3a8a" },
            "recommendedFor": ["Eksportir Umum", "Trading Company", "Distributor Global", "Manufaktur"],
            "pagesIncluded": ["Beranda", "Fasilitas Pabrik", "Katalog Komoditas", "Sertifikasi", "Kontak / Inquiry"], "ctaText": "Gunakan Desain Eksportir",
            "status": "published"
        },
        {
            "id": "brew-haven-coffee", "name": "Brew Haven Coffee", "category": "F&B & Coffee Shop", "style": "Elegant",
            "description": "Template kafe dan kedai kopi premium dengan estetika hangat. Dilengkapi showcase menu kopi, reservasi meja via WhatsApp, dan cerita artisan roast.",
            "badges": ["Artisan Cafe", "Menu Showcase"], "features": ["Interactive Menu Grid", "WhatsApp Table Reservation", "Warm Coffee Theme", "Story Section"],
            "fileUrl": "templates/brewhaven/v1.html", "colorPalette": { "primary": "#78350f" },
            "recommendedFor": ["Coffee Shop", "Kafe & Resto", "Roastery", "Artisan Bakery"],
            "pagesIncluded": ["Beranda", "Menu Pilihan", "Tentang Kami", "Cerita Roastery", "Reservasi & Kontak"], "ctaText": "Pilih Template Ini",
            "status": "published"
        }
    ],

    pricing: [
        {
            id: "pkg-1y",
            name: "Paket 1 Tahun",
            price: "1.450.000",
            target: "Paket standar .com 1 tahun (hemat Rp 100rb khusus domain .my.id).",
            features: [
                "Domain (.com) Aktif 1 Tahun (.my.id Rp 1.350.000)",
                "Cloud Hosting 1 Tahun",
                "Template Website Bebas Pilih",
                "SSL Security Gratis (Let's Encrypt)",
                "Visual Editor Mandiri & Auto-SEO",
                "Support Dasar & Maintenance"
            ],
            highlight: false
        },
        {
            id: "pkg-2y",
            name: "Paket 2 Tahun",
            price: "2.450.000",
            target: "Lebih hemat Rp 150rb dan bebas repot perpanjang tahunan.",
            features: [
                "Semua di Paket 1 Tahun",
                "Domain (.com) Aktif 2 Tahun (.my.id Rp 2.250.000)",
                "Cloud Hosting 2 Tahun",
                "Publikasi Konten Instan Mandiri",
                "Hemat Biaya Langganan"
            ],
            highlight: true
        },
        {
            id: "pkg-3y",
            name: "Paket 3 Tahun",
            price: "3.450.000",
            target: "Investasi jangka panjang dengan harga mengikat (hemat Rp 300rb).",
            features: [
                "Semua di Paket 1 Tahun",
                "Domain (.com) Aktif 3 Tahun (.my.id Rp 3.150.000)",
                "Cloud Hosting 3 Tahun",
                "Prioritas Support Teknis",
                "Bebas Kenaikan Harga Server"
            ],
            highlight: false
        }
    ]
};

const categoryCards = [
    { name: "UMKM Online Shop", desc: "Toko digital siap jualan.", icon: "fa-store" },
    { name: "Food & Agriculture Export", desc: "Tampilkan kualitas komoditas.", icon: "fa-leaf" },
    { name: "Company Profile", desc: "Bangun kredibilitas bisnis.", icon: "fa-building" },
    { name: "Export Company", desc: "Standar B2B internasional.", icon: "fa-earth-americas" }
];
