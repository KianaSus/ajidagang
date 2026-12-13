// =========================================================================
// 🛡️ TRUST FOOTER COMPONENT — Config-Driven, Reusable
// =========================================================================
// Render footer trust section ke elemen dengan id="trust-footer".
// Semua data diambil dari HATITIGA_CONFIG (js/site_config.js).
// Badge PSE & NIB otomatis hidden jika belum terisi di config.
// =========================================================================

(function() {
    'use strict';

    function renderTrustFooter(targetId) {
        const target = document.getElementById(targetId || 'trust-footer');
        if (!target) return;

        const C = window.HATITIGA_CONFIG;
        if (!C) {
            console.warn('[TrustFooter] HATITIGA_CONFIG not found. Load js/site_config.js first.');
            return;
        }

        const currentYear = new Date().getFullYear();
        const co = C.company;
        const legal = C.legal;
        const policies = C.policies;
        const social = C.social;

        // Helper: only show element if value exists
        const showIf = (val, html) => val && val.trim() !== '' ? html : '';

        target.innerHTML = `
        <footer class="bg-slate-900 text-slate-300 mt-16">
            <!-- Main Footer Content -->
            <div class="max-w-6xl mx-auto px-6 py-12">
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">

                    <!-- Column 1: Brand & Contact -->
                    <div class="space-y-4">
                        <div class="flex items-center gap-3 mb-4">
                            <img src="HatiTiga_Logo.png" alt="${co.legalName} Logo" class="w-10 h-10 rounded-xl object-contain bg-white shadow-lg p-0.5">
                            <div>
                                <h3 class="text-white font-extrabold text-lg tracking-tight">${co.legalName}</h3>
                                <p class="text-xs text-slate-400 font-medium">${co.brandUrl}</p>
                            </div>
                        </div>
                        <p class="text-sm text-slate-400 leading-relaxed">
                            Platform web presence & template profesional untuk UMKM, eksportir, toko online, dan pesanan khusus di Indonesia.
                        </p>
                        ${showIf(co.operationalAddress, `
                        <div class="flex items-start gap-2 text-sm">
                            <i class="fa-solid fa-location-dot text-blue-400 mt-1 w-4 text-center"></i>
                            <span>${co.operationalAddress}</span>
                        </div>
                        `)}
                        ${showIf(co.email, `
                        <div class="flex items-center gap-2 text-sm">
                            <i class="fa-solid fa-envelope text-blue-400 w-4 text-center"></i>
                            <a href="mailto:${co.email}" class="hover:text-white transition-colors">${co.email}</a>
                        </div>
                        `)}
                        ${showIf(co.whatsappBusiness, `
                        <div class="flex items-center gap-2 text-sm">
                            <i class="fa-brands fa-whatsapp text-green-400 w-4 text-center"></i>
                            <a href="https://wa.me/${co.whatsappBusiness}" target="_blank" class="hover:text-white transition-colors">+${co.whatsappBusiness}</a>
                        </div>
                        `)}
                        ${showIf(co.phone, `
                        <div class="flex items-center gap-2 text-sm">
                            <i class="fa-solid fa-phone text-blue-400 w-4 text-center"></i>
                            <span>${co.phone}</span>
                        </div>
                        `)}
                    </div>

                    <!-- Column 2: Kebijakan -->
                    <div>
                        <h4 class="text-white font-bold text-sm uppercase tracking-wider mb-4">Kebijakan</h4>
                        <ul class="space-y-2.5 text-sm">
                            <li><a href="${policies.privacyUrl}" class="hover:text-white transition-colors flex items-center gap-2"><i class="fa-solid fa-shield-halved text-xs text-blue-400 w-4"></i> Kebijakan Privasi</a></li>
                            <li><a href="${policies.termsUrl}" class="hover:text-white transition-colors flex items-center gap-2"><i class="fa-solid fa-file-contract text-xs text-blue-400 w-4"></i> Syarat & Ketentuan</a></li>
                            <li><a href="${policies.refundUrl}" class="hover:text-white transition-colors flex items-center gap-2"><i class="fa-solid fa-rotate-left text-xs text-blue-400 w-4"></i> Kebijakan Pengembalian</a></li>
                        </ul>
                    </div>

                    <!-- Column 3: Layanan -->
                    <div>
                        <h4 class="text-white font-bold text-sm uppercase tracking-wider mb-4">Layanan</h4>
                        <ul class="space-y-2.5 text-sm">
                            <li><a href="#" class="hover:text-white transition-colors">Website UMKM</a></li>
                            <li><a href="#" class="hover:text-white transition-colors">Website Ekspor</a></li>
                            <li><a href="#" class="hover:text-white transition-colors">Toko Online</a></li>
                            <li><a href="#" class="hover:text-white transition-colors">Pesanan Khusus</a></li>
                            <li><a href="business_map.html" class="hover:text-white transition-colors">Direktori Bisnis</a></li>
                        </ul>
                    </div>

                    <!-- Column 4: Keamanan & Registrasi -->
                    <div>
                        <h4 class="text-white font-bold text-sm uppercase tracking-wider mb-4">Keamanan</h4>
                        <div class="space-y-3">
                            <!-- SSL Badge — always shown (factual) -->
                            <div class="flex items-center gap-2 px-3 py-2 bg-slate-800/60 rounded-lg border border-slate-700/50">
                                <i class="fa-solid fa-lock text-green-400"></i>
                                <span class="text-xs font-semibold text-slate-300">SSL/TLS Protected</span>
                            </div>

                            <!-- PSE Badge — HIDDEN until registered -->
                            ${showIf(legal.pse, `
                            <div class="flex items-center gap-2 px-3 py-2 bg-slate-800/60 rounded-lg border border-slate-700/50">
                                <i class="fa-solid fa-building-shield text-blue-400"></i>
                                <div>
                                    <span class="text-xs font-semibold text-slate-300 block">PSE Terdaftar</span>
                                    <span class="text-[10px] text-slate-500">No. ${legal.pse}</span>
                                </div>
                            </div>
                            `)}

                            <!-- NIB Badge — HIDDEN until registered -->
                            ${showIf(legal.nib, `
                            <div class="flex items-center gap-2 px-3 py-2 bg-slate-800/60 rounded-lg border border-slate-700/50">
                                <i class="fa-solid fa-id-card text-amber-400"></i>
                                <div>
                                    <span class="text-xs font-semibold text-slate-300 block">NIB Terverifikasi</span>
                                    <span class="text-[10px] text-slate-500">No. ${legal.nib}</span>
                                </div>
                            </div>
                            `)}

                            <!-- Payment Model Badge — always shown (factual) -->
                            <div class="flex items-center gap-2 px-3 py-2 bg-slate-800/60 rounded-lg border border-slate-700/50">
                                <i class="fa-solid fa-credit-card text-purple-400"></i>
                                <span class="text-xs font-semibold text-slate-300">Tanpa Simpan Kartu</span>
                            </div>
                        </div>

                        <!-- Social Links -->
                        ${(social.instagram || social.linkedin || social.facebook || social.tiktok) ? `
                        <div class="flex gap-3 mt-5">
                            ${showIf(social.instagram, `<a href="${social.instagram}" target="_blank" class="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center transition-colors"><i class="fa-brands fa-instagram text-sm"></i></a>`)}
                            ${showIf(social.linkedin, `<a href="${social.linkedin}" target="_blank" class="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center transition-colors"><i class="fa-brands fa-linkedin-in text-sm"></i></a>`)}
                            ${showIf(social.facebook, `<a href="${social.facebook}" target="_blank" class="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center transition-colors"><i class="fa-brands fa-facebook-f text-sm"></i></a>`)}
                            ${showIf(social.tiktok, `<a href="${social.tiktok}" target="_blank" class="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center transition-colors"><i class="fa-brands fa-tiktok text-sm"></i></a>`)}
                        </div>
                        ` : ''}
                    </div>
                </div>
            </div>

            <!-- Bottom Bar -->
            <div class="border-t border-slate-800">
                <div class="max-w-6xl mx-auto px-6 py-5 flex flex-col md:flex-row justify-between items-center gap-3">
                    <p class="text-xs text-slate-500">&copy; ${currentYear} ${co.legalName} — ${co.brandUrl}. Seluruh hak cipta dilindungi undang-undang.</p>
                    <div class="flex items-center gap-4 text-xs text-slate-500">
                        <a href="${policies.privacyUrl}" class="hover:text-slate-300 transition-colors">Privasi</a>
                        <span>•</span>
                        <a href="${policies.termsUrl}" class="hover:text-slate-300 transition-colors">Syarat</a>
                        <span>•</span>
                        <a href="${policies.refundUrl}" class="hover:text-slate-300 transition-colors">Pengembalian</a>
                    </div>
                </div>
            </div>
        </footer>
        `;
    }

    // Auto-render on DOMContentLoaded if target exists
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => renderTrustFooter());
    } else {
        renderTrustFooter();
    }

    // Expose for manual use
    window.renderTrustFooter = renderTrustFooter;
})();
