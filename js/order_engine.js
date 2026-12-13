// =========================================================================
// 🛒 HATITIGA ORDER ENGINE
// [PCI-COMPLIANCE] Platform ini TIDAK mengumpulkan atau menyimpan data
// kartu kredit/debit. Semua pembayaran dilakukan melalui:
// 1. Transfer bank manual (user upload bukti transfer)
// 2. Redirect ke payment gateway pihak ketiga (Xendit/Midtrans)
// Tidak ada custom card form di mana pun dalam codebase ini.
// =========================================================================
const ORDER_STORAGE_KEY = 'htws_orders_v1';
const WEBSITE_STORAGE_KEY = 'htws_websites_v1';

// --- HTWS_Storage: Handles LocalStorage for MVP ---
const HTWS_Storage = {
    init: function() {
        if (!localStorage.getItem(ORDER_STORAGE_KEY)) localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify([]));
        if (!localStorage.getItem(WEBSITE_STORAGE_KEY)) localStorage.setItem(WEBSITE_STORAGE_KEY, JSON.stringify([]));
    },
    getOrders: function() {
        return JSON.parse(localStorage.getItem(ORDER_STORAGE_KEY) || '[]');
    },
    saveOrder: function(order) {
        const orders = this.getOrders();
        orders.push(order);
        localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(orders));
    },
    updateOrder: function(updatedOrder) {
        let orders = this.getOrders();
        const idx = orders.findIndex(o => o.id === updatedOrder.id);
        if (idx !== -1) {
            orders[idx] = updatedOrder;
            localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(orders));
        }
    },
    getWebsites: function() {
        return JSON.parse(localStorage.getItem(WEBSITE_STORAGE_KEY) || '[]');
    },
    saveWebsite: function(website) {
        const websites = this.getWebsites();
        websites.push(website);
        localStorage.setItem(WEBSITE_STORAGE_KEY, JSON.stringify(websites));
    },
    createCustomerIfNeeded: async function(email, name, wa, domain, templateName, templateId, orderId) {
        let isNewUser = true;
        let custId = 'cust_' + Math.random().toString(36).substr(2, 6);

        // --- SUPABASE MIGRATION ---
        if (window.supabaseClient) {
            const { data: { session } } = await window.supabaseClient.auth.getSession();
            if (session && session.user.email === email) {
                // User is already logged in
                custId = session.user.id;
                isNewUser = false;
            }
            // Hapus logika auto-signUp dan generate password acak di frontend.
            // Pendaftaran user baru (auth) akan di-handle oleh Admin via Secure Invite Link
            // setelah pembayaran diverifikasi, sesuai dengan arsitektur baru.
        }

        return {
            customerId: custId,
            portalEmail: email,
            portalPassword: isNewUser ? 'Link aktivasi dikirim ke email setelah pembayaran aktif.' : 'Gunakan Password Anda Sebelumnya',
            isNewUser: isNewUser
        };
    }
};

// --- PricingEngine (Sinkron 100% dengan backend/services/pricing-service.js) ---
const PricingEngine = {
    domainPrices: {
        '.my.id': 50000,
        '.com': 150000,
        '.id': 250000,
        '.co.id': 300000
    },
    base: {
        setupFee: 300000,
        managedSetupConciergeFee: 400000,
        hostingPerYear: 500000,
        templatePerYear: 300000,
        supportPerYear: 200000
    },
    discounts: {
        1: 0,
        2: 150000,
        3: 300000
    },
    calculateTotal: function(domainExt, years, serviceTier, couponDiscount) {
        let ext = domainExt ? domainExt.toLowerCase().trim() : '.com';
        if (!ext.startsWith('.')) ext = '.' + ext;
        const domainPrice = Object.prototype.hasOwnProperty.call(this.domainPrices, ext) ? this.domainPrices[ext] : 150000;
        const yrs = [1, 2, 3].includes(Number(years)) ? Number(years) : 1;
        const tier = serviceTier === 'managed_setup' ? 'managed_setup' : 'diy';
        const managedSetupFee = tier === 'managed_setup' ? this.base.managedSetupConciergeFee : 0;

        const recurringPerYear = domainPrice + this.base.hostingPerYear + this.base.templatePerYear + this.base.supportPerYear;
        const discount = this.discounts[yrs] || 0;
        const subtotal = this.base.setupFee + (recurringPerYear * yrs) - discount + managedSetupFee;
        const verifiedCouponCut = Math.max(0, Number(couponDiscount || 0));
        const minFloor = ((domainPrice + 450000) * yrs) + managedSetupFee;
        const total = Math.max(subtotal - verifiedCouponCut, minFloor);

        return {
            total: total,
            subtotal: subtotal,
            serviceTier: tier,
            managedSetupFee: managedSetupFee,
            couponDiscount: Math.max(0, subtotal - total),
            renewalTotal: recurringPerYear,
            breakdown: {
                setupFee: this.base.setupFee,
                managedSetupFee: managedSetupFee,
                domainPricePerYear: domainPrice,
                hostingPricePerYear: this.base.hostingPerYear,
                templatePricePerYear: this.base.templatePerYear,
                supportPricePerYear: this.base.supportPerYear,
                discount: discount,
                couponDiscount: Math.max(0, subtotal - total)
            }
        };
    },
    formatRp: function(num) {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num);
    }
};

// --- WizardState & Controller ---
const WizardState = {
    currentStep: 1,
    domain: {
        name: '',
        ext: '.com',
        fullDomain: '',
        available: false,
        checkStatus: 'idle',
        errorMessage: ''
    },
    template: null,
    customer: {
        name: '',
        email: '',
        wa: '',
        businessName: '',
        businessCategory: '',
        businessAddress: '',
        notes: ''
    },
    durationYears: 2,
    serviceTier: 'diy',
    couponInput: '',
    appliedCoupon: null,
    couponError: '',
    couponChecking: false,
    proofFileName: null,
    proofImageUrl: '',
    proofToken: '',
    proofStatus: 'none',
    proofUploadedAt: null,
    senderBank: '',
    senderName: '',
    paymentMethod: 'qris',
    qrisData: null,
    qrisTimerInterval: null,
    qrisPollInterval: null,
    manualInstruction: null,
    manualPollInterval: null,
    manualTimerInterval: null,
    consentPrivacy: false,
    consentPrivacyAt: null,
    consentTerms: false,
    consentTermsAt: null
};

// Initialize Storage
HTWS_Storage.init();

function saveWizardDraft() {
    try {
        localStorage.setItem('htws_checkout_draft_v1', JSON.stringify({
            domain: WizardState.domain,
            customer: WizardState.customer,
            durationYears: WizardState.durationYears,
            serviceTier: WizardState.serviceTier,
            appliedCoupon: WizardState.appliedCoupon,
            proofImageUrl: WizardState.proofImageUrl || '',
            proofFileName: WizardState.proofImageUrl ? WizardState.proofFileName : null,
            proofStatus: WizardState.proofImageUrl ? 'uploaded' : 'none',
            senderBank: WizardState.senderBank,
            senderName: WizardState.senderName,
            consentPrivacy: WizardState.consentPrivacy,
            consentPrivacyAt: WizardState.consentPrivacyAt,
            consentTerms: WizardState.consentTerms,
            consentTermsAt: WizardState.consentTermsAt,
            currentStep: WizardState.currentStep
        }));
    } catch(e) {}
}

function loadWizardDraft() {
    try {
        const raw = localStorage.getItem('htws_checkout_draft_v1');
        if (raw) {
            const draft = JSON.parse(raw);
            if (draft.domain && draft.domain.name) {
                WizardState.domain = Object.assign(WizardState.domain, draft.domain, {
                    available: false,
                    checkStatus: 'idle'
                });
            }
            if (draft.customer) WizardState.customer = Object.assign(WizardState.customer, draft.customer);
            if (draft.durationYears) WizardState.durationYears = draft.durationYears;
            if (draft.serviceTier) WizardState.serviceTier = draft.serviceTier === 'managed_setup' ? 'managed_setup' : 'diy';
            if (draft.appliedCoupon && draft.appliedCoupon.code) {
                WizardState.appliedCoupon = draft.appliedCoupon;
                WizardState.couponInput = draft.appliedCoupon.code;
            }
            if (draft.senderBank) WizardState.senderBank = draft.senderBank;
            if (draft.senderName) WizardState.senderName = draft.senderName;
            if (draft.consentPrivacy && draft.consentPrivacyAt) {
                WizardState.consentPrivacy = true;
                WizardState.consentPrivacyAt = draft.consentPrivacyAt;
            }
            if (draft.consentTerms && draft.consentTermsAt) {
                WizardState.consentTerms = true;
                WizardState.consentTermsAt = draft.consentTermsAt;
            }
            if (draft.proofImageUrl && /^https?:\/\//i.test(draft.proofImageUrl)) {
                WizardState.proofImageUrl = draft.proofImageUrl;
                WizardState.proofFileName = draft.proofFileName || 'Bukti pembayaran tersimpan';
                WizardState.proofStatus = 'uploaded';
            } else {
                WizardState.proofFileName = null;
                WizardState.proofImageUrl = '';
                WizardState.proofStatus = 'none';
            }
            return true;
        }
    } catch(e) {}
    return false;
}

function renderWizardStep() {
    const container = document.getElementById('wizard-steps-container');
    if (!container) return;

    // Reset layout jika sebelumnya dilebarkan saat submit atau layar error
    const stickySummary = document.getElementById('sticky-summary-container');
    const stickyCol = stickySummary ? (stickySummary.closest('.lg\\:col-span-1') || stickySummary.parentElement) : null;
    if (stickyCol && stickyCol.style.display === 'none') {
        stickyCol.style.display = '';
    }
    if (container.classList.contains('lg:col-span-3')) {
        container.classList.remove('lg:col-span-3', 'max-w-2xl', 'mx-auto', 'w-full');
        container.classList.add('lg:col-span-2');
    }

    // Cek dan pulihkan draf saat pembukaan pertama kali
    let draftNotified = false;
    if (WizardState.currentStep === 1 && !WizardState._draftChecked) {
        WizardState._draftChecked = true;
        draftNotified = loadWizardDraft();
    }

    let html = '';
    const step = WizardState.currentStep;

    if (step === 1) {
        // Step 1: Domain
        html = `
        <div class="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
            <h3 class="text-lg font-bold text-slate-900 mb-6 flex items-center">
                <div class="w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center mr-3 text-sm">1</div> 
                Pilih Domain Anda
            </h3>
            <div class="space-y-4">
                <label class="block text-sm font-bold text-slate-700 mb-2">Cari Nama Domain *</label>
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="text" id="wiz-domain-name" placeholder="contoh: bisnisku" class="flex-grow px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" value="${WizardState.domain.name}">
                    <select id="wiz-domain-ext" class="px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" onchange="WizardState.domain.ext=this.value; WizardState.domain.available=false; WizardState.domain.checkStatus='idle'; WizardState.qrisData=null; renderWizardStep();">
                        <option value=".com" ${WizardState.domain.ext==='.com'?'selected':''}>.com (Rp 150rb/thn)</option>
                        <option value=".id" ${WizardState.domain.ext==='.id'?'selected':''}>.id (Rp 250rb/thn)</option>
                        <option value=".my.id" ${WizardState.domain.ext==='.my.id'?'selected':''}>.my.id (Rp 50rb/thn - Populer UMKM)</option>
                        <option value=".co.id" ${WizardState.domain.ext==='.co.id'?'selected':''}>.co.id (Rp 300rb/thn - Badan Usaha)</option>
                    </select>
                    <button type="button" id="btn-check-domain" onclick="checkDomainAvailability()" class="px-8 py-3 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-700 transition">Cek</button>
                </div>
                <div id="wiz-domain-result" class="mt-4">
                    ${WizardState.domain.checkStatus === 'available' ? `<div class="p-3 bg-green-50 text-green-700 border border-green-200 rounded-lg text-sm font-bold flex justify-between items-center"><span><i class="fa-solid fa-check-circle mr-2"></i> Domain ${WizardState.domain.fullDomain} terindikasi tersedia!</span> <span class="bg-white px-2 py-1 rounded text-green-800 border border-green-200 shadow-sm">Est: Rp ${(PricingEngine.domainPrices[WizardState.domain.ext] || 150000).toLocaleString('id-ID')}/thn</span></div>` : ''}
                    ${WizardState.domain.checkStatus === 'taken' ? `<div class="p-3 bg-red-50 text-red-700 border border-red-200 rounded-lg text-sm font-bold"><i class="fa-solid fa-circle-xmark mr-2"></i> Maaf, domain ${WizardState.domain.fullDomain} sudah terpakai / terdaftar. Coba nama lain.</div>` : ''}
                    ${WizardState.domain.checkStatus === 'error' ? `<div class="p-3 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg text-sm font-medium"><i class="fa-solid fa-triangle-exclamation mr-2 text-amber-600"></i> ${WizardState.domain.errorMessage || 'Verifikasi domain gagal. Silakan coba lagi.'}</div>` : ''}
                </div>
            </div>
            <div class="mt-8 flex justify-end">
                <button onclick="nextStep()" class="px-6 py-3 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 transition shadow-sm" ${!WizardState.domain.available ? 'disabled style="opacity: 0.5"' : ''} id="btn-next-1">Lanjut ke Template <i class="fa-solid fa-arrow-right ml-2"></i></button>
            </div>
        </div>`;
    } else if (step === 2) {
        // Step 2: Template
        html = `
        <div class="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
            <h3 class="text-lg font-bold text-slate-900 mb-6 flex items-center">
                <div class="w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center mr-3 text-sm">2</div> 
                Konfirmasi Template
            </h3>
            <div class="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between mb-8">
                <div>
                    <p class="text-xs text-slate-500 font-bold uppercase tracking-wider mb-1">Template Terpilih</p>
                    <p class="font-black text-brand-700 text-lg">${WizardState.template.name}</p>
                </div>
                <button type="button" onclick="navigate('templates')" class="text-sm font-bold text-slate-600 hover:text-brand-600 underline">Ganti</button>
            </div>
            <div class="flex justify-between border-t border-slate-100 pt-6">
                <button onclick="WizardState.currentStep--; renderWizardStep()" class="px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition"><i class="fa-solid fa-arrow-left mr-2"></i> Kembali</button>
                <button onclick="nextStep()" class="px-6 py-3 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 transition shadow-sm">Lanjut ke Data Diri <i class="fa-solid fa-arrow-right ml-2"></i></button>
            </div>
        </div>`;
    } else if (step === 3) {
        // Step 3: Customer
        html = `
        <div class="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
            <h3 class="text-lg font-bold text-slate-900 mb-6 flex items-center">
                <div class="w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center mr-3 text-sm">3</div> 
                Data Pemesan & Bisnis
            </h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                    <label class="block text-sm font-bold text-slate-700 mb-2">Nama Lengkap *</label>
                    <input type="text" id="wiz-cust-name" value="${WizardState.customer.name}" class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" required oninput="WizardState.customer.name=this.value; saveWizardDraft()" onchange="WizardState.customer.name=this.value; saveWizardDraft()">
                </div>
                <div>
                    <label class="block text-sm font-bold text-slate-700 mb-2">Email *</label>
                    <input type="email" id="wiz-cust-email" value="${WizardState.customer.email}" class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" required oninput="WizardState.customer.email=this.value; saveWizardDraft()" onchange="WizardState.customer.email=this.value; saveWizardDraft()">
                </div>
                <div>
                    <label class="block text-sm font-bold text-slate-700 mb-2">WhatsApp *</label>
                    <input type="tel" id="wiz-cust-wa" value="${WizardState.customer.wa}" class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" required oninput="WizardState.customer.wa=this.value; saveWizardDraft()" onchange="WizardState.customer.wa=this.value; saveWizardDraft()">
                </div>
                <div>
                    <label class="block text-sm font-bold text-slate-700 mb-2">Nama Bisnis *</label>
                    <input type="text" id="wiz-cust-biz" value="${WizardState.customer.businessName}" class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" required oninput="WizardState.customer.businessName=this.value; saveWizardDraft()" onchange="WizardState.customer.businessName=this.value; saveWizardDraft()">
                </div>
            </div>
            <div class="mb-4">
                <label class="block text-sm font-bold text-slate-700 mb-2">Kategori Bisnis</label>
                <input type="text" id="wiz-cust-cat" value="${WizardState.customer.businessCategory}" class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" oninput="WizardState.customer.businessCategory=this.value; saveWizardDraft()" onchange="WizardState.customer.businessCategory=this.value; saveWizardDraft()">
            </div>
            <div class="mb-4">
                <label class="block text-sm font-bold text-slate-700 mb-2">Alamat Bisnis</label>
                <textarea id="wiz-cust-addr" rows="2" class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" oninput="WizardState.customer.businessAddress=this.value; saveWizardDraft()" onchange="WizardState.customer.businessAddress=this.value; saveWizardDraft()">${WizardState.customer.businessAddress}</textarea>
            </div>
            <div class="mb-4">
                <label class="block text-sm font-bold text-slate-700 mb-2">Catatan Tambahan (Opsional)</label>
                <textarea id="wiz-cust-note" rows="2" class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" oninput="WizardState.customer.notes=this.value; saveWizardDraft()" onchange="WizardState.customer.notes=this.value; saveWizardDraft()">${WizardState.customer.notes}</textarea>
            </div>

            <!-- [UU PDP] Consent Checkbox: Kebijakan Privasi -->
            <div class="mb-8 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                <label class="flex items-start gap-3 cursor-pointer select-none" for="consent-privacy">
                    <input type="checkbox" id="consent-privacy" class="mt-1 w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" ${WizardState.consentPrivacy ? 'checked' : ''}
                        onchange="WizardState.consentPrivacy=this.checked; if(this.checked) WizardState.consentPrivacyAt=new Date().toISOString(); saveWizardDraft(); updateConsentButton('btn-next-3', ['consent-privacy']);">
                    <span class="text-sm text-slate-700 leading-relaxed">
                        Saya menyetujui pengumpulan dan pemrosesan data pribadi saya sesuai <a href="kebijakan-privasi.html" target="_blank" class="text-brand-600 underline font-bold hover:text-brand-800">Kebijakan Privasi</a> HatiTiga.
                        <span class="text-red-500 font-bold">*</span>
                    </span>
                </label>
            </div>

            <div class="flex justify-between border-t border-slate-100 pt-6">
                <button onclick="WizardState.currentStep--; renderWizardStep()" class="px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition"><i class="fa-solid fa-arrow-left mr-2"></i> Kembali</button>
                <button onclick="nextStep()" id="btn-next-3" class="px-6 py-3 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 transition shadow-sm" ${!WizardState.consentPrivacy ? 'disabled style="opacity:0.5"' : ''}>Lanjut Pilih Paket <i class="fa-solid fa-arrow-right ml-2"></i></button>
            </div>
        </div>`;
    } else if (step === 4) {
        // Step 4: Packages, Service Tier (DIY vs Terima Beres), & Coupon
        const appliedCut = WizardState.appliedCoupon ? WizardState.appliedCoupon.discountAmount : 0;
        html = `
        <div class="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
            <h3 class="text-lg font-bold text-slate-900 mb-6 flex items-center">
                <div class="w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center mr-3 text-sm">4</div> 
                Pilih Durasi & Mode Pengerjaan
            </h3>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                ${[1,2,3].map(yr => {
                    const pricing = PricingEngine.calculateTotal(WizardState.domain.ext, yr, 'diy', 0);
                    const isSelected = WizardState.durationYears === yr;
                    return `
                    <div onclick="selectDuration(${yr})" class="cursor-pointer border-2 rounded-xl p-4 transition-all relative ${isSelected ? 'border-brand-500 bg-brand-50 shadow-md' : 'border-slate-200 hover:border-brand-300'}">
                        ${yr === 2 ? '<div class="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-brand-500 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">Rekomendasi</div>' : ''}
                        <h4 class="font-bold text-slate-800 text-center mb-2">Paket ${yr} Tahun</h4>
                        <p class="text-xl font-black text-brand-600 text-center mb-4">${PricingEngine.formatRp(pricing.total)}</p>
                        <ul class="text-[10px] text-slate-600 space-y-1">
                            <li><i class="fa-solid fa-check text-green-500 mr-1"></i> Domain Aktif ${yr} Thn</li>
                            <li><i class="fa-solid fa-check text-green-500 mr-1"></i> Hosting Aktif ${yr} Thn</li>
                            <li><i class="fa-solid fa-check text-green-500 mr-1"></i> Katalog, Blog SEO & Visual Editor</li>
                            <li><i class="fa-solid fa-check text-green-500 mr-1"></i> SSL & Dukungan Teknis</li>
                        </ul>
                    </div>
                    `;
                }).join('')}
            </div>

            <div class="mb-6">
                <label class="block text-sm font-bold text-slate-800 mb-3">Pilih Mode Setup Awal</label>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div onclick="selectServiceTier('diy')" class="cursor-pointer border-2 rounded-xl p-4 transition-all ${WizardState.serviceTier !== 'managed_setup' ? 'border-brand-500 bg-brand-50/70 shadow-sm' : 'border-slate-200 hover:border-slate-300'}">
                        <div class="flex items-center justify-between mb-1.5">
                            <span class="font-bold text-sm text-slate-900">Paket Mandiri (DIY)</span>
                            <span class="text-xs font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Termasuk Paket</span>
                        </div>
                        <p class="text-xs text-slate-600 leading-relaxed">Website langsung tayang otomatis setelah lunas. Anda mengisi teks, foto produk, dan artikel mandiri lewat Visual Editor.</p>
                    </div>
                    <div onclick="selectServiceTier('managed_setup')" class="cursor-pointer border-2 rounded-xl p-4 transition-all ${WizardState.serviceTier === 'managed_setup' ? 'border-brand-500 bg-brand-50/70 shadow-sm' : 'border-slate-200 hover:border-slate-300'}">
                        <div class="flex items-center justify-between mb-1.5">
                            <span class="font-bold text-sm text-slate-900">Paket Terima Beres</span>
                            <span class="text-xs font-black text-brand-700 bg-brand-100 px-2 py-0.5 rounded-full">+Rp 400.000 (1x)</span>
                        </div>
                        <p class="text-xs text-slate-600 leading-relaxed">Tim admin membantu mengisikan profil usaha, logo, katalog PDF, dan hingga 15 produk awal sesuai materi Anda sebelum tayang.</p>
                    </div>
                </div>
            </div>

            <div class="mb-8 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Kode Kupon / Referral (Opsional)</label>
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="text" id="wiz-coupon-input" placeholder="Masukkan kode promo (misal: WEBSITEJUARA)" value="${escapeHtml(WizardState.couponInput || '')}" class="flex-grow px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-mono uppercase focus:ring-2 focus:ring-brand-500 outline-none" oninput="WizardState.couponInput=this.value.toUpperCase()">
                    ${WizardState.appliedCoupon ? `
                        <button type="button" onclick="removeCheckoutCoupon()" class="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold transition">Hapus Kupon</button>
                    ` : `
                        <button type="button" onclick="applyCheckoutCoupon()" class="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition" ${WizardState.couponChecking ? 'disabled' : ''}>${WizardState.couponChecking ? 'Memeriksa...' : 'Gunakan Kupon'}</button>
                    `}
                </div>
                ${WizardState.appliedCoupon ? `<p class="text-xs text-emerald-700 font-bold mt-2"><i class="fa-solid fa-tag mr-1"></i> Kupon ${escapeHtml(WizardState.appliedCoupon.code)} aktif: hemat ${PricingEngine.formatRp(appliedCut)} (diverifikasi server).</p>` : ''}
                ${WizardState.couponError ? `<p class="text-xs text-red-600 font-bold mt-2"><i class="fa-solid fa-circle-exclamation mr-1"></i> ${escapeHtml(WizardState.couponError)}</p>` : ''}
            </div>

            <div class="flex justify-between border-t border-slate-100 pt-6">
                <button onclick="WizardState.currentStep--; renderWizardStep()" class="px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition"><i class="fa-solid fa-arrow-left mr-2"></i> Kembali</button>
                <button onclick="nextStep()" class="px-6 py-3 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 transition shadow-sm">Lanjut Pembayaran <i class="fa-solid fa-arrow-right ml-2"></i></button>
            </div>
        </div>`;
    } else if (step === 5) {
        // Step 5: Payment (Dynamic QRIS / Manual Transfer)
        const pricing = PricingEngine.calculateTotal(
            WizardState.domain.ext,
            WizardState.durationYears,
            WizardState.serviceTier,
            WizardState.appliedCoupon ? WizardState.appliedCoupon.discountAmount : 0
        );
        const qris = WizardState.qrisData;

        // Only auto-trigger QRIS after customer explicitly accepts Terms & Refund Policy (UU PDP compliance)
        if (
            WizardState.paymentMethod === 'qris' &&
            WizardState.consentTerms &&
            WizardState.consentTermsAt &&
            (!qris || qris.status === 'none')
        ) {
            setTimeout(() => { if (typeof window.initDynamicQrisCheckout === 'function') window.initDynamicQrisCheckout(); }, 50);
        }

        html = `
        <div class="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <h3 class="text-lg font-bold text-slate-900 flex items-center">
                    <div class="w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center mr-3 text-sm">5</div> 
                    Metode Pembayaran
                </h3>

                <!-- Switcher Metode Pembayaran -->
                <div class="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold border border-slate-200">
                    <button type="button" onclick="switchPaymentMethod('qris')" class="px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${WizardState.paymentMethod === 'qris' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}">
                        <i class="fa-solid fa-qrcode"></i> QRIS Dinamis <span class="bg-emerald-100 text-emerald-800 text-[9px] px-1.5 py-0.2 rounded-full font-black">Instan</span>
                    </button>
                    <button type="button" onclick="switchPaymentMethod('manual_transfer')" class="px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${WizardState.paymentMethod === 'manual_transfer' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'}">
                        <i class="fa-solid fa-building-columns"></i> Transfer BCA
                    </button>
                </div>
            </div>`;

        if (WizardState.paymentMethod === 'qris') {
            if (!WizardState.consentTerms || !WizardState.consentTermsAt) {
                html += `
                <div class="p-6 border border-slate-200 rounded-2xl bg-slate-50 space-y-5 my-2">
                    <div class="flex justify-between items-center border-b border-slate-200 pb-4">
                        <div>
                            <p class="text-xs font-bold text-slate-500 uppercase tracking-wider">Konfirmasi Tagihan QRIS</p>
                            <p class="text-sm font-bold text-slate-900 mt-0.5">${escapeHtml(WizardState.domain.fullDomain || '-')} (${WizardState.durationYears} Tahun, ${WizardState.serviceTier === 'managed_setup' ? 'Terima Beres' : 'Mandiri'})</p>
                        </div>
                        <span class="text-xl font-black text-brand-600">${PricingEngine.formatRp(pricing.total)}</span>
                    </div>
                    <div class="p-4 bg-blue-50 border border-blue-200 rounded-xl">
                        <label class="flex items-start gap-3 cursor-pointer select-none" for="consent-terms-qris">
                            <input type="checkbox" id="consent-terms-qris" class="mt-1 w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" ${WizardState.consentTerms ? 'checked' : ''}
                                onchange="WizardState.consentTerms=this.checked; WizardState.consentTermsAt=this.checked ? new Date().toISOString() : null; saveWizardDraft(); updateConsentButton('btn-generate-qris', ['consent-terms-qris']);">
                            <span class="text-sm text-slate-700 leading-relaxed">
                                Saya telah membaca dan menyetujui <a href="syarat-ketentuan.html" target="_blank" class="text-brand-600 underline font-bold hover:text-brand-800">Syarat & Ketentuan</a> serta <a href="kebijakan-pengembalian.html" target="_blank" class="text-brand-600 underline font-bold hover:text-brand-800">Kebijakan Pengembalian</a> HatiTiga.
                                <span class="text-red-500 font-bold">*</span>
                            </span>
                        </label>
                    </div>
                    <div class="flex justify-between items-center pt-2">
                        <button type="button" onclick="WizardState.currentStep--; renderWizardStep()" class="px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-100 transition"><i class="fa-solid fa-arrow-left mr-2"></i> Kembali</button>
                        <button type="button" id="btn-generate-qris" onclick="initDynamicQrisCheckout()" class="px-6 py-3 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 transition shadow-sm" ${!WizardState.consentTerms ? 'disabled style="opacity:0.5"' : ''}>
                            Terbitkan QRIS Pembayaran <i class="fa-solid fa-qrcode ml-2"></i>
                        </button>
                    </div>
                </div>`;
            } else if (!qris || qris.status === 'loading') {
                html += `
                <div class="p-10 border border-slate-200 rounded-2xl bg-slate-50 text-center space-y-4 my-4">
                    <div class="w-14 h-14 mx-auto flex items-center justify-center">
                        <i class="fa-solid fa-circle-notch fa-spin text-3xl text-brand-600"></i>
                    </div>
                    <div>
                        <h4 class="text-base font-black text-slate-900">Menghubungi Payment Gateway...</h4>
                        <p class="text-xs text-slate-500 mt-1">Menerbitkan QRIS Dinamis & Invoice resmi untuk pesanan Anda...</p>
                    </div>
                </div>`;
            } else if (qris.status === 'error') {
                html += `
                <div class="p-8 border border-red-200 rounded-2xl bg-red-50 text-center space-y-4 my-4">
                    <div class="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto text-xl">
                        <i class="fa-solid fa-triangle-exclamation"></i>
                    </div>
                    <h4 class="text-base font-bold text-red-900">Gagal Menerbitkan QRIS</h4>
                    <p class="text-xs text-red-700 max-w-sm mx-auto">${qris.error || 'Terjadi gangguan jaringan ke server gateway.'}</p>
                    <button onclick="initDynamicQrisCheckout()" class="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition shadow-sm">
                        <i class="fa-solid fa-rotate-right mr-1.5"></i> Coba Terbitkan Ulang
                    </button>
                </div>`;
            } else if (qris.status === 'expired') {
                html += `
                <div class="p-8 border border-amber-200 rounded-2xl bg-amber-50 text-center space-y-4 my-4">
                    <div class="w-12 h-12 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto text-xl">
                        <i class="fa-solid fa-clock-rotate-left"></i>
                    </div>
                    <h4 class="text-base font-bold text-amber-900">QRIS Telah Kedaluwarsa</h4>
                    <p class="text-xs text-amber-700 max-w-sm mx-auto">Masa berlaku QR code sebelumnya telah habis demi keamanan transaksi Anda.</p>
                    <button onclick="initDynamicQrisCheckout()" class="px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition shadow-sm">
                        <i class="fa-solid fa-rotate-right mr-1.5"></i> Buat QRIS Baru
                    </button>
                </div>`;
            } else {
                // Tampilan 5-Langkah Dynamic QRIS Checkout Sesuai Desain HatiTiga
                const countdownStr = qris.secondsRemaining 
                    ? `${String(Math.floor(qris.secondsRemaining / 60)).padStart(2, '0')}:${String(qris.secondsRemaining % 60).padStart(2, '0')}` 
                    : '14:59';

                html += `
                <div class="space-y-3.5 my-2">
                    <!-- LANGKAH 1: Pilih Paket Website -->
                    <div class="bg-black/90 border border-slate-800 rounded-xl p-4 text-white flex justify-between items-center shadow-sm">
                        <div>
                            <p class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">LANGKAH 1</p>
                            <h4 class="font-bold text-sm text-slate-100">Pilih paket website</h4>
                            <p class="text-xs text-brand-300 font-semibold">Paket ${WizardState.durationYears} Tahun — ${WizardState.domain.fullDomain || 'Domain Klien'}</p>
                            <p class="text-[11px] text-slate-400">Template + hosting + domain sesuai paket</p>
                        </div>
                        <div class="text-right">
                            <span class="text-sm font-black text-white">${qris.formatted_amount || PricingEngine.formatRp(pricing.total)}</span>
                        </div>
                    </div>

                    <div class="flex justify-center text-slate-400"><i class="fa-solid fa-arrow-down text-xs"></i></div>

                    <!-- LANGKAH 2: Sistem Membuat Invoice -->
                    <div class="bg-black/90 border border-slate-800 rounded-xl p-4 text-white shadow-sm">
                        <p class="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">LANGKAH 2</p>
                        <h4 class="font-bold text-sm text-slate-100 mb-2">Sistem membuat invoice</h4>
                        <div class="flex justify-between items-center text-xs text-slate-300 border-t border-slate-800/80 pt-2">
                            <span>Nomor transaksi</span>
                            <span class="font-mono font-bold text-brand-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">${qris.order_id}</span>
                        </div>
                        <div class="flex justify-between items-center text-xs text-slate-300 mt-1.5">
                            <span>Total pembayaran</span>
                            <span class="font-black text-sm text-emerald-400">${qris.formatted_amount}</span>
                        </div>
                        <p class="text-[10px] text-slate-400 mt-2 italic">Nominal dihitung oleh backend berdasarkan harga paket dan add-on yang valid.</p>
                    </div>

                    <div class="flex justify-center text-slate-400"><i class="fa-solid fa-arrow-down text-xs"></i></div>

                    <!-- LANGKAH 3: QRIS Dinamis & Menunggu Pembayaran -->
                    <div class="bg-black/95 border-2 border-brand-500/70 rounded-2xl p-6 text-white text-center space-y-4 shadow-xl">
                        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
                            <div class="flex items-center gap-2">
                                <div class="w-7 h-7 rounded-lg bg-white p-1 flex items-center justify-center">
                                    <i class="fa-solid fa-qrcode text-slate-900 text-sm"></i>
                                </div>
                                <span class="text-xs font-bold tracking-wide uppercase text-slate-300">LANGKAH 3 — QRIS dinamis</span>
                            </div>
                            <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold">
                                <span class="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                                <span id="qris-countdown-text">${countdownStr}</span>
                            </div>
                        </div>

                        <!-- Nominal Tagihan Besar -->
                        <div>
                            <p class="text-2xl font-black text-white tracking-tight">${qris.formatted_amount}</p>
                            <p class="text-[11px] text-slate-400 mt-0.5">QR dan masa berlaku diterima dari payment gateway resmi.</p>
                        </div>

                        <!-- Kotak QR Code Visual -->
                        <div class="inline-block bg-white p-4 rounded-2xl shadow-2xl border-4 border-slate-800">
                            <img src="${qris.qr_image_url}" alt="Dynamic QRIS HatiTiga" class="w-56 h-56 object-contain mx-auto rounded-lg">
                            <div class="mt-2.5 flex items-center justify-center gap-2 text-slate-900 font-black text-[10px] tracking-wider uppercase">
                                <span class="bg-[#e42313] text-white px-2 py-0.5 rounded font-black text-[9px]">QRIS</span>
                                <span>STANDAR PEMBAYARAN NASIONAL</span>
                            </div>
                        </div>

                        <div class="space-y-1">
                            <p class="text-xs text-slate-300 font-semibold">Pindai dengan aplikasi perbankan atau e-wallet apa saja:</p>
                            <p class="text-[11px] text-slate-400">BCA, Mandiri Livin', BRImo, BNI, GoPay, OVO, DANA, ShopeePay, LinkAja</p>
                        </div>

                        <!-- Animated Status Badge -->
                        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs font-bold text-amber-300">
                            <i class="fa-regular fa-clock fa-spin"></i>
                            <span>Menunggu pembayaran...</span>
                        </div>

                        <!-- Sandbox Simulator Helper -->
                        ${(qris.is_mock || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? `
                        <div class="pt-3 border-t border-slate-800/80 flex flex-col items-center">
                            <button type="button" onclick="simulateQrisPayment('${qris.order_id}')" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow transition flex items-center gap-2">
                                <i class="fa-solid fa-bolt"></i> 🧪 [Sandbox] Simulasikan Pembayaran Berhasil
                            </button>
                            <span class="text-[10px] text-slate-400 mt-1">Gunakan tombol ini untuk menguji verifikasi otomatis tanpa uang riil</span>
                        </div>` : ''}
                    </div>

                    <div class="flex justify-center text-slate-400"><i class="fa-solid fa-arrow-down text-xs"></i></div>

                    <!-- LANGKAH 4: Pembayaran Diverifikasi Otomatis -->
                    <div id="qris-step-4" class="bg-black/90 border border-slate-800 rounded-xl p-4 text-white opacity-70 transition-all duration-300">
                        <p class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">LANGKAH 4</p>
                        <h4 class="font-bold text-sm text-slate-200">Pembayaran diverifikasi otomatis</h4>
                        <p class="text-xs text-slate-400 mt-1 leading-relaxed">
                            Gateway mengirim notifikasi ke backend. Sistem memverifikasi keaslian notifikasi, nominal, dan transaksi sebelum mengubah status menjadi <span class="bg-slate-800 px-1.5 py-0.5 rounded text-white font-mono text-[11px]">paid</span>.
                        </p>
                    </div>

                    <div class="flex justify-center text-slate-400"><i class="fa-solid fa-arrow-down text-xs"></i></div>

                    <!-- LANGKAH 5: Provisioning Website -->
                    <div id="qris-step-5" class="bg-black/90 border border-slate-800 rounded-xl p-4 text-white opacity-70 transition-all duration-300">
                        <div class="flex items-center gap-2">
                            <i class="fa-regular fa-circle-check text-emerald-400 text-sm"></i>
                            <h4 class="font-bold text-sm text-slate-200">LANGKAH 5 — Provisioning website</h4>
                        </div>
                        <p class="text-xs text-slate-400 mt-1 leading-relaxed">
                            Proyek masuk antrean deployment. Pelanggan melihat status proyek dan menerima konfirmasi setelah website benar-benar berhasil diterbitkan.
                        </p>
                    </div>
                </div>

                <!-- [UU PDP] Consent Checkbox -->
                <div class="my-4 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                    <label class="flex items-start gap-3 cursor-pointer select-none" for="consent-terms-qris">
                        <input type="checkbox" id="consent-terms-qris" class="mt-1 w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" ${WizardState.consentTerms ? 'checked' : ''}
                            onchange="WizardState.consentTerms=this.checked; if(this.checked) WizardState.consentTermsAt=new Date().toISOString(); saveWizardDraft();">
                        <span class="text-xs text-slate-700 leading-relaxed">
                            Saya telah membaca dan menyetujui <a href="syarat-ketentuan.html" target="_blank" class="text-brand-600 underline font-bold hover:text-brand-800">Syarat & Ketentuan</a> serta <a href="kebijakan-pengembalian.html" target="_blank" class="text-brand-600 underline font-bold hover:text-brand-800">Kebijakan Pengembalian</a> HatiTiga.
                            <span class="text-red-500 font-bold">*</span>
                        </span>
                    </label>
                </div>

                <div class="flex justify-between border-t border-slate-100 pt-6">
                    <button onclick="WizardState.currentStep--; renderWizardStep()" class="px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition"><i class="fa-solid fa-arrow-left mr-2"></i> Kembali</button>
                    <div class="text-right">
                        <span class="text-xs text-slate-400 font-medium mr-2">Status: Menunggu Pembayaran</span>
                    </div>
                </div>`;
            }
        } else {
            // ==========================================================
            // 🏦 JALUR 2: TRANSFER BANK MANUAL (ORDER DULU + KODE UNIK OTOMATIS)
            // ==========================================================
            html += `
            <div class="bg-blue-50 border border-blue-100 rounded-xl p-5 mb-6 space-y-2">
                <div class="flex items-start justify-between gap-3">
                    <div>
                        <p class="text-sm font-bold text-blue-900">Pembayaran Transfer Bank Terverifikasi Kode Unik</p>
                        <p class="text-xs text-slate-600 mt-1 leading-relaxed">
                            Sistem akan membuat tagihan resmi dengan <strong>potongan kode unik (Rp 1 - Rp 499)</strong> serta menampilkan rekening tujuan setelah Anda klik tombol <strong>Buat Tagihan Transfer</strong> di bawah ini.
                        </p>
                    </div>
                    <i class="fa-solid fa-building-columns text-blue-400 text-2xl shrink-0"></i>
                </div>
                <div class="text-[11px] font-semibold text-blue-800 bg-white/80 px-3 py-2 rounded-lg border border-blue-200/70">
                    Pratinjau Estimasi: <span class="font-mono font-bold">${PricingEngine.formatRp(pricing.total)}</span> (akan dikurangi potongan kode unik saat tagihan terbit)
                </div>
            </div>

            <div class="mb-6">
                <label class="block text-sm font-bold text-slate-700 mb-1.5">Unggah Bukti Transfer <span class="text-xs font-normal text-slate-400">(Opsional, bisa diunggah setelah membuat tagihan)</span></label>
                <div class="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center hover:bg-slate-50 transition cursor-pointer" onclick="document.getElementById('wiz-proof').click()">
                    <i class="fa-solid fa-cloud-arrow-up text-2xl text-brand-400 mb-1.5"></i>
                    <p class="text-sm text-slate-600 font-medium" id="wiz-proof-text">${escapeHtml(WizardState.proofFileName || 'Klik untuk pilih gambar struk jika sudah transfer (JPG/PNG/WEBP, maks. 5MB)')}</p>
                    <input type="file" id="wiz-proof" class="hidden" accept="image/jpeg,image/png,image/webp" onchange="handleProofUpload(event)">
                </div>
                <p id="wiz-proof-error" class="text-xs text-red-500 font-bold mt-2 hidden"></p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div>
                    <label class="block text-sm font-bold text-slate-700 mb-2">Bank Asal Pengirim</label>
                    <input type="text" id="wiz-sender-bank" placeholder="Misal: BCA / Mandiri / BRI" value="${escapeHtml(WizardState.senderBank || '')}" class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" oninput="WizardState.senderBank=this.value; saveWizardDraft()" onchange="WizardState.senderBank=this.value; saveWizardDraft()">
                </div>
                <div>
                    <label class="block text-sm font-bold text-slate-700 mb-2">Atas Nama Pengirim</label>
                    <input type="text" id="wiz-sender-name" placeholder="Nama pemilik rekening" value="${escapeHtml(WizardState.senderName || '')}" class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none" oninput="WizardState.senderName=this.value; saveWizardDraft()" onchange="WizardState.senderName=this.value; saveWizardDraft()">
                </div>
            </div>

            <!-- [UU PDP] Consent Checkbox -->
            <div class="mb-8 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                <label class="flex items-start gap-3 cursor-pointer select-none" for="consent-terms">
                    <input type="checkbox" id="consent-terms" class="mt-1 w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" ${WizardState.consentTerms ? 'checked' : ''}
                        onchange="WizardState.consentTerms=this.checked; if(this.checked) WizardState.consentTermsAt=new Date().toISOString(); saveWizardDraft(); updateConsentButton('btn-submit-order', ['consent-terms'], false);">
                    <span class="text-sm text-slate-700 leading-relaxed">
                        Saya telah membaca dan menyetujui <a href="syarat-ketentuan.html" target="_blank" class="text-brand-600 underline font-bold hover:text-brand-800">Syarat & Ketentuan</a> serta <a href="kebijakan-pengembalian.html" target="_blank" class="text-brand-600 underline font-bold hover:text-brand-800">Kebijakan Pengembalian</a> HatiTiga.
                        <span class="text-red-500 font-bold">*</span>
                    </span>
                </label>
            </div>

            <div class="flex justify-between border-t border-slate-100 pt-6">
                <button onclick="WizardState.currentStep--; renderWizardStep()" class="px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition"><i class="fa-solid fa-arrow-left mr-2"></i> Kembali</button>
                <button onclick="submitOrder()" class="px-8 py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition shadow-lg" ${!WizardState.consentTerms ? 'disabled style="opacity:0.5"' : ''} id="btn-submit-order">Buat Tagihan Transfer</button>
            </div>`;
        }

        html += `</div>`;
    }

    container.innerHTML = html;
    updateStickySummary();
}

function updateStickySummary() {
    const summary = document.getElementById('sticky-summary-container');
    if (!summary) return;

    const pricing = PricingEngine.calculateTotal(
        WizardState.domain.ext,
        WizardState.durationYears,
        WizardState.serviceTier,
        WizardState.appliedCoupon ? WizardState.appliedCoupon.discountAmount : 0
    );
    const tierText = WizardState.serviceTier === 'managed_setup' ? 'Terima Beres (+Rp 400rb)' : 'Mandiri (DIY)';
    
    summary.innerHTML = `
    <div class="p-6 border-b border-slate-100">
        <h3 class="text-lg font-black text-slate-900"><i class="fa-solid fa-receipt text-brand-500 mr-2"></i> Ringkasan Pesanan</h3>
    </div>
    <div class="p-6 bg-slate-50/50 space-y-4">
        <div class="flex justify-between items-start text-sm">
            <span class="text-slate-500 font-bold">Domain:</span>
            <span class="font-medium text-slate-800 text-right">${escapeHtml(WizardState.domain.fullDomain || '-')}</span>
        </div>
        <div class="dashed-divider"></div>
        <div class="flex justify-between items-start text-sm">
            <span class="text-slate-500 font-bold">Template:</span>
            <span class="font-medium text-slate-800 text-right">${escapeHtml(WizardState.template ? WizardState.template.name : '-')}</span>
        </div>
        <div class="dashed-divider"></div>
        <div class="flex justify-between items-start text-sm">
            <span class="text-slate-500 font-bold">Durasi:</span>
            <span class="font-medium text-slate-800 text-right">${WizardState.durationYears} Tahun</span>
        </div>
        <div class="dashed-divider"></div>
        <div class="flex justify-between items-start text-sm">
            <span class="text-slate-500 font-bold">Mode Setup:</span>
            <span class="font-medium text-slate-800 text-right">${tierText}</span>
        </div>
        ${WizardState.appliedCoupon ? `
        <div class="dashed-divider"></div>
        <div class="flex justify-between items-start text-sm text-emerald-700">
            <span class="font-bold">Kupon (${escapeHtml(WizardState.appliedCoupon.code)}):</span>
            <span class="font-bold text-right">-${PricingEngine.formatRp(pricing.couponDiscount)}</span>
        </div>` : ''}
        <div class="dashed-divider"></div>
        
        <div class="flex justify-between items-end pt-4">
            <div>
                <p class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Total Tagihan</p>
                <p class="text-[10px] text-slate-400">Perpanjangan Thn ke-2+: ${PricingEngine.formatRp(pricing.renewalTotal)}/thn</p>
            </div>
            <div class="text-right">
                <p class="text-2xl font-black text-brand-600">${PricingEngine.formatRp(pricing.total)}</p>
            </div>
        </div>
    </div>
    <div class="p-6 pt-0 bg-slate-50/50">
        <div class="text-center text-xs text-slate-500 font-medium p-3 bg-slate-100 rounded-lg">
            Status: <span class="text-slate-800 font-bold">Draft / Mengisi Form</span>
        </div>
    </div>
    `;
}

async function checkDomainAvailability() {
    const nameInputEl = document.getElementById('wiz-domain-name');
    const extSelectEl = document.getElementById('wiz-domain-ext');
    const rawInput = nameInputEl ? nameInputEl.value : (WizardState.domain.name || '');
    const ext = extSelectEl ? extSelectEl.value : (WizardState.domain.ext || '.com');
    const name = rawInput.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    
    if(!name) { alert('Masukkan nama domain!'); return; }
    
    const btn = document.getElementById('btn-check-domain');
    if(btn) {
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-2"></i> Mengecek...';
        btn.disabled = true;
    }
    
    WizardState.domain.name = name;
    WizardState.domain.ext = ext;
    const fullDomain = name + ext;
    WizardState.domain.fullDomain = fullDomain;
    WizardState.domain.checkStatus = 'checking';
    WizardState.domain.errorMessage = '';
    WizardState.qrisData = null;

    if (ext === '.id' && name.length <= 4) {
        WizardState.domain.available = false;
        WizardState.domain.checkStatus = 'error';
        WizardState.domain.errorMessage = 'Domain .id dengan 2-4 karakter adalah Domain Premium PANDI (harga khusus) dan tidak termasuk paket standar.';
        saveWizardDraft();
        renderWizardStep();
        return;
    }

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const baseUrl = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : '') || `${window.location.protocol}//${window.location.hostname}:5000`;
        const backendRes = await fetch(`${baseUrl}/api/domains/check?domain=${encodeURIComponent(fullDomain)}`, {
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (!backendRes.ok) {
            throw new Error(`HTTP ${backendRes.status}`);
        }

        const backendData = await backendRes.json();
        if (backendData && backendData.available === true) {
            WizardState.domain.available = true;
            WizardState.domain.checkStatus = 'available';
            WizardState.domain.errorMessage = '';
        } else {
            WizardState.domain.available = false;
            WizardState.domain.checkStatus = (backendData && (backendData.isPremium || backendData.error)) ? 'error' : 'taken';
            WizardState.domain.errorMessage = (backendData && backendData.reason) || '';
        }
    } catch (err) {
        // Fail-Closed: never mark a domain available when backend registrar/RDAP check cannot be reached
        WizardState.domain.available = false;
        WizardState.domain.checkStatus = 'error';
        WizardState.domain.errorMessage = 'Gagal menghubungi server verifikasi domain resmi. Silakan periksa jaringan Anda lalu klik Cek kembali.';
    }
    
    saveWizardDraft();
    renderWizardStep();
}

function selectDuration(years) {
    WizardState.durationYears = years;
    WizardState.qrisData = null;
    if (WizardState.appliedCoupon) {
        window.applyCheckoutCoupon(true);
    }
    saveWizardDraft();
    renderWizardStep();
}

window.selectServiceTier = function(tier) {
    WizardState.serviceTier = tier === 'managed_setup' ? 'managed_setup' : 'diy';
    WizardState.qrisData = null;
    if (WizardState.appliedCoupon) {
        window.applyCheckoutCoupon(true);
    }
    saveWizardDraft();
    renderWizardStep();
};

window.applyCheckoutCoupon = async function(silentRevalidate) {
    const inputEl = document.getElementById('wiz-coupon-input');
    const code = String((inputEl ? inputEl.value : WizardState.couponInput) || '').toUpperCase().trim();
    if (!code) {
        if (!silentRevalidate) {
            WizardState.couponError = 'Masukkan kode kupon terlebih dahulu.';
            renderWizardStep();
        }
        return;
    }

    WizardState.couponInput = code;
    WizardState.couponChecking = true;
    WizardState.couponError = '';
    if (!silentRevalidate) renderWizardStep();

    try {
        const baseUrl = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : '') || `${window.location.protocol}//${window.location.hostname}:5000`;
        const res = await fetch(`${baseUrl}/api/orders/validate-coupon`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                coupon_code: code,
                domain_ext: WizardState.domain.ext,
                duration_years: WizardState.durationYears,
                service_tier: WizardState.serviceTier
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.valid) {
            WizardState.appliedCoupon = null;
            WizardState.couponError = data.error || 'Kode kupon tidak valid atau tidak berlaku.';
        } else {
            WizardState.appliedCoupon = {
                code: data.code,
                discountAmount: Number(data.discount_amount || 0)
            };
            WizardState.couponError = '';
            WizardState.qrisData = null;
        }
    } catch (_) {
        if (!silentRevalidate) {
            WizardState.couponError = 'Gagal menghubungi server untuk memvalidasi kupon.';
        }
    } finally {
        WizardState.couponChecking = false;
        saveWizardDraft();
        renderWizardStep();
    }
};

window.removeCheckoutCoupon = function() {
    WizardState.appliedCoupon = null;
    WizardState.couponInput = '';
    WizardState.couponError = '';
    WizardState.qrisData = null;
    saveWizardDraft();
    renderWizardStep();
};

function handleProofUpload(e) {
    if(e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        const maxSize = 5 * 1024 * 1024; // 5MB
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        const errorEl = document.getElementById('wiz-proof-error');

        // Validate file size
        if (file.size > maxSize) {
            if (errorEl) { errorEl.textContent = 'Ukuran file terlalu besar. Maksimal 5MB.'; errorEl.classList.remove('hidden'); }
            e.target.value = ''; return;
        }
        // Validate file type (JPG/PNG/WEBP only — PDF/SVG ditolak demi keamanan)
        if (!allowedTypes.includes(file.type)) {
            if (errorEl) { errorEl.textContent = 'Format file tidak didukung. Gunakan gambar JPG, PNG, atau WEBP.'; errorEl.classList.remove('hidden'); }
            e.target.value = ''; return;
        }
        if (errorEl) errorEl.classList.add('hidden');

        WizardState.proofFileName = file.name;
        WizardState.proofUploadedAt = new Date().toISOString();
        WizardState.proofStatus = 'uploaded';
        WizardState._proofFileObject = file;
        saveWizardDraft();
        renderWizardStep();
    }
}

// [UU PDP] Helper to enable/disable buttons based on consent checkbox state
function updateConsentButton(btnId, checkboxIds, alsoCheckProof) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    let allChecked = checkboxIds.every(id => document.getElementById(id)?.checked);
    if (alsoCheckProof) allChecked = allChecked && WizardState.proofFileName;
    btn.disabled = !allChecked;
    btn.style.opacity = allChecked ? '1' : '0.5';
}

function nextStep() {
    if (WizardState.currentStep === 1 && !WizardState.domain.available) return;
    if (WizardState.currentStep === 3) {
        // sync
        WizardState.customer.name = document.getElementById('wiz-cust-name').value;
        WizardState.customer.email = document.getElementById('wiz-cust-email').value;
        WizardState.customer.wa = document.getElementById('wiz-cust-wa').value;
        WizardState.customer.businessName = document.getElementById('wiz-cust-biz').value;
        if (!WizardState.customer.name || !WizardState.customer.email || !WizardState.customer.wa || !WizardState.customer.businessName) {
            alert('Mohon lengkapi field bertanda bintang (*)');
            return;
        }
        // [UU PDP] Validate consent
        if (!WizardState.consentPrivacy) {
            alert('Anda harus menyetujui Kebijakan Privasi untuk melanjutkan.');
            return;
        }
    }
    WizardState.currentStep++;
    saveWizardDraft();
    renderWizardStep();
}

function submitOrder() {
    if (!WizardState.consentPrivacy || !WizardState.consentPrivacyAt || !WizardState.consentTerms || !WizardState.consentTermsAt) {
        alert('Mohon centang persetujuan Kebijakan Privasi dan Syarat & Ketentuan sebelum membuat tagihan.');
        return;
    }

    const btn = document.getElementById('btn-submit-order');
    if(btn) {
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-2"></i> Membuat Tagihan...';
        btn.disabled = true;
    }

    const stickySummary = document.getElementById('sticky-summary-container');
    const stickyCol = stickySummary ? (stickySummary.closest('.lg\\:col-span-1') || stickySummary.parentElement) : null;
    if (stickyCol) stickyCol.style.display = 'none';

    const hasOptionalProof = Boolean(WizardState._proofFileObject || WizardState.proofToken);
    const container = document.getElementById('wizard-steps-container');
    if (container) {
        container.classList.remove('lg:col-span-2');
        container.classList.add('lg:col-span-3', 'max-w-2xl', 'mx-auto', 'w-full');
        container.innerHTML = `
        <div class="bg-white p-8 sm:p-10 rounded-2xl border border-slate-200 shadow-sm text-center space-y-6 max-w-xl mx-auto my-4 fade-in">
            <div class="relative w-20 h-20 mx-auto flex items-center justify-center">
                <div class="absolute inset-0 border-4 border-slate-200 rounded-full"></div>
                <div class="absolute inset-0 border-4 border-brand-600 border-t-transparent rounded-full animate-spin"></div>
                <i class="fa-solid fa-receipt text-2xl text-brand-600"></i>
            </div>
            <div class="space-y-1.5">
                <h3 class="text-2xl font-black tracking-tight text-slate-900" id="rt-title">${hasOptionalProof ? '1. Mengunggah & Mengamankan Bukti Transfer...' : '1. Menerbitkan Tagihan Kode Unik...'}</h3>
                <p class="text-slate-500 text-sm max-w-sm mx-auto" id="rt-sub">${hasOptionalProof ? 'File gambar struk Anda sedang diproses secara aman di server...' : 'Sistem sedang mengalokasikan kode unik verifikasi otomatis untuk pesanan Anda...'}</p>
            </div>
            
            <div class="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200 p-0.5">
                <div id="rt-bar" class="bg-brand-600 h-full w-[25%] transition-all duration-500 rounded-full"></div>
            </div>
            <div class="flex justify-between text-xs font-bold text-slate-400 px-1 uppercase tracking-wider">
                <span>Status Eksekusi Cloud</span>
                <span id="rt-percent" class="text-brand-600 font-black">25%</span>
            </div>
        </div>`;
    }

    setTimeout(async () => {
        let uploadedProofToken = WizardState.proofToken || '';
        if (WizardState._proofFileObject) {
            try {
                const formData = new FormData();
                formData.append('file', WizardState._proofFileObject);
                const uploadBaseUrl = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : '') || `${window.location.protocol}//${window.location.hostname}:5000`;
                const upRes = await fetch(`${uploadBaseUrl}/api/upload/proof`, {
                    method: 'POST',
                    body: formData
                });
                const upData = await upRes.json().catch(() => ({}));
                if (!upRes.ok || !upData.proof_token) {
                    throw new Error(upData.error || `Gagal mengunggah bukti pembayaran (HTTP ${upRes.status}).`);
                }
                uploadedProofToken = upData.proof_token;
                WizardState.proofToken = uploadedProofToken;
                saveWizardDraft();
            } catch (upErr) {
                renderWizardStep();
                const restoredErrorEl = document.getElementById('wiz-proof-error');
                if (restoredErrorEl) {
                    restoredErrorEl.textContent = upErr.message || 'Gagal mengunggah file bukti transfer. Silakan coba lagi.';
                    restoredErrorEl.classList.remove('hidden');
                } else {
                    alert(upErr.message || 'Gagal mengunggah file bukti transfer.');
                }
                return;
            }
        }

        // Step 2 Progress UI
        const rtTitle = document.getElementById('rt-title');
        const rtSub = document.getElementById('rt-sub');
        const rtBar = document.getElementById('rt-bar');
        const rtPercent = document.getElementById('rt-percent');

        if(rtTitle) rtTitle.innerText = "2. Memvalidasi & Mengamankan Domain...";
        if(rtSub) rtSub.innerText = `Mendaftarkan ${WizardState.domain.fullDomain} dan menerbitkan tagihan transfer resmi...`;
        if(rtBar) rtBar.style.width = "60%";
        if(rtPercent) rtPercent.innerText = "60%";

        const now = new Date();
        const yyyymmdd = now.toISOString().split('T')[0].replace(/-/g, '');
        const randomStr = Math.random().toString(36).substr(2, 4).toUpperCase();
        const orderId = `HTWS-${yyyymmdd}-${randomStr}`;

        const result = await HTWS_Storage.createCustomerIfNeeded(
            WizardState.customer.email,
            WizardState.customer.name,
            WizardState.customer.wa,
            WizardState.domain.fullDomain,
            WizardState.template.name,
            WizardState.template.id,
            orderId
        );

        const pricing = PricingEngine.calculateTotal(
            WizardState.domain.ext,
            WizardState.durationYears,
            WizardState.serviceTier,
            WizardState.appliedCoupon ? WizardState.appliedCoupon.discountAmount : 0
        );

        let deadline = new Date();
        deadline.setDate(deadline.getDate() + 2);

        const order = {
            id: orderId,
            customerId: result.customerId,
            customerName: WizardState.customer.name,
            email: WizardState.customer.email,
            whatsapp: WizardState.customer.wa,
            businessName: WizardState.customer.businessName,
            businessCategory: WizardState.customer.businessCategory,
            businessAddress: WizardState.customer.businessAddress,
            notes: WizardState.customer.notes,
            
            domainName: WizardState.domain.name,
            domainExtension: WizardState.domain.ext,
            fullDomain: WizardState.domain.fullDomain,
            
            templateId: WizardState.template.id,
            templateName: WizardState.template.name,
            
            durationYears: WizardState.durationYears,
            serviceTier: WizardState.serviceTier,
            couponCode: WizardState.appliedCoupon ? WizardState.appliedCoupon.code : null,
            packageName: `Paket ${WizardState.durationYears} Tahun (${WizardState.serviceTier === 'managed_setup' ? 'Terima Beres' : 'Mandiri'})`,
            
            status: uploadedProofToken ? 'payment_review' : 'awaiting_transfer',
            paymentStatus: 'awaiting_verification',
            
            total: pricing.total,
            renewalTotal: pricing.renewalTotal,
            breakdown: pricing.breakdown,
            
            proofFileName: WizardState.proofFileName,
            proofUploadedAt: WizardState.proofUploadedAt,
            senderBank: WizardState.senderBank,
            senderName: WizardState.senderName,
            
            consentPrivacyAt: WizardState.consentPrivacyAt,
            consentTermsAt: WizardState.consentTermsAt,
            
            createdAt: now.toISOString(),
            paymentDeadline: deadline.toISOString(),
            paidAt: null,
            startedAt: null,
            liveAt: null,
            expiresAt: null,

            portalEmail: result.portalEmail,
            portalPassword: result.portalPassword
        };

        HTWS_Storage.saveOrder(order);

        if(rtTitle) rtTitle.innerText = "3. Sinkronisasi Database & Tagihan Server...";
        if(rtSub) rtSub.innerText = "Mengambil nominal transfer unik dan informasi rekening resmi HatiTiga...";
        if(rtBar) rtBar.style.width = "90%";
        if(rtPercent) rtPercent.innerText = "90%";

        let syncedToCloud = false;
        let failureReason = '';
        let paymentInstruction = null;
        try {
            const apiUrl = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : `${window.location.protocol}//${window.location.hostname}:5000`) + '/api/orders/checkout';
            const templateFamily = order.templateId === 'corptrust-profile' || order.templateId === 'lokal-onlineshop' ? 'company_profile' : 'export_catalog';
            
            const checkoutHeaders = { 'Content-Type': 'application/json' };
            if (window.supabaseClient) {
                try {
                    const { data: { session } } = await window.supabaseClient.auth.getSession();
                    if (session && session.access_token) {
                        checkoutHeaders['Authorization'] = 'Bearer ' + session.access_token;
                    }
                } catch (e) {}
            }

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: checkoutHeaders,
                body: JSON.stringify({
                    domain_name: order.fullDomain,
                    owner_email: order.email,
                    template_id: order.templateId,
                    template_family: templateFamily,
                    business_name: order.businessName || order.customerName,
                    business_type: order.businessCategory || '',
                    address: order.businessAddress || '',
                    phone: order.whatsapp || '',
                    sender_bank: order.senderBank || '',
                    sender_name: order.senderName || '',
                    proof_token: uploadedProofToken || null,
                    duration_years: order.durationYears || 1,
                    domain_ext: order.domainExtension || '.com',
                    service_tier: order.serviceTier || 'diy',
                    coupon_code: order.couponCode || null,
                    consent_privacy_at: order.consentPrivacyAt,
                    consent_terms_at: order.consentTermsAt,
                    consent_doc_version: 'v1.0-2026'
                })
            });

            if (response.ok) {
                const resData = await response.json();
                console.log("✅ Pesanan berhasil dicatat oleh Backend Server!", resData);
                if (resData.project && resData.project.id) {
                    order.supabaseId = resData.project.id;
                    HTWS_Storage.updateOrder(order);
                }
                paymentInstruction = resData.payment_instruction || null;
                if (paymentInstruction && paymentInstruction.expected_amount) {
                    order.total = paymentInstruction.expected_amount;
                    HTWS_Storage.updateOrder(order);
                }
                syncedToCloud = true;
            } else {
                try {
                    const errData = await response.json();
                    failureReason = errData.error || `Server status ${response.status}`;
                } catch(e) {
                    failureReason = `Server status ${response.status}`;
                }
            }
        } catch (err) {
            console.warn("⚠️ Backend API offline atau request gagal:", err.message);
            failureReason = err.message || 'Koneksi ke server backend terputus.';
        }

        // --- [RECOVERY SCREEN] Jika backend tidak merespons, tampilkan recovery screen yang menenangkan & kaya aksi ---
        if (!syncedToCloud) {
            console.error("❌ Gagal menyimpan pesanan: Backend API tidak dapat dihubungi.", failureReason);
            renderOrderErrorScreen(container, order, failureReason);
            return; // Stop checkout flow — jangan lanjut ke success screen
        }

        // --- [POST-CHECKOUT SESSION CONTEXT] ---
        try {
            const orderContext = {
                orderId: order.supabaseId || order.id,
                email: order.email,
                customerName: order.customerName,
                domain: order.fullDomain,
                timestamp: new Date().getTime()
            };
            localStorage.setItem('htws_last_checkout_v1', JSON.stringify(orderContext));
        } catch(e) {}

        // Hapus draf karena order sudah resmi terbuat!
        try { localStorage.removeItem('htws_checkout_draft_v1'); } catch(e) {}

        if(rtBar) rtBar.style.width = "100%";
        if(rtPercent) rtPercent.innerText = "100%";

        setTimeout(() => {
            if (paymentInstruction && paymentInstruction.status === 'awaiting_transfer') {
                WizardState.manualInstruction = paymentInstruction;
                renderManualTransferInstructionScreen(container, paymentInstruction, order, result);
            } else {
                renderOrderSuccessScreen(container, order.supabaseId || orderId, result, WizardState);
            }
        }, 450);

    }, 500);
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function renderOrderErrorScreen(container, order, failureReason) {
    if (!container) return;

    // Ambil nomor WhatsApp customer care dari CONFIG atau fallback resmi
    const waNumber = (typeof CONFIG !== 'undefined' && CONFIG.whatsappNumber) ? CONFIG.whatsappNumber : '6281122334455';
    
    // Pesan otomatis yang terformat rapi untuk WhatsApp
    const waText = `Halo Admin Webdagang.id (HatiTiga),\n\nSaya mengalami kendala koneksi saat menyelesaikan pesanan di website. Mohon dibantu verifikasi manual ya:\n\n📋 *Rincian Pesanan:*\n• No. Draf: ${order.id || '-'}\n• Domain: ${order.fullDomain || '-'}\n• Pemesan: ${order.customerName || '-'}\n• No. WhatsApp: ${order.whatsapp || '-'}\n• Paket: ${order.packageName || 'Paket 1 Tahun'}\n• Total: Rp ${Number(order.total || 499000).toLocaleString('id-ID')}\n• Bank Pengirim: ${order.senderBank || '-'} a.n ${order.senderName || '-'}\n\nBukti transfer sudah saya upload di formulir web. Mohon konfirmasinya. Terima kasih!`;
    const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(waText)}`;

    const reasonText = failureReason ? escapeHtml(failureReason) : 'Jaringan internet terputus atau server sedang sibuk.';

    container.innerHTML = `
    <div class="bg-white p-8 sm:p-10 rounded-2xl border border-slate-200 shadow-sm text-center space-y-6 max-w-xl mx-auto my-4 fade-in">
        <!-- Static Warning Icon (No Bounce, No Ping) -->
        <div class="w-16 h-16 mx-auto flex items-center justify-center bg-amber-50 text-amber-600 rounded-xl border border-amber-200/80">
            <i class="fa-solid fa-triangle-exclamation text-2xl"></i>
        </div>

        <div class="space-y-2">
            <div class="inline-flex items-center gap-2 px-3 py-1 bg-amber-50 border border-amber-200/80 rounded-full text-xs font-bold text-amber-800">
                <span class="w-2 h-2 rounded-full bg-amber-500"></span>
                Koneksi Terputus Sesaat
            </div>
            <h3 class="text-2xl font-black text-slate-900">Pesanan Tersimpan Aman</h3>
            <p class="text-slate-600 text-sm max-w-md mx-auto leading-relaxed">
                Jangan khawatir! Seluruh rincian domain, data profil bisnis, dan bukti pembayaran Anda <strong class="text-slate-900 font-bold">sudah tersimpan aman</strong> di perangkat ini. Anda tidak perlu mengulang pengisian formulir.
            </p>
        </div>

        <!-- Order Summary Pill Box -->
        <div class="bg-slate-50 border border-slate-200 rounded-xl p-5 text-left space-y-3">
            <div class="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">No. Draf Pesanan</span>
                <span class="text-xs font-black text-slate-800 font-mono tracking-wider bg-white px-2.5 py-1 rounded border border-slate-200">${order.id || '-'}</span>
            </div>
            <div class="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Domain Pesanan</span>
                <span class="text-sm font-extrabold text-brand-600 flex items-center gap-1.5">
                    <i class="fa-solid fa-globe text-xs"></i> ${order.fullDomain || '-'}
                </span>
            </div>
            <div class="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Tagihan</span>
                <span class="text-sm font-black text-slate-900">Rp ${Number(order.total || 499000).toLocaleString('id-ID')}</span>
            </div>
            <div class="flex items-center justify-between pt-0.5">
                <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Status Bukti Transfer</span>
                <span class="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <i class="fa-solid fa-circle-check text-xs"></i> Tersimpan di Draf
                </span>
            </div>
        </div>

        <!-- Diagnostic Alert -->
        <div class="bg-amber-50/70 border border-amber-200 rounded-xl px-4 py-2.5 text-left flex items-start gap-2.5 text-xs text-amber-900">
            <i class="fa-solid fa-circle-info text-amber-600 mt-0.5 text-sm flex-shrink-0"></i>
            <div class="leading-snug">
                <strong>Penyebab:</strong> ${reasonText}
            </div>
        </div>

        <!-- Action Buttons (Standard Flat Shadows, No Colored Glow) -->
        <div class="space-y-2.5 pt-1">
            <!-- 1. Coba Kirim Ulang -->
            <button onclick="submitOrder()" id="btn-retry-submit" class="w-full py-3.5 px-6 bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm rounded-xl shadow-sm active:scale-[0.99] transition flex items-center justify-center gap-2">
                <i class="fa-solid fa-rotate-right text-sm"></i>
                <span>Coba Kirim Ulang Sekarang</span>
            </button>

            <!-- 2. Hubungi WhatsApp Admin -->
            <a href="${waUrl}" target="_blank" id="btn-wa-order" class="w-full py-3.5 px-6 bg-[#25D366] hover:bg-[#1ebe57] text-white font-bold text-sm rounded-xl shadow-sm active:scale-[0.99] transition flex items-center justify-center gap-2">
                <i class="fa-brands fa-whatsapp text-base"></i>
                <span>Selesaikan Cepat via WhatsApp Admin</span>
            </a>

            <!-- 3. Kembali & Edit Formulir -->
            <button onclick="backToOrderWizard()" class="w-full py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 font-bold text-xs rounded-xl border border-slate-200 transition flex items-center justify-center gap-1.5">
                <i class="fa-solid fa-arrow-left text-xs"></i>
                <span>Kembali & Periksa Formulir</span>
            </button>
        </div>

        <p class="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
            Bantuan darurat? Tim CS HatiTiga siap melayani Anda di <strong>+${waNumber}</strong>
        </p>
    </div>`;
}

function backToOrderWizard() {
    const stickySummary = document.getElementById('sticky-summary-container');
    const stickyCol = stickySummary ? (stickySummary.closest('.lg\\:col-span-1') || stickySummary.parentElement) : null;
    if (stickyCol) stickyCol.style.display = '';

    const container = document.getElementById('wizard-steps-container');
    if (container) {
        container.classList.remove('lg:col-span-3', 'max-w-2xl', 'mx-auto', 'w-full');
        container.classList.add('lg:col-span-2');
    }
    renderWizardStep();
}

function _escapeOrderHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderOrderSuccessScreen(container, orderId, result, WizardState) {
    if (!container) return;
    const isInstantPaid = result && (result.paymentMethod === 'qris' || result.paymentMethod === 'manual_paid');
    const isExistingSession = result && result.isNewUser === false;
    const safeOrderId = _escapeOrderHtml(orderId);
    const safeEmail = _escapeOrderHtml(result?.portalEmail || WizardState?.customer?.email || '');
    const safeDomain = _escapeOrderHtml(WizardState?.domain?.fullDomain || '');

    const headline = isInstantPaid
        ? 'Pembayaran Terverifikasi & Website Diproses Otomatis!'
        : 'Pesanan & Bukti Transfer Diterima!';
    const subtitle = isInstantPaid
        ? 'Sistem sedang mendaftarkan domain, menyiapkan hosting Nginx + SSL Let\'s Encrypt, dan mengirim tautan aktivasi portal ke email Anda.'
        : 'Terima kasih atas pesanan Anda. Tim kami akan memverifikasi mutasi pembayaran Anda dalam waktu cepat dan mengaktifkan website beserta tautan portal Anda.';
    const accessStatusText = isExistingSession
        ? 'Akun portal Anda sudah aktif di perangkat ini. Anda dapat langsung membuka dashboard pelanggan.'
        : (isInstantPaid
            ? 'Tautan aktivasi password telah dikirim otomatis ke email Anda (periksa folder Kotak Masuk atau Spam).'
            : 'Tautan aktivasi password akan dikirim ke email Anda segera setelah pembayaran diverifikasi.');
    const domainBadge = isInstantPaid
        ? '<span class="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">Antrean Deploy Otomatis</span>'
        : '<span class="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">Menunggu Verifikasi</span>';
    const primaryHref = isExistingSession ? 'customer_dashboard.html' : 'login.html';
    const primaryLabel = isExistingSession ? 'Buka Dashboard Pelanggan' : 'Ke Halaman Login Portal';

    container.innerHTML = `
            <div class="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm text-center space-y-6 fade-in">
                <div class="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-100">
                    <i class="fa-solid fa-circle-check text-4xl"></i>
                </div>
                <h3 class="text-2xl font-black text-slate-900">${headline}</h3>
                <p class="text-slate-600 text-sm max-w-md mx-auto">
                    ${subtitle}
                </p>
                
                <div class="p-4 bg-slate-50 border border-slate-200 rounded-xl inline-block text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Order ID: <span class="text-slate-800 font-black">${safeOrderId}</span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto text-left">
                    <!-- Box 1: Portal Access -->
                    <div class="bg-brand-50/40 border border-brand-100 rounded-xl p-5 space-y-3">
                        <div class="flex items-center justify-between">
                            <h4 class="font-bold text-brand-800 text-sm flex items-center gap-2">
                                <i class="fa-solid fa-user-shield text-brand-600"></i> Akun Portal Pelanggan
                            </h4>
                            <span class="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">${isExistingSession ? 'Sesi Aktif' : 'Undangan Email'}</span>
                        </div>
                        <p class="text-[11px] text-slate-500 leading-relaxed">
                            Gunakan akun ini untuk masuk ke Visual Editor, memperbarui produk atau konten usaha, serta mengelola langganan tahunan Anda.
                        </p>
                        <div class="space-y-2 pt-1">
                            <div>
                                <label class="block text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Email Login Portal</label>
                                <div class="flex items-center gap-2">
                                    <input type="text" readonly value="${safeEmail}" id="success-portal-email" class="flex-grow px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold outline-none">
                                    <button onclick="copyToClipboard('success-portal-email', this)" class="px-3 py-2 bg-slate-800 text-white rounded-lg text-[11px] font-bold hover:bg-slate-700 transition">Salin</button>
                                </div>
                            </div>
                            <div class="bg-white border border-slate-200 rounded-lg p-2.5 text-[11px] text-slate-600">
                                <span class="font-bold text-slate-700">Status Akses:</span> ${accessStatusText}
                            </div>
                        </div>
                    </div>

                    <!-- Box 2: Automated Domain, Hosting & SSL Provisioning -->
                    <div class="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
                        <div class="flex items-center justify-between">
                            <h4 class="font-bold text-slate-800 text-sm flex items-center gap-2">
                                <i class="fa-solid fa-globe text-brand-600"></i> Domain, Hosting & SSL
                            </h4>
                            ${domainBadge}
                        </div>
                        <p class="text-[11px] text-slate-500 leading-relaxed">
                            Domain <strong>${safeDomain}</strong> dihubungkan otomatis ke server produksi beserta sertifikat HTTPS Let's Encrypt begitu DNS aktif.
                        </p>
                        <div class="space-y-2 pt-1">
                            <div>
                                <label class="block text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Domain Website Usaha</label>
                                <div class="px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-mono font-medium flex items-center justify-between">
                                    <span>https://${safeDomain}</span>
                                    <span class="text-[10px] text-emerald-600 font-sans font-bold">Auto-SSL</span>
                                </div>
                            </div>
                            <div class="bg-white border border-slate-200 rounded-lg p-2.5 text-[11px] text-slate-600">
                                <span class="font-bold text-slate-700">Publikasi Mandiri:</span> Setelah masuk ke dashboard, setiap perubahan di Visual Editor dapat langsung Anda publikasikan ke domain tanpa menunggu antrean manual.
                            </div>
                        </div>
                    </div>
                </div>

                <p class="text-[11px] text-slate-500 font-medium max-w-md mx-auto text-center">
                    <i class="fa-solid fa-envelope-circle-check text-emerald-500 mr-1"></i> ${isExistingSession ? 'Sesi login Anda terdeteksi aktif.' : 'Buka tautan aktivasi di email Anda untuk membuat password pertama, lalu login ke portal.'}
                </p>

                <div class="pt-2 flex flex-col items-center space-y-2">
                    <button onclick="window.location.href='${primaryHref}'" class="w-full max-w-sm py-3.5 bg-brand-600 hover:bg-brand-700 text-white font-extrabold rounded-xl shadow-sm transition text-sm">
                        ${primaryLabel} <i class="fa-solid fa-arrow-right ml-1.5"></i>
                    </button>
                    <span class="text-[11px] text-slate-400"><i class="fa-solid fa-shield-halved text-emerald-500 mr-1"></i> Bukti transaksi tersimpan aman di server</span>
                </div>
            </div>
            `;
        }

function renderManualTransferInstructionScreen(container, instruction, order, authResult) {
    if (!container || !instruction) return;
    if (WizardState.manualPollInterval) clearInterval(WizardState.manualPollInterval);
    if (WizardState.manualTimerInterval) clearInterval(WizardState.manualTimerInterval);

    const expectedAmt = Math.round(Number(instruction.expected_amount || order.total || 0));
    const uniqueCode = Number(instruction.unique_code || 0);
    const formattedFull = expectedAmt.toLocaleString('id-ID');
    const prefixPart = formattedFull.length > 3 ? formattedFull.slice(0, -3) : '';
    const last3Digits = formattedFull.slice(-3);
    const accounts = Array.isArray(instruction.bank_accounts) && instruction.bank_accounts.length > 0
        ? instruction.bank_accounts
        : [{ bank: 'BCA', number: 'Hubungi Admin', holder: 'HatiTiga' }];

    const accountsHtml = accounts.map((acc, idx) => `
        <div class="flex items-center justify-between bg-white p-3.5 rounded-xl border border-blue-200 gap-3">
            <div>
                <p class="text-xs font-bold text-slate-500 uppercase">${_escapeOrderHtml(acc.bank)}</p>
                <input type="text" readonly value="${_escapeOrderHtml(acc.number)}" id="mt-acc-num-${idx}" class="font-mono font-black text-lg text-slate-900 tracking-wider bg-transparent outline-none w-48">
                <p class="text-xs font-bold text-slate-700">a.n ${_escapeOrderHtml(acc.holder)}</p>
            </div>
            <button type="button" onclick="copyToClipboard('mt-acc-num-${idx}', this)" class="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold hover:bg-slate-700 transition shrink-0">Salin Rek</button>
        </div>
    `).join('');

    container.innerHTML = `
    <div class="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6 fade-in max-w-2xl mx-auto">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 mb-1">
                    <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span> Menunggu Transfer Bank
                </span>
                <h3 class="text-xl font-black text-slate-900">Instruksi Pembayaran Tagihan Unik</h3>
                <p class="text-xs text-slate-500 mt-0.5">Domain: <strong class="font-mono text-brand-700">${_escapeOrderHtml(instruction.domain_name)}</strong></p>
            </div>
            <div class="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-right shrink-0">
                <span class="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Batas Waktu (48 Jam)</span>
                <span id="mt-countdown" class="font-mono text-sm font-black text-rose-600">--:--:--</span>
            </div>
        </div>

        <div class="bg-gradient-to-br from-slate-900 to-brand-900 text-white rounded-2xl p-5 sm:p-6 text-center space-y-2 shadow-sm">
            <p class="text-xs text-blue-200 font-semibold uppercase tracking-wider">Transfer Tepat Hingga 3 Digit Terakhir</p>
            <div class="text-3xl sm:text-4xl font-mono font-black tracking-tight flex items-center justify-center gap-1">
                <span>Rp ${prefixPart}</span><span class="bg-amber-400 text-slate-900 px-1.5 py-0.5 rounded-lg">${last3Digits}</span>
            </div>
            <input type="text" readonly value="${expectedAmt}" id="mt-exact-amount-val" class="sr-only">
            <div class="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button type="button" onclick="copyToClipboard('mt-exact-amount-val', this)" class="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold transition border border-white/20">Salin Nominal (${expectedAmt})</button>
            </div>
            ${uniqueCode > 0 ? `<p class="text-[11px] text-emerald-300 pt-1 font-medium">Sudah termasuk potongan kode unik verifikasi otomatis sebesar Rp ${uniqueCode.toLocaleString('id-ID')}</p>` : ''}
        </div>

        <div class="bg-blue-50/70 border border-blue-100 rounded-xl p-4 space-y-2.5">
            <p class="text-xs font-bold text-blue-900 uppercase tracking-wider">Rekening Tujuan Resmi:</p>
            ${accountsHtml}
        </div>

        <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h4 class="text-xs font-bold text-slate-800">Sudah Transfer? Sistem Mengecek Mutasi Otomatis Tiap 15 Detik</h4>
                    <p id="mt-status-msg" class="text-[11px] text-slate-500 mt-0.5">Begitu mutasi bank terdeteksi, halaman ini otomatis mengaktifkan website Anda.</p>
                </div>
                <button type="button" onclick="checkManualOrderStatusNow()" class="px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-bold transition shrink-0">Cek Status Pembayaran</button>
            </div>

            <div class="border-t border-slate-200 pt-3">
                <label class="block text-xs font-bold text-slate-700 mb-1.5">Unggah Foto Struk Transfer (Opsional untuk verifikasi manual lebih cepat):</label>
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="file" id="mt-post-proof-file" accept="image/jpeg,image/png,image/webp" class="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-slate-200 file:text-slate-800 hover:file:bg-slate-300 flex-1">
                    <button type="button" onclick="uploadManualPostCheckoutProof()" id="mt-btn-upload-proof" class="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition shrink-0">Kirim Struk</button>
                </div>
                <p id="mt-proof-feedback" class="text-xs font-semibold mt-1.5 hidden"></p>
            </div>
        </div>
    </div>`;

    const apiBase = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : `${window.location.protocol}//${window.location.hostname}:5000`);
    const targetOrderId = instruction.order_id;
    const accessToken = instruction.order_access_token;

    const updateTimer = () => {
        const el = document.getElementById('mt-countdown');
        if (!el) return;
        const msLeft = Math.max(0, Date.parse(instruction.payment_deadline || '') - Date.now());
        if (Number.isNaN(msLeft) || msLeft <= 0) {
            el.textContent = '00:00:00 (Kedaluwarsa)';
            return;
        }
        const totalSec = Math.floor(msLeft / 1000);
        const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
        const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
        const s = String(totalSec % 60).padStart(2, '0');
        el.textContent = `${h}:${m}:${s}`;
    };
    updateTimer();
    WizardState.manualTimerInterval = setInterval(updateTimer, 1000);

    window.checkManualOrderStatusNow = async function() {
        const msgEl = document.getElementById('mt-status-msg');
        if (!targetOrderId || !accessToken) return;
        try {
            const stRes = await fetch(`${apiBase}/api/orders/${encodeURIComponent(targetOrderId)}/status?token=${encodeURIComponent(accessToken)}`);
            const stData = await stRes.json().catch(() => ({}));
            if (!stRes.ok) return;
            if (stData.is_paid) {
                clearInterval(WizardState.manualPollInterval);
                clearInterval(WizardState.manualTimerInterval);
                renderOrderSuccessScreen(container, targetOrderId, { ...authResult, paymentMethod: 'manual_paid' }, WizardState);
                return;
            }
            if (stData.status === 'payment_expired') {
                clearInterval(WizardState.manualPollInterval);
                if (msgEl) msgEl.textContent = 'Batas waktu transfer telah berakhir. Silakan buat pesanan baru.';
                return;
            }
            if (msgEl) msgEl.textContent = `Status saat ini: ${stData.status === 'payment_review' ? 'Bukti diterima & menunggu verifikasi admin' : 'Menunggu transfer masuk'} (dicek ${new Date().toLocaleTimeString('id-ID')})`;
        } catch (_) {}
    };

    window.uploadManualPostCheckoutProof = async function() {
        const inputEl = document.getElementById('mt-post-proof-file');
        const fbEl = document.getElementById('mt-proof-feedback');
        const btnEl = document.getElementById('mt-btn-upload-proof');
        if (!inputEl || !inputEl.files || !inputEl.files[0]) {
            if (fbEl) { fbEl.textContent = 'Pilih file gambar struk terlebih dahulu (JPG/PNG/WEBP).'; fbEl.className = 'text-xs font-semibold mt-1.5 text-rose-600'; }
            return;
        }
        const file = inputEl.files[0];
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            if (fbEl) { fbEl.textContent = 'Format file harus JPG, PNG, atau WEBP.'; fbEl.className = 'text-xs font-semibold mt-1.5 text-rose-600'; }
            return;
        }
        if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Mengunggah...'; }
        try {
            const fd = new FormData();
            fd.append('file', file);
            const upRes = await fetch(`${apiBase}/api/orders/${encodeURIComponent(targetOrderId)}/proof?token=${encodeURIComponent(accessToken)}`, {
                method: 'POST',
                body: fd
            });
            const upData = await upRes.json().catch(() => ({}));
            if (!upRes.ok) {
                throw new Error(upData.error || 'Gagal mengunggah bukti transfer.');
            }
            if (fbEl) { fbEl.textContent = 'Bukti transfer berhasil diunggah dan diamankan. Admin sedang meninjau.'; fbEl.className = 'text-xs font-semibold mt-1.5 text-emerald-700'; }
            setTimeout(() => {
                clearInterval(WizardState.manualPollInterval);
                clearInterval(WizardState.manualTimerInterval);
                renderOrderSuccessScreen(container, targetOrderId, authResult, WizardState);
            }, 900);
        } catch (err) {
            if (fbEl) { fbEl.textContent = err.message; fbEl.className = 'text-xs font-semibold mt-1.5 text-rose-600'; }
        } finally {
            if (btnEl) { btnEl.disabled = false; btnEl.textContent = 'Kirim Struk'; }
        }
    };

    WizardState.manualPollInterval = setInterval(window.checkManualOrderStatusNow, 15000);
}

window.copyToClipboard = function(id, btn) {
    const input = document.getElementById(id);
    if (input) {
        input.select();
        input.setSelectionRange(0, 99999);
        navigator.clipboard.writeText(input.value).then(() => {
            const originalText = btn.innerText;
            btn.innerText = 'Tersalin!';
            btn.classList.remove('bg-slate-800');
            btn.classList.add('bg-green-600');
            setTimeout(() => {
                btn.innerText = originalText;
                btn.classList.remove('bg-green-600');
                btn.classList.add('bg-slate-800');
            }, 1500);
        });
    }
};

// =========================================================================
// 🚀 DYNAMIC QRIS CONTROLLER & REAL-TIME WEBHOOK / POLLING LISTENER
// =========================================================================

window.switchPaymentMethod = function(method) {
    WizardState.paymentMethod = method;
    if (method === 'qris') {
        if (
            WizardState.consentTerms &&
            WizardState.consentTermsAt &&
            (!WizardState.qrisData || WizardState.qrisData.status === 'none' || WizardState.qrisData.status === 'error')
        ) {
            window.initDynamicQrisCheckout();
        } else {
            renderWizardStep();
        }
    } else {
        if (WizardState.qrisTimerInterval) clearInterval(WizardState.qrisTimerInterval);
        if (WizardState.qrisPollInterval) clearInterval(WizardState.qrisPollInterval);
        renderWizardStep();
    }
};

window.initDynamicQrisCheckout = async function() {
    if (!WizardState.consentPrivacy || !WizardState.consentPrivacyAt || !WizardState.consentTerms || !WizardState.consentTermsAt) {
        renderWizardStep();
        return;
    }

    const name = WizardState.customer.name || document.getElementById('wiz-cust-name')?.value || 'Pelanggan HatiTiga';
    const email = WizardState.customer.email || document.getElementById('wiz-cust-email')?.value || 'customer@hatitiga.com';
    const wa = WizardState.customer.wa || document.getElementById('wiz-cust-wa')?.value || '081200000000';
    const biz = WizardState.customer.businessName || document.getElementById('wiz-cust-biz')?.value || name;

    WizardState.customer.name = name;
    WizardState.customer.email = email;
    WizardState.customer.wa = wa;
    WizardState.customer.businessName = biz;

    if (WizardState.qrisTimerInterval) clearInterval(WizardState.qrisTimerInterval);
    if (WizardState.qrisPollInterval) clearInterval(WizardState.qrisPollInterval);

    WizardState.qrisData = { status: 'loading' };
    renderWizardStep();

    try {
        const baseUrl = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : '') || `${window.location.protocol}//${window.location.hostname}:5000`;
        const payload = {
            domain_name: WizardState.domain.fullDomain,
            owner_email: WizardState.customer.email,
            customer_name: WizardState.customer.name,
            phone: WizardState.customer.wa,
            duration_years: WizardState.durationYears,
            domain_ext: WizardState.domain.ext,
            template_id: WizardState.template?.id || 'agriorganic-landing',
            business_name: WizardState.customer.businessName,
            business_type: WizardState.customer.businessCategory || '',
            address: WizardState.customer.businessAddress || '',
            service_tier: WizardState.serviceTier || 'diy',
            coupon_code: WizardState.appliedCoupon ? WizardState.appliedCoupon.code : null,
            consent_privacy_at: WizardState.consentPrivacyAt,
            consent_terms_at: WizardState.consentTermsAt,
            consent_doc_version: 'v1.0-2026'
        };

        const res = await fetch(`${baseUrl}/api/payment/create-qris`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || `Server HTTP ${res.status}`);
        }

        const data = await res.json();
        
        // Hitung detik tersisa dari expires_at
        let seconds = 900;
        if (data.expires_at) {
            const diff = Math.max(0, Math.floor((new Date(data.expires_at).getTime() - Date.now()) / 1000));
            if (diff > 0) seconds = diff;
        }

        WizardState.qrisData = {
            status: 'active',
            order_id: data.order_id,
            amount: data.amount,
            formatted_amount: data.formatted_amount || `Rp ${Number(data.amount).toLocaleString('id-ID')}`,
            qr_image_url: data.qr_image_url,
            qr_string: data.qr_string,
            expires_at: data.expires_at,
            provider: data.provider,
            is_mock: !!data.is_mock,
            secondsRemaining: seconds
        };

        window.startQrisCountdownTimer();
        window.startQrisStatusPolling(data.order_id);
        renderWizardStep();
    } catch (err) {
        console.error('[DYNAMIC QRIS] Error init:', err);
        WizardState.qrisData = {
            status: 'error',
            error: err.message
        };
        renderWizardStep();
    }
};

window.startQrisCountdownTimer = function() {
    if (WizardState.qrisTimerInterval) clearInterval(WizardState.qrisTimerInterval);

    WizardState.qrisTimerInterval = setInterval(() => {
        if (!WizardState.qrisData || WizardState.qrisData.status !== 'active') {
            clearInterval(WizardState.qrisTimerInterval);
            return;
        }

        WizardState.qrisData.secondsRemaining--;

        const countdownEl = document.getElementById('qris-countdown-text');
        if (countdownEl) {
            const m = Math.floor(WizardState.qrisData.secondsRemaining / 60);
            const s = WizardState.qrisData.secondsRemaining % 60;
            countdownEl.innerText = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        }

        if (WizardState.qrisData.secondsRemaining <= 0) {
            clearInterval(WizardState.qrisTimerInterval);
            clearInterval(WizardState.qrisPollInterval);
            WizardState.qrisData.status = 'expired';
            renderWizardStep();
        }
    }, 1000);
};

window.startQrisStatusPolling = function(orderId) {
    if (WizardState.qrisPollInterval) clearInterval(WizardState.qrisPollInterval);

    // Poll setiap 3 detik
    WizardState.qrisPollInterval = setInterval(async () => {
        if (!WizardState.qrisData || WizardState.qrisData.status !== 'active') {
            clearInterval(WizardState.qrisPollInterval);
            return;
        }

        try {
            const baseUrl = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : '') || `${window.location.protocol}//${window.location.hostname}:5000`;
            const res = await fetch(`${baseUrl}/api/payment/status/${orderId}`);
            if (!res.ok) return;

            const data = await res.json();
            if (data.is_paid) {
                window.handleQrisPaymentSuccess(orderId, data);
            } else if (data.status === 'payment_expired') {
                clearInterval(WizardState.qrisPollInterval);
                clearInterval(WizardState.qrisTimerInterval);
                WizardState.qrisData.status = 'expired';
                renderWizardStep();
            }
        } catch (err) {
            // Lanjutkan polling di interval berikutnya jika ada gangguan koneksi sementara
        }
    }, 3000);
};

window.simulateQrisPayment = async function(orderId) {
    try {
        const baseUrl = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : '') || `${window.location.protocol}//${window.location.hostname}:5000`;
        const res = await fetch(`${baseUrl}/api/payment/simulate-sandbox-pay`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ order_id: orderId })
        });
        const data = await res.json();
        if (data.success) {
            window.handleQrisPaymentSuccess(orderId, { amount: WizardState.qrisData?.amount });
        } else {
            alert('Gagal simulasi bayar: ' + (data.error || 'Terjadi kesalahan'));
        }
    } catch(err) {
        alert('Koneksi simulator gagal: ' + err.message);
    }
};

window.handleQrisPaymentSuccess = async function(orderId, data) {
    // 1. Matikan timer & polling
    if (WizardState.qrisTimerInterval) clearInterval(WizardState.qrisTimerInterval);
    if (WizardState.qrisPollInterval) clearInterval(WizardState.qrisPollInterval);

    // 2. Animasi Transisi Langkah 4 (Terverifikasi) & Langkah 5 (Antrean Provisioning)
    const step4 = document.getElementById('qris-step-4');
    const step5 = document.getElementById('qris-step-5');

    if (step4) {
        step4.classList.remove('opacity-70', 'border-slate-800');
        step4.classList.add('border-emerald-500', 'bg-emerald-950/40', 'opacity-100');
        step4.innerHTML = `
            <div class="flex items-center gap-2.5">
                <div class="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-black shadow-sm">
                    <i class="fa-solid fa-check"></i>
                </div>
                <div>
                    <h4 class="font-bold text-sm text-emerald-400">LANGKAH 4: Pembayaran diverifikasi otomatis!</h4>
                    <p class="text-xs text-slate-300 mt-0.5">Signature key dan nominal Rp ${Number(data.amount || WizardState.qrisData?.amount || 0).toLocaleString('id-ID')} terverifikasi valid.</p>
                </div>
            </div>
        `;
    }

    if (step5) {
        step5.classList.remove('opacity-70', 'border-slate-800');
        step5.classList.add('border-brand-500', 'bg-brand-950/40', 'opacity-100');
        step5.innerHTML = `
            <div class="flex items-center gap-2.5">
                <div class="w-7 h-7 rounded-full bg-brand-500 text-white flex items-center justify-center text-xs font-black shadow-sm animate-spin">
                    <i class="fa-solid fa-circle-notch"></i>
                </div>
                <div>
                    <h4 class="font-bold text-sm text-brand-300">LANGKAH 5: Provisioning website aktif!</h4>
                    <p class="text-xs text-slate-300 mt-0.5">Mendaftarkan domain, menyiapkan sertifikat SSL, dan mengirim tautan aktivasi ke email Anda...</p>
                </div>
            </div>
        `;
    }

    let isNewUser = true;
    if (window.supabaseClient) {
        try {
            const { data: { session } } = await window.supabaseClient.auth.getSession();
            if (session && session.user) {
                isNewUser = false;
            }
        } catch (e) {}
    }

    // 3. Simpan state pesanan lokal
    const now = new Date();
    const result = {
        customerId: 'cust_' + Math.random().toString(36).substr(2, 6),
        portalEmail: WizardState.customer.email,
        portalPassword: isNewUser ? 'Tautan aktivasi dikirim otomatis ke email Anda' : 'Sesi portal Anda aktif',
        isNewUser: isNewUser,
        paymentMethod: 'qris'
    };

    const orderObj = {
        id: orderId,
        customerName: WizardState.customer.name,
        email: WizardState.customer.email,
        whatsapp: WizardState.customer.wa,
        businessName: WizardState.customer.businessName,
        fullDomain: WizardState.domain.fullDomain,
        templateId: WizardState.template?.id || 'agriorganic-landing',
        templateName: WizardState.template?.name || 'Website HatiTiga',
        durationYears: WizardState.durationYears,
        status: 'approved_for_deploy',
        paymentStatus: 'paid',
        paymentMethod: 'qris',
        total: data.amount || WizardState.qrisData?.amount,
        createdAt: now.toISOString(),
        paidAt: now.toISOString(),
        portalEmail: result.portalEmail
    };

    HTWS_Storage.saveOrder(orderObj);
    localStorage.setItem('htws_last_checkout_v1', JSON.stringify({
        orderId: orderId,
        email: orderObj.email,
        customerName: orderObj.customerName,
        domain: orderObj.fullDomain,
        timestamp: now.getTime()
    }));
    try { localStorage.removeItem('htws_checkout_draft_v1'); } catch(e) {}

    // 4. Setelah delay transisi visual 1.5 detik, tampilkan layar sukses penuh
    setTimeout(() => {
        const container = document.getElementById('wizard-steps-container');
        renderOrderSuccessScreen(container, orderId, result, WizardState);
    }, 1500);
};
