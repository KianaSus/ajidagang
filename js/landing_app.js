// =========================================================================
// ⚡ HATITIGA PLATFORM — APPLICATION CONTROLLER & ROUTER
// =========================================================================

// Konfigurasi Kunci Storage untuk Sesi
const STORAGE_KEYS = {
    session: 'webkilat_session_v1'
};

// State untuk melacak data user
let appState = {
    user: null, // Berisi { username, role } jika sudah login
    currentPage: 'home',
    params: {},
    filter: { search: '', category: 'Semua', style: '' }
};

function checkIsAdmin(user) {
    if (!user) return false;
    return !!(user.app_metadata && user.app_metadata.role === 'admin');
}

async function handleLogin(e) {
    e.preventDefault();
    let u = document.getElementById('username').value.trim();
    const p = document.getElementById('password').value;
    const err = document.getElementById('login-error');
    const submitBtn = document.querySelector('#loginForm button[type="submit"]');

    if (u.toLowerCase() === 'admin') {
        u = 'admin@hatitiga.com';
    }

    if (submitBtn) { submitBtn.innerText = "Memproses..."; submitBtn.disabled = true; }
    err.classList.add('hidden');

    try {
        const { data, error } = await window.supabaseClient.auth.signInWithPassword({
            email: u,
            password: p,
        });

        if (error) throw error;

        // Load user data
        const user = data.user;
        const isAdmin = checkIsAdmin(user);
        const role = isAdmin ? 'admin' : ((user.app_metadata && user.app_metadata.role) || (user.user_metadata && user.user_metadata.role) || 'customer');

        appState.user = {
            username: user.email,
            role: role,
            verifiedCustomer: true,
            displayName: user.user_metadata?.full_name || user.email.split('@')[0]
        };

        updateAuthUI();

        if (role === 'admin') {
            window.location.href = 'admin_panel.html';
        } else {
            window.location.href = 'customer_dashboard.html';
        }
    } catch (error) {
        err.innerText = error.message === 'Invalid login credentials' ? 'Username atau password salah!' : error.message;
        err.classList.remove('hidden');
        if (submitBtn) { submitBtn.innerText = "Login"; submitBtn.disabled = false; }
    }
}

// Fungsi Proses Logout
async function handleLogout() {
    appState.user = null;
    await window.supabaseClient.auth.signOut();
    updateAuthUI();
    navigate('home');
}

// Fungsi Update UI Navbar
function updateAuthUI() {
    const authContainer = document.getElementById('auth-ui-container');
    const mobileAuthContainer = document.getElementById('mobile-auth-ui-container');

            if (appState.user) {
                // Logged in UI
                const role = appState.user.role;
                const isAdmin = role === 'admin';
                const isCustomer = role === 'customer' && appState.user.verifiedCustomer;
                const displayName = appState.user.displayName || appState.user.username || 'User';
                const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
                const safeDisplayName = escHtml(displayName);
                const initial = escHtml(displayName.charAt(0).toUpperCase());

        let dashboardLabel = 'Dashboard Saya';
        let dashboardIcon = 'fa-chart-pie';
        let buttonAction = `navigate('dashboard')`;

        if (isAdmin) {
            dashboardLabel = 'Admin Panel';
            dashboardIcon = 'fa-earth-americas';
            buttonAction = `window.location.href='admin_panel.html'`;
        } else {
            buttonAction = `window.location.href='customer_dashboard.html'`;
        }

        const desktopAuthUIHtml = `
                    <div class="flex items-center gap-2 2xl:gap-3">
                        <div class="flex items-center gap-2">
                            <div class="w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0">
                                ${initial}
                            </div>
                            <span class="font-bold text-slate-800 text-sm whitespace-nowrap max-w-[120px] truncate">${safeDisplayName}</span>
                        </div>
                        <button onclick="${buttonAction}" class="flex items-center px-3 py-1.5 bg-slate-50 text-blue-700 border border-slate-200 rounded-lg font-bold hover:bg-slate-100 transition shadow-sm text-xs whitespace-nowrap flex-shrink-0">
                            <i class="fa-solid ${dashboardIcon} mr-1.5"></i> ${dashboardLabel}
                        </button>
                        <button onclick="handleLogout()" class="text-red-500 hover:text-red-600 font-bold transition text-xs whitespace-nowrap flex-shrink-0 ml-1">Logout</button>
                    </div>
                `;

        const mobileAuthUIHtml = `
                    <div class="flex items-center gap-2">
                        <div class="w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-sm border border-blue-200">
                            ${initial}
                        </div>
                        <button onclick="${buttonAction}" class="flex items-center px-3 py-1.5 bg-brand-50 text-brand-700 border border-brand-200 rounded-lg font-bold hover:bg-brand-100 transition shadow-sm text-xs whitespace-nowrap flex-shrink-0">
                            <i class="fa-solid ${dashboardIcon} mr-1.5"></i> <span class="hidden sm:inline">${dashboardLabel}</span><span class="sm:hidden">Dashboard</span>
                        </button>
                        <button onclick="handleLogout()" class="w-8 h-8 flex items-center justify-center bg-red-50 text-red-500 hover:bg-red-100 hover:text-red-600 rounded-lg font-bold transition shadow-sm flex-shrink-0" title="Logout">
                            <i class="fa-solid fa-right-from-bracket"></i>
                        </button>
                    </div>
                `;

        if (authContainer) {
            authContainer.innerHTML = desktopAuthUIHtml;
        }
        if (mobileAuthContainer) {
            mobileAuthContainer.innerHTML = mobileAuthUIHtml;
        }
    } else {
        // Logged out UI
        const loggedOutHtml = `
                    <button onclick="window.location.href='login.html'" class="px-5 py-2.5 bg-white text-slate-800 border border-slate-200/90 rounded-xl text-sm font-extrabold hover:bg-slate-50 hover:text-brand-600 active:scale-95 transition shadow-sm whitespace-nowrap flex-shrink-0 flex items-center justify-center gap-2">
                        <i class="fa-solid fa-right-to-bracket text-slate-400"></i> Login
                    </button>
                `;
        if (authContainer) {
            authContainer.innerHTML = loggedOutHtml;
        }
        if (mobileAuthContainer) {
            mobileAuthContainer.innerHTML = loggedOutHtml;
        }
    }
}

async function checkSessionOnLoad() {
    if (!window.supabaseClient) return;
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (session && session.user) {
        const user = session.user;
        const isAdmin = checkIsAdmin(user);
        const role = isAdmin ? 'admin' : ((user.app_metadata && user.app_metadata.role) || (user.user_metadata && user.user_metadata.role) || 'customer');
        appState.user = {
            username: user.email,
            role: role,
            verifiedCustomer: true,
            displayName: user.user_metadata?.full_name || user.email.split('@')[0]
        };
    } else {
        appState.user = null;
    }
    updateAuthUI();
}

async function initApp() {
    await checkSessionOnLoad();
    document.getElementById('contact-phone').innerText = '+' + CONFIG.whatsappNumber.replace(/(\d{2})(\d{3})(\d{4})(\d+)/, '$1 $2-$3-$4');
    document.getElementById('current-year').innerText = new Date().getFullYear();

    // Mobile menu toggle
    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
        document.getElementById('mobile-menu').classList.toggle('hidden');
    });

    renderPage();
}

function navigate(page, params = {}) {
    const protectedUserRoutes = ['dashboard', 'my-orders', 'upload-assets'];

    if (page === 'admin-dashboard' || page === 'admin-templates' || page === 'admin-orders') {
        window.location.href = 'admin_panel.html';
        return;
    }

    if (protectedUserRoutes.includes(page)) {
        if (!appState.user) {
            alert('Silakan login terlebih dahulu.');
            window.location.href = 'login.html';
            return;
        }
    }

    appState.currentPage = page;
    appState.params = params;
    if (page !== 'home') destroyHeroSlider();
    if (page !== 'templates') appState.filter = { search: '', category: 'Semua', style: '' };
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderPage();
}

function scrollToPricing() {
    if (appState.currentPage !== 'home') {
        navigate('home');
        setTimeout(() => {
            const section = document.getElementById('pricing-section');
            if (section) section.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    } else {
        const section = document.getElementById('pricing-section');
        if (section) section.scrollIntoView({ behavior: 'smooth' });
    }
}

function closeMobileMenu() {
    document.getElementById('mobile-menu').classList.add('hidden');
}

function toggleMobileLayanan() {
    const content = document.getElementById('mobile-layanan-content');
    const chevron = document.getElementById('mobile-layanan-chevron');
    if (content && chevron) {
        content.classList.toggle('hidden');
        chevron.classList.toggle('rotate-180');
    }
}

let currentMobPricingIdx = 1; // Default ke Paket 2 Tahun (idx 1 = Rekomendasi)

function switchMobilePricing(idx) {
    const total = DB.pricing.length;
    if (idx < 0) idx = total - 1;
    if (idx >= total) idx = 0;
    currentMobPricingIdx = idx;

    for (let i = 0; i < total; i++) {
        const btn = document.getElementById(`mob-pricing-btn-${i}`);
        const card = document.getElementById(`mob-pricing-card-${i}`);
        if (btn) {
            if (i === idx) {
                btn.className = "flex-1 py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all duration-300 flex flex-col items-center justify-center gap-0.5 bg-white text-slate-900 shadow-md scale-100";
            } else {
                btn.className = "flex-1 py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all duration-300 flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-slate-900";
            }
        }
        if (card) {
            if (i === idx) {
                card.classList.remove('hidden');
                card.classList.add('block');
            } else {
                card.classList.add('hidden');
                card.classList.remove('block');
            }
        }
    }
    const indicator = document.getElementById('mob-pricing-indicator');
    if (indicator) indicator.innerText = `${idx + 1} dari ${total}`;
}

function navigateMobilePricing(step) {
    switchMobilePricing(currentMobPricingIdx + step);
}

function toggleFilterBottomSheet(show) {
    const sheet = document.getElementById('filter-bottom-sheet');
    const backdrop = document.getElementById('filter-sheet-backdrop');
    const content = document.getElementById('filter-sheet-content');
    if (!sheet) return;

    if (show) {
        sheet.classList.remove('pointer-events-none');
        sheet.classList.add('opacity-100', 'pointer-events-auto');
        backdrop.classList.add('opacity-100');
        content.classList.remove('translate-y-full');
        content.classList.add('translate-y-0');
    } else {
        backdrop.classList.remove('opacity-100');
        content.classList.remove('translate-y-0');
        content.classList.add('translate-y-full');
        setTimeout(() => {
            sheet.classList.add('pointer-events-none');
            sheet.classList.remove('opacity-100', 'pointer-events-auto');
        }, 300);
    }
}

function renderTemplatesGridOnly() {
    const container = document.getElementById('template-grid-container');
    const countDisplay = document.getElementById('template-result-count');
    const filterBadge = document.getElementById('mobile-filter-badge');
    if (!container) return;

    const query = (appState.filter.search || '').toLowerCase();
    const catFilter = appState.filter.category || 'Semua';
    const styleFilter = appState.filter.style || '';

    let activeFilterCount = 0;
    if (catFilter && catFilter !== 'Semua') activeFilterCount++;
    if (styleFilter && styleFilter !== '') activeFilterCount++;
    if (appState.filter.search && appState.filter.search.trim() !== '') activeFilterCount++;

    let filteredTemplates = DB.templates.filter(tpl => {
        if (tpl.status !== 'published') return false;
        const matchSearch = tpl.name.toLowerCase().includes(query) || tpl.description.toLowerCase().includes(query);
        const matchCat = catFilter === 'Semua' || tpl.category === catFilter;
        const matchStyle = styleFilter === '' || tpl.style === styleFilter;
        return matchSearch && matchCat && matchStyle;
    });

    // Sorting logic
    const sortMode = appState.filter.sort || 'populer';
    filteredTemplates.sort((a, b) => {
        if (sortMode === 'nama-asc') return a.name.localeCompare(b.name);
        if (sortMode === 'terbaru') return (b.id.includes('brew') || b.id.includes('export') ? 1 : 0) - (a.id.includes('brew') || a.id.includes('export') ? 1 : 0);
        return (b.badges && (b.badges.includes('Popular') || b.badges.includes('Best for Store')) ? 1 : -1);
    });

    if (countDisplay) {
        countDisplay.innerText = filteredTemplates.length;
    }

    if (filterBadge) {
        if (activeFilterCount > 0) {
            filterBadge.innerHTML = `<span class="bg-brand-600 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-black">${activeFilterCount}</span>`;
        } else {
            filterBadge.innerHTML = '';
        }
    }

    // Update horizontal category chip buttons style without re-rendering them
    document.querySelectorAll('.cat-chip-btn').forEach(btn => {
        if (btn.dataset.cat === catFilter) {
            btn.className = "cat-chip-btn px-3.5 py-1.5 rounded-full text-[11px] font-extrabold transition-all flex-shrink-0 border bg-brand-600 border-brand-600 text-white shadow-xs scale-[1.02]";
        } else {
            btn.className = "cat-chip-btn px-3.5 py-1.5 rounded-full text-[11px] font-extrabold transition-all flex-shrink-0 border bg-white border-slate-200 text-slate-600 hover:border-slate-300";
        }
    });

    // Update sidebar radio buttons and style dropdowns in sync
    const styleSelect = document.getElementById('filter-style');
    const sheetStyleSelect = document.getElementById('sheet-filter-style');
    if (styleSelect && styleSelect.value !== styleFilter) styleSelect.value = styleFilter;
    if (sheetStyleSelect && sheetStyleSelect.value !== styleFilter) sheetStyleSelect.value = styleFilter;

    // Render cards instantly without screen jumps or loading spinners
    if (filteredTemplates.length > 0) {
        container.innerHTML = `
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-10 fade-in">
                        ${filteredTemplates.map(tpl => components.templateCard(tpl)).join('')}
                    </div>
                `;
    } else {
        container.innerHTML = `
                    <div class="text-center py-16 md:py-24 bg-white rounded-2xl border border-slate-200 shadow-sm fade-in">
                        <i class="fa-solid fa-box-open text-6xl text-slate-200 mb-4"></i>
                        <h3 class="text-xl font-bold text-slate-900 mb-2">Template tidak ditemukan</h3>
                        <p class="text-slate-500">Coba gunakan kata kunci atau pilih kategori yang berbeda.</p>
                        <button onclick="resetAllFilters()" class="mt-6 px-6 py-2.5 bg-brand-50 border border-brand-200 text-brand-700 font-extrabold rounded-xl hover:bg-brand-100 transition">Reset Semua Filter</button>
                    </div>
                `;
    }
}

function selectCategoryChip(cat) {
    appState.filter.category = cat;
    renderTemplatesGridOnly();
}

function resetAllFilters() {
    appState.filter = { search: '', category: 'Semua', style: '', sort: 'populer' };
    const searchInput = document.getElementById('filter-search');
    const searchInputMob = document.getElementById('filter-search-mob');
    const sortSelect = document.getElementById('filter-sort-select');
    if (searchInput) searchInput.value = '';
    if (searchInputMob) searchInputMob.value = '';
    if (sortSelect) sortSelect.value = 'populer';
    renderTemplatesGridOnly();
}

function openWhatsApp(message) {
    const encodedMsg = encodeURIComponent(message);
    window.open(`https://wa.me/${CONFIG.whatsappNumber}?text=${encodedMsg}`, '_blank');
}


        /**
         * ============================================================================
         * 🎨 HERO SECTION INTERACTIVE CAROUSEL CONTROLLER
         * ============================================================================
         */
        const HERO_SLIDES_DATA = [
            {
                titleStart: "Kembangkan bisnis UMKM dan ekspor dengan",
                titleHighlight: "website",
                titleEnd: "yang siap pakai.",
                highlightColor: "bg-amber-300/80",
                priceLabel: "PAKET LENGKAP SETARA",
                priceMain: "Rp112.500",
                pricePeriod: "/bulan (Paket Rp1,35 Jt/thn)",
                priceStrike: "",
                priceMainClass: "text-2xl sm:text-4xl font-black text-brand-700",
                inputPlaceholder: "ketik nama domain bisnis kamu...",
                buttonText: "Cari Domain",
                buttonClass: "inline-flex items-center justify-center gap-3 rounded-full bg-brand-600 hover:bg-brand-700 active:scale-[0.98] px-7 py-4 text-sm sm:text-base font-extrabold text-white shadow-lg shadow-brand-600/25 transition-all duration-200 shrink-0",
                buttonArrowClass: "flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-900 text-xs font-black shadow-xs",
                circleGradient: "from-brand-600 via-blue-500 to-amber-400",
                mainImage: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=80",
                card1Icon: "🔍",
                card1Text: "Struktur SEO & Sitemap Otomatis",
                card2Text: "Domain Resmi & SSL Gratis",
                card3Title: "Katalog Produk & Blog Multi-Halaman",
                activeDotClass: "w-8 bg-brand-600"
            },
            {
                titleStart: "Buat website ekspor profesional, ditemukan",
                titleHighlight: "buyer dunia",
                titleEnd: "lebih cepat.",
                highlightColor: "bg-sky-400/70",
                priceLabel: "PROMO PELUNCURAN",
                priceMain: "Hemat Rp300rb",
                pricePeriod: "kode: WEBSITEJUARA",
                priceStrike: "",
                priceMainClass: "text-2xl sm:text-4xl font-black text-brand-700",
                inputPlaceholder: "cari domain perusahaan ekspor...",
                buttonText: "Cek Ketersediaan",
                buttonClass: "inline-flex items-center justify-center gap-3 rounded-full bg-brand-600 hover:bg-brand-700 active:scale-[0.98] px-7 py-4 text-sm sm:text-base font-extrabold text-white shadow-lg shadow-brand-600/25 transition-all duration-200 shrink-0",
                buttonArrowClass: "flex h-6 w-6 items-center justify-center rounded-full bg-sky-400 text-slate-900 text-xs font-black shadow-xs",
                circleGradient: "from-brand-800 via-sky-600 to-cyan-400",
                mainImage: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=700&q=80",
                card1Icon: "🌍",
                card1Text: "Dukungan Situs Dwibahasa (ID/EN)",
                card2Text: "Katalog Ekspor, PDF & Form RFQ",
                card3Title: "Email Bisnis @namaperusahaan.com",
                activeDotClass: "w-8 bg-sky-600"
            },
            {
                titleStart: "Toko online UMKM siap berjualan, kelola pesanan",
                titleHighlight: "langsung",
                titleEnd: "dari HP.",
                highlightColor: "bg-emerald-400/75",
                priceLabel: "PAKET TOKO ONLINE",
                priceMain: "Rp1.350.000",
                pricePeriod: "/tahun (.my.id)",
                priceStrike: "",
                priceMainClass: "text-2xl sm:text-4xl font-black text-emerald-700",
                inputPlaceholder: "ketik nama toko online kamu...",
                buttonText: "Mulai Sekarang",
                buttonClass: "inline-flex items-center justify-center gap-3 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] px-7 py-4 text-sm sm:text-base font-extrabold text-white shadow-lg shadow-emerald-600/25 transition-all duration-200 shrink-0",
                buttonArrowClass: "flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-900 text-xs font-black shadow-xs",
                circleGradient: "from-emerald-600 via-teal-500 to-emerald-400",
                mainImage: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=700&q=80",
                card1Icon: "⚡",
                card1Text: "Keranjang Belanja & Hitung Ongkir",
                card2Text: "Checkout Langsung ke WhatsApp",
                card3Title: "0% Potongan Komisi Marketplace",
                activeDotClass: "w-8 bg-emerald-600"
            }
        ];

let heroCurrentIndex = 0;
const HERO_INTERVAL_MS = 5500;
let heroAutoPlayTimer = null;

function getHeroElements() {
    return {
        textWrapper: document.getElementById("hero-text-wrapper"),
        visualWrapper: document.getElementById("hero-visual-wrapper"),
        titleStart: document.getElementById("slide-title-start"),
        titleHighlight: document.getElementById("slide-title-highlight"),
        titleEnd: document.getElementById("slide-title-end"),
        highlightBg: document.getElementById("slide-highlight-bg"),
        priceLabel: document.getElementById("slide-price-label"),
        priceMain: document.getElementById("slide-price-main"),
        pricePeriod: document.getElementById("slide-price-period"),
        priceStrike: document.getElementById("slide-price-strike"),
        domainInput: document.getElementById("domain-input"),
        ctaButton: document.getElementById("hero-cta-button"),
        buttonText: document.getElementById("cta-button-text"),
        buttonArrow: document.getElementById("cta-button-arrow"),
        circleBg: document.getElementById("visual-circle-bg"),
        mainImg: document.getElementById("visual-main-img"),
        card1Icon: document.getElementById("card-1-icon"),
        card1Text: document.getElementById("card-1-text"),
        card2Text: document.getElementById("card-2-text"),
        card3Title: document.getElementById("card-3-title"),
        dotsContainer: document.getElementById("slide-dots"),
        counter: document.getElementById("slide-counter")
    };
}

function renderHeroDots() {
    const els = getHeroElements();
    if (!els.dotsContainer || !els.counter) return;

    const curData = HERO_SLIDES_DATA[heroCurrentIndex];
    els.dotsContainer.innerHTML = HERO_SLIDES_DATA.map((_, idx) => {
        const isActive = idx === heroCurrentIndex;
        const dotColorClass = isActive ? curData.activeDotClass : "w-2.5 bg-slate-300 hover:bg-slate-400";
        return `
                    <button
                        type="button"
                        aria-label="Pilih Slide ${idx + 1}"
                        onclick="goToHeroSlide(${idx})"
                        class="h-2.5 rounded-full transition-all duration-300 cursor-pointer ${dotColorClass}"
                    ></button>
                `;
    }).join("");

    const currentFormatted = String(heroCurrentIndex + 1).padStart(2, "0");
    const totalFormatted = String(HERO_SLIDES_DATA.length).padStart(2, "0");
    els.counter.textContent = `${currentFormatted} / ${totalFormatted}`;
}

function updateHeroSlideContent(index) {
    const els = getHeroElements();
    if (!els.textWrapper || !els.visualWrapper) return;

    const data = HERO_SLIDES_DATA[index];

    // 1. Smooth Fade out
    els.textWrapper.classList.replace("slide-visible", "slide-hidden");
    els.visualWrapper.classList.replace("slide-visible", "slide-hidden");

    setTimeout(() => {
        const liveEls = getHeroElements();
        if (!liveEls.textWrapper || !liveEls.visualWrapper) return;

        // 2. Update Content
        if (liveEls.titleStart) liveEls.titleStart.textContent = data.titleStart;
        if (liveEls.titleHighlight) liveEls.titleHighlight.textContent = data.titleHighlight;
        if (liveEls.titleEnd) liveEls.titleEnd.textContent = data.titleEnd;

        if (liveEls.highlightBg) {
            liveEls.highlightBg.className = `absolute bottom-1 left-0 -z-10 h-3.5 sm:h-4 w-full rounded-sm ${data.highlightColor}`;
        }

        if (liveEls.priceLabel) liveEls.priceLabel.textContent = data.priceLabel;
        if (liveEls.priceMain) {
            liveEls.priceMain.textContent = data.priceMain;
            liveEls.priceMain.className = data.priceMainClass;
        }
        if (liveEls.pricePeriod) liveEls.pricePeriod.textContent = data.pricePeriod;
        if (liveEls.priceStrike) liveEls.priceStrike.textContent = data.priceStrike;

        if (liveEls.domainInput) liveEls.domainInput.placeholder = data.inputPlaceholder;
        if (liveEls.buttonText) liveEls.buttonText.textContent = data.buttonText;
        if (liveEls.ctaButton) liveEls.ctaButton.className = data.buttonClass;
        if (liveEls.buttonArrow) liveEls.buttonArrow.className = data.buttonArrowClass;

        if (liveEls.circleBg) {
            liveEls.circleBg.className = `absolute inset-x-[10%] bottom-[6%] aspect-square rounded-full bg-gradient-to-tr transition-colors duration-500 shadow-inner ${data.circleGradient}`;
        }
        if (liveEls.mainImg) liveEls.mainImg.src = data.mainImage;

        if (liveEls.card1Icon) liveEls.card1Icon.textContent = data.card1Icon;
        if (liveEls.card1Text) liveEls.card1Text.textContent = data.card1Text;
        if (liveEls.card2Text) liveEls.card2Text.textContent = data.card2Text;
        if (liveEls.card3Title) liveEls.card3Title.textContent = data.card3Title;

        renderHeroDots();

        // 3. Smooth Fade in
        liveEls.textWrapper.classList.replace("slide-hidden", "slide-visible");
        liveEls.visualWrapper.classList.replace("slide-hidden", "slide-visible");
    }, 220);
}

function goToHeroSlide(index) {
    if (index === heroCurrentIndex) return;
    heroCurrentIndex = index;
    updateHeroSlideContent(heroCurrentIndex);
    resetHeroAutoPlay();
}

function nextHeroSlide() {
    heroCurrentIndex = (heroCurrentIndex + 1) % HERO_SLIDES_DATA.length;
    updateHeroSlideContent(heroCurrentIndex);
}

function resetHeroAutoPlay() {
    if (heroAutoPlayTimer) clearInterval(heroAutoPlayTimer);
    heroAutoPlayTimer = setInterval(nextHeroSlide, HERO_INTERVAL_MS);
}

function pauseHeroOnFocus() {
    if (heroAutoPlayTimer) clearInterval(heroAutoPlayTimer);
}

function resumeHeroOnBlur() {
    resetHeroAutoPlay();
}

function initHeroSlider() {
    if (heroAutoPlayTimer) clearInterval(heroAutoPlayTimer);
    const els = getHeroElements();
    if (!els.textWrapper || !els.visualWrapper) return;

    heroCurrentIndex = 0;
    renderHeroDots();

    if (els.domainInput) {
        els.domainInput.removeEventListener("focus", pauseHeroOnFocus);
        els.domainInput.removeEventListener("blur", resumeHeroOnBlur);
        els.domainInput.addEventListener("focus", pauseHeroOnFocus);
        els.domainInput.addEventListener("blur", resumeHeroOnBlur);
    }

    resetHeroAutoPlay();
}

function destroyHeroSlider() {
    if (heroAutoPlayTimer) {
        clearInterval(heroAutoPlayTimer);
        heroAutoPlayTimer = null;
    }
}

function handleHeroDomainSubmit(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('domain-input');
    const raw = (input ? input.value : '').trim().toLowerCase();

    if (raw) {
        let clean = raw.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
        let ext = '.com';
        const matchExt = clean.match(/(\.(com|id|co\.id|net|org))$/);
        if (matchExt) {
            ext = matchExt[0];
            clean = clean.slice(0, -ext.length);
        }
        clean = clean.replace(/[^a-z0-9\-]/g, '');

        if (clean && typeof WizardState !== 'undefined') {
            WizardState.domain.name = clean;
            WizardState.domain.ext = ext;
            WizardState.domain.fullDomain = clean + ext;
            WizardState.domain.available = true;
        }
    }

    navigate('templates');
}

            if (raw) {
                let clean = raw.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
                let ext = '.com';
                const matchExt = clean.match(/(\.(my\.id|co\.id|com|id))$/);
                if (matchExt) {
                    ext = matchExt[0];
                    clean = clean.slice(0, -ext.length);
                }
                clean = clean.replace(/[^a-z0-9\-]/g, '');

                if (clean && typeof WizardState !== 'undefined') {
                    WizardState.domain.name = clean;
                    WizardState.domain.ext = ext;
                    WizardState.domain.fullDomain = clean + ext;
                    WizardState.domain.available = false;
                    WizardState.domain.checkStatus = 'idle';
                    WizardState._autoCheckOnStep1 = true;
                }
            }

    setTimeout(() => {
        switch (appState.currentPage) {
            case 'home': html = pages.home(); break;
            case 'templates': html = pages.templates(); break;
            case 'template-detail': html = pages.templateDetail(appState.params.id); break;
            case 'order': html = pages.order(appState.params.id); break;
            case 'pricing': html = pages.pricing(); break;
            case 'faq': html = pages.faq(); break;
            case 'login': html = pages.login(); break;
            case 'tutorial': html = pages.tutorial(); break;
            case 'service': html = pages.service(appState.params.id); break;
            default: html = pages.home();
        }

        contentDiv.innerHTML = html;

        if (appState.currentPage === 'home') {
            initHeroSlider();
        } else {
            destroyHeroSlider();
        }
        if (appState.currentPage === 'templates') bindTemplateEvents();

        contentDiv.classList.remove('fade-in');
        void contentDiv.offsetWidth;
        contentDiv.classList.add('fade-in');
    }, 30);
}

function bindTemplateEvents() {
    const searchInput = document.getElementById('filter-search');
    const searchInputMob = document.getElementById('filter-search-mob');
    const styleSelect = document.getElementById('filter-style');
    const catRadios = document.querySelectorAll('input[name="filter-cat"]');

    const handleSearch = (e) => {
        appState.filter.search = e.target.value;
        renderTemplatesGridOnly();
    };

    if (searchInput) {
        searchInput.addEventListener('input', handleSearch);
    }
    if (searchInputMob) {
        searchInputMob.addEventListener('input', handleSearch);
    }

    if (styleSelect) {
        styleSelect.addEventListener('change', (e) => {
            appState.filter.style = e.target.value;
            renderTemplatesGridOnly();
        });
    }

    if (catRadios) {
        catRadios.forEach(radio => {
            radio.addEventListener('change', (e) => {
                if (e.target.checked) {
                    appState.filter.category = e.target.value;
                    renderTemplatesGridOnly();
                }
            });
        });
    }
}

// Attach critical functions to global window object for inline HTML event handlers
if (typeof window !== 'undefined') {
    window.appState = appState;
    window.checkIsAdmin = checkIsAdmin;
    window.handleLogin = handleLogin;
    window.handleLogout = handleLogout;
    window.updateAuthUI = updateAuthUI;
    window.checkSessionOnLoad = checkSessionOnLoad;
    window.initApp = initApp;
    window.navigate = navigate;
    window.scrollToPricing = scrollToPricing;
    window.closeMobileMenu = closeMobileMenu;
    window.toggleMobileLayanan = toggleMobileLayanan;
    window.switchMobilePricing = switchMobilePricing;
    window.navigateMobilePricing = navigateMobilePricing;
    window.toggleFilterBottomSheet = toggleFilterBottomSheet;
    window.renderTemplatesGridOnly = renderTemplatesGridOnly;
    window.selectCategoryChip = selectCategoryChip;
    window.resetAllFilters = resetAllFilters;
    window.openWhatsApp = openWhatsApp;
    window.renderPage = renderPage;
    window.bindTemplateEvents = bindTemplateEvents;
    window.initHeroSlider = initHeroSlider;
    window.destroyHeroSlider = destroyHeroSlider;
    window.goToHeroSlide = goToHeroSlide;
    window.nextHeroSlide = nextHeroSlide;
    window.handleHeroDomainSubmit = handleHeroDomainSubmit;

    // Window initialize
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                contentDiv = document.getElementById('app-content');
                initApp();
            });
        } else {
            contentDiv = document.getElementById('app-content');
            initApp();
        }
    }

    window.onload = () => {
        if (!contentDiv) contentDiv = document.getElementById('app-content');
        if (contentDiv && (!contentDiv.innerHTML || contentDiv.innerHTML.includes('fa-spin'))) {
            initApp();
        }
    };
}
