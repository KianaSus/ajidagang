// Customer Dashboard Logic

// [SECURITY] Helper untuk mendapatkan access token dari Supabase Auth session
async function getSupabaseAccessToken() {
    try {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (session && session.access_token) return session.access_token;
    } catch (e) {
        console.warn('[Auth] Gagal mendapatkan Supabase session:', e.message);
    }
    return '';
}

let currentProject = null;
let liveData = null;
let currentDraft = null;
let isReadOnly = false;

// UI Initialization
async function initApp() {
    const { data: { session: supaSession }, error: sessError } = await window.supabaseClient.auth.getSession();
    let session = supaSession;
    
    // Jika belum ada sesi Supabase aktif, hanya berikan sesi demo jika berjalan di localhost/dev mode secara eksplisit
    if (!session) {
        const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:';
        const urlParams = new URLSearchParams(window.location.search);

        // [SECURITY GUARD] Mode demo hanya diizinkan di localhost DENGAN parameter ?dev=true eksplisit.
        // Dilarang keras aktif di domain produksi publik untuk mencegah authentication bypass.
        if (isLocalhost && urlParams.get('dev') === 'true') {
            console.log("🛠️ Mode Localhost / Dev: Mengaktifkan sesi demo untuk pengujian UI dashboard & editor.");
            session = {
                user: {
                    id: 'dev-customer-01',
                    email: 'budi.santoso@makmurjaya.com',
                    user_metadata: { full_name: 'Budi Santoso' },
                    app_metadata: { role: 'customer' }
                }
            };
        } else {
            if (!isLocalhost && urlParams.get('dev') === 'true') {
                console.warn("⛔ [SECURITY] Parameter dev=true diabaikan di environment produksi.");
            }
            console.log("🔒 Tidak ada sesi Supabase Auth aktif. Redirect ke halaman utama.");
            window.location.href = 'index.html';
            return;
        }
    }

    const user = session.user;
    // [SECURITY FIX] Admin role hanya dari app_metadata.role (di-set via Supabase Admin API)
    const isAdmin = user && user.app_metadata && user.app_metadata.role === 'admin';
    const role = isAdmin ? 'admin' : ((user.app_metadata && user.app_metadata.role) || 'customer');
    
    // Auth Check
    if (role === 'admin') {
        window.location.href = 'admin_panel.html';
        return;
    }

    if (window.location.protocol === 'file:') {
        alert('PERHATIAN: Anda masih membuka file ini lewat folder (file:///). Fitur Visual Editor tidak akan berfungsi karena diblokir oleh sistem keamanan Google Chrome (CORS).\n\nMohon buka browser dan ketik:\nhttp://localhost:3000');
    }

    const email = user.email;
    const name = user.user_metadata?.full_name || email.split('@')[0];
    const initial = name.charAt(0).toUpperCase();

    const currentUserData = {
        id: user.id,
        username: email,
        name: name,
        displayName: name,
        projects: []
    };

    let userProjects = [];

    // --- SUPABASE MIGRATION ---
    if (window.supabaseClient) {
        try {
            const { data, error } = await window.supabaseClient
                .from('projects')
                .select('*')
                .eq('owner_email', email);
                
            if (!error && data && data.length > 0) {
                userProjects = data.map(p => ({
                    id: p.id,
                    projectId: p.id,
                    templateId: p.template_id,
                    templateFamily: p.template_family,
                    templateName: p.template_id,
                    status: p.status,
                    domain: p.domain_name,
                    fullDomain: p.domain_name,
                    customerName: p.business_name || name,
                    customerUsername: p.owner_email,
                    customHtml: p.custom_html || null,
                    siteOverrides: p.site_overrides || null,
                    templateVersion: p.template_version || 1,
                    isLegacyDetached: p.is_legacy_detached === true,
                    liveContent: p.live_content || {},
                    businessName: p.business_name,
                    businessType: p.business_type,
                    address: p.address,
                    lat: p.lat,
                    lng: p.lng,
                    product: p.product,
                    phone: p.phone,
                    imageUrl: p.image_url,
                    subCategory: p.sub_category,
                    tags: p.tags,
                    payment_external_id: p.payment_external_id || null,
                    payment_invoice_url: p.payment_invoice_url || null,
                    expiresAt: p.expires_at || (p.live_content && p.live_content.serviceExpiresAt) || null,
                    durationYears: Number((p.live_content && p.live_content.durationYears) || 1),
                    total: Number((p.live_content && (p.live_content.amount || p.live_content.verifiedAmount)) || 1450000),
                    createdAt: p.created_at || new Date().toISOString()
                }));
            }
        } catch (e) {
            console.error("Failed to fetch projects from Supabase", e);
        }
    }

    // Fallback ke pesanan checkout lokal di perangkat yang sama jika sinkronisasi cloud belum terlihat
    if (userProjects.length === 0) {
        try {
            const localOrders = JSON.parse(localStorage.getItem('htws_orders_v1') || '[]');
            const matchingOrders = localOrders.filter(o => o.email === email || o.customerId === currentUserData.id);
            if (matchingOrders.length > 0) {
                userProjects = matchingOrders.map(o => ({
                    id: o.supabaseId || o.id,
                    projectId: o.supabaseId || o.id,
                    templateId: o.templateId,
                    templateFamily: o.templateId === 'corptrust-profile' || o.templateId === 'lokal-onlineshop' ? 'company_profile' : 'export_catalog',
                    templateName: o.templateName || o.templateId || 'Template Website',
                    status: o.status || 'payment_review',
                    domain: o.fullDomain || o.domain,
                    fullDomain: o.fullDomain || o.domain,
                    customerName: o.businessName || o.customerName || name,
                    customerUsername: o.email || email,
                    customHtml: null,
                    liveContent: { businessName: o.businessName, email: o.email, whatsapp: o.whatsapp },
                    businessName: o.businessName,
                    businessType: o.businessCategory,
                    address: o.businessAddress,
                    phone: o.whatsapp,
                    total: o.total || 1450000,
                    durationYears: Number(o.durationYears || 1),
                    expiresAt: o.expiresAt || null,
                    createdAt: o.createdAt || new Date().toISOString(),
                    senderBank: o.senderBank,
                    senderName: o.senderName
                }));
            }
        } catch(e) {}
    }

    currentUserData.projects = userProjects;

    // Gabungkan riwayat pesanan dari Cloud (userProjects) dan LocalStorage agar sinkron lintas perangkat
    const localOrdersRaw = JSON.parse(localStorage.getItem('htws_orders_v1') || '[]')
        .filter(o => o.customerId === currentUserData.id || o.email === email);
    const cloudOrdersMapped = userProjects.map(p => ({
        id: p.payment_external_id || p.id,
        projectId: p.id,
        templateId: p.templateId,
        templateName: p.templateName || 'Website Usaha',
        fullDomain: p.fullDomain,
        total: p.total || 1450000,
        status: p.status,
        durationYears: p.durationYears || 1,
        expiresAt: p.expiresAt || null,
        createdAt: p.createdAt || new Date().toISOString()
    }));
    const seenDomains = new Set(cloudOrdersMapped.map(co => co.fullDomain));
    window.allUserOrders = [
        ...cloudOrdersMapped,
        ...localOrdersRaw.filter(lo => !seenDomains.has(lo.fullDomain || lo.domain))
    ];

    let activeProjectId = window.location.hash.replace('#project-', '');
    let activeProjectObj = userProjects.find(p => String(p.id) === String(activeProjectId) || String(p.projectId) === String(activeProjectId));
    if (!activeProjectObj && userProjects.length > 0) {
        activeProjectObj = userProjects[userProjects.length - 1];
    }

    if (!activeProjectObj) {
        const isLocalDemoAllowed = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:') &&
            (new URLSearchParams(window.location.search).get('demo') === '1' || new URLSearchParams(window.location.search).get('dev') === 'true');

        if (isLocalDemoAllowed) {
            activeProjectObj = {
                id: 'proj_demo_makmur',
                projectId: 'proj_demo_makmur',
                customerUsername: email,
                customerName: name,
                templateId: 'corptrust-profile',
                templateFamily: 'company_profile',
                templateName: 'CorpTrust Company Profile (Demo)',
                status: 'live_active',
                liveContent: {},
                pendingUpdate: null,
                updateHistory: [],
                domain: 'demo-lokal.test',
                fullDomain: 'demo-lokal.test'
            };
            currentUserData.projects = [activeProjectObj];
            userProjects = [activeProjectObj];
        } else {
            showEmptyProjectsScreen(email);
            return;
        }
    }

    currentProject = activeProjectObj;

    // Setup Editor Project Selector if > 0 projects
    const selectorContainer = document.getElementById('editor-project-selector-container');
    const selector = document.getElementById('editor-project-selector');
    if (userProjects.length > 0) {
        if (selectorContainer) {
            selectorContainer.classList.remove('hidden');
            selectorContainer.classList.add('flex');
        }
        if (selector) {
            selector.innerHTML = userProjects.map(p => 
                `<option value="${escapeHtml(String(p.id || p.projectId))}" ${p.id === currentProject.id ? 'selected' : ''}>${escapeHtml(p.templateName || p.template || 'Template')} - ${escapeHtml(p.fullDomain || p.domain)}</option>`
            ).join('');
        }
    }

    // --- [REALTIME WEBSOCKET] ---
    if (window.supabaseClient && !window._rtSubscribed) {
        window._rtSubscribed = true;
        window.supabaseClient
            .channel('customer-realtime-channel')
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'projects' }, (payload) => {
                const newData = payload.new;
                if (newData && (newData.owner_email === email || (currentProject && newData.domain_name === currentProject.fullDomain))) {
                    if (newData.status === 'live_active' && currentProject.status !== 'live_active') {
                        const notif = document.createElement('div');
                        notif.className = 'fixed top-6 right-6 bg-gradient-to-r from-emerald-600 to-teal-500 text-white px-6 py-4 rounded-2xl shadow-2xl z-50 flex items-center gap-4 border border-emerald-300 transition-all duration-500';
                        notif.innerHTML = `
                            <div class="w-10 h-10 bg-white text-emerald-600 rounded-full flex items-center justify-center font-black text-xl shadow"><i class="fa-solid fa-check"></i></div>
                            <div>
                                <h4 class="font-extrabold text-base tracking-tight">Website Anda Sudah Live!</h4>
                                <p class="text-xs text-emerald-100">Deployment server selesai. Memperbarui tampilan...</p>
                            </div>
                        `;
                        document.body.appendChild(notif);
                        setTimeout(() => window.location.reload(), 1800);
                    }
                }
            })
            .subscribe();
    }

    // Status Check Routing
    const status = currentProject.status;
    let matchingOrder = window.allUserOrders.find(o => o.projectId === currentProject.id || o.id === currentProject.id) || window.allUserOrders[window.allUserOrders.length - 1];
    if (status === 'payment_rejected' || status === 'cancelled' || status === 'suspended') {
        showSuspendedScreen();
        return;
    } else if (status === 'grace_period') {
        showGracePeriodDashboardReadOnly();
    } else if (status === 'pending_payment' || status === 'payment_review') {
        showPendingPaymentScreen(matchingOrder);
        return;
    }

    liveData = currentProject.liveContent || {};
    currentDraft = currentProject.pendingUpdate ? currentProject.pendingUpdate.content : JSON.parse(JSON.stringify(liveData));

    // Update UI elements based on new HTML structure
    document.getElementById('user-company').innerText = currentProject.customerName || currentUserData.name || 'Perusahaan';
    document.getElementById('user-initial').innerText = (currentProject.customerName || currentUserData.name || 'U').charAt(0).toUpperCase();
    
    const welcomeTitles = document.querySelectorAll('h2.text-2xl, h2.text-3xl');
    if(welcomeTitles.length > 0) welcomeTitles[0].innerHTML = `Halo, ${currentUserData.name || currentUserData.displayName || currentProject.customerName}! 👋`;

    const domainStr = currentProject.fullDomain || currentProject.domain || ((currentProject.customerUsername || 'user').toLowerCase().replace(/\s+/g, '') + '.hatitiga.site');
    const domainEl = document.getElementById('info-domain');
    if(domainEl) domainEl.innerText = domainStr;
    
    const previewUrlEl = document.getElementById('preview-url');
    if(previewUrlEl) previewUrlEl.innerText = `https://${domainStr}`;
    
    const infoTemplateEl = document.getElementById('info-template-name');
    if(infoTemplateEl) infoTemplateEl.innerText = currentProject.templateName || currentProject.template || 'Template Website';

    // Render list of projects & credentials on tab-overview
    renderProjectsList(userProjects);

    // Handle Setup User C View
    if (currentProject.status === 'setup' || !currentProject.templateId) {
        document.getElementById('menu-status').style.display = 'none';
        document.getElementById('menu-editor').style.display = 'none';
        document.getElementById('menu-updates').style.display = 'none';
        document.getElementById('menu-assets').style.display = 'none';
    }

    // Check if there is a pending review
    if (currentProject.pendingUpdate && currentProject.pendingUpdate.status === 'pending_review') {
        isReadOnly = true;
        document.getElementById('editor-waiting-review-banner').classList.remove('hidden');
        document.getElementById('btn-submit-approval').disabled = true;
        document.getElementById('btn-submit-approval').classList.add('opacity-50', 'cursor-not-allowed');
    }

    if (currentProject.pendingUpdate && currentProject.pendingUpdate.status === 'rejected') {
        document.getElementById('editor-rejected-banner').classList.remove('hidden');
        document.getElementById('rejection-reason-text').innerText = currentProject.pendingUpdate.rejectionReason || 'Ditolak oleh admin.';
    }

    // Inject URL and Package if Status Web card exists
    const urlDisplay = document.getElementById('web-url-display');
    if (urlDisplay && currentProject.fullDomain) {
        urlDisplay.innerText = 'https://' + currentProject.fullDomain;
        urlDisplay.href = 'https://' + currentProject.fullDomain;
    }
    const pkgDisplay = document.getElementById('web-pkg-display');
    if (pkgDisplay) {
        pkgDisplay.innerText = currentProject.templateName;
    }

    renderStatusHistory();

    const iframe = document.getElementById('live-editor-iframe');
    if (iframe) {
        // Master Versioned Template Mapping
        const templateMap = {
            'corptrust-profile': 'templates/corptrust/v1.html',
            'export-global-trade': 'templates/globaltrade/v1.html',
            'agri-organic-supply': 'templates/agriorganic/v1.html',
            'lokal-onlineshop': 'templates/lokalonlineshop/v1.html',
            'brew-haven-coffee': 'templates/brewhaven/v1.html',
            'tpl_corptrust': 'templates/corptrust/v1.html',
            'tpl_globaltrade': 'templates/globaltrade/v1.html',
            'tpl_agriorganic': 'templates/agriorganic/v1.html',
            'tpl_lokalshop': 'templates/lokalonlineshop/v1.html',
            'tpl_brewhaven': 'templates/brewhaven/v1.html'
        };
        
        const projectId = (currentProject && (currentProject.id || currentProject.projectId)) || 'default';
        const localOverridesKey = 'htws_local_overrides_' + projectId;
        const localDraftKey = 'htws_local_draft_' + projectId;

        // Inisialisasi currentSiteOverrides dari DB atau local draft
        if (currentProject.siteOverrides) {
            currentSiteOverrides = JSON.parse(JSON.stringify(currentProject.siteOverrides));
        } else {
            currentSiteOverrides = { theme: {}, overrides: {}, hidden_sections: [] };
        }

        const cachedOverrides = localStorage.getItem(localOverridesKey);
        if (cachedOverrides) {
            try {
                currentSiteOverrides = JSON.parse(cachedOverrides);
                console.log("📦 Draf lokal delta overrides dipulihkan:", currentSiteOverrides);
            } catch(e) {}
        }

        let savedHtmlToLoad = null;
        if (currentProject.isLegacyDetached) {
            const localDraftHtml = localStorage.getItem(localDraftKey);
            if (localDraftHtml && localDraftHtml.trim()) {
                savedHtmlToLoad = localDraftHtml;
                console.log("📦 Memulihkan draf lokal legacy (localStorage):", localDraftKey);
            } else if (currentProject.pendingUpdate && currentProject.pendingUpdate.rawExportedHtml) {
                savedHtmlToLoad = currentProject.pendingUpdate.rawExportedHtml;
            } else if (currentProject.customHtml) {
                savedHtmlToLoad = currentProject.customHtml;
            }
        }

        // [SECURITY] Selalu muat master template lokal yang bersih ke dalam iframe (cegah eksekusi raw custom_html/XSS)
        if (currentProject.isLegacyDetached) {
            iframe.setAttribute('sandbox', 'allow-same-origin');
        } else {
            iframe.setAttribute('sandbox', 'allow-same-origin allow-scripts');
        }
        if (false && savedHtmlToLoad) {
            iframe.removeAttribute('src');
            iframe.srcdoc = savedHtmlToLoad;
        } else {
            iframe.src = templateMap[currentProject.templateId] || 'templates/lokalonlineshop/v1.html';
        }
        
        iframe.onload = () => {
            if (!currentProject.isLegacyDetached && currentSiteOverrides && typeof applyOverridesToIframeDom === 'function') {
                applyOverridesToIframeDom(iframe, currentSiteOverrides);
            }
            injectUniversalEditor(iframe);
            if (typeof parseIframeToSchema === 'function') {
                parseIframeToSchema(iframe);
            }
            if (typeof currentViewMode !== 'undefined' && currentViewMode === 'code') {
                refreshCodeFromIframe();
            }
            // Check draft sync status
            const isSynced = (localStorage.getItem(localOverridesKey + '_synced') === 'true') ||
                             (localStorage.getItem(localDraftKey + '_synced') === 'true');
            updateDraftSyncStatusBadge(isSynced);
        };
    }

    // Set up message listener for Activity Log and Export
    window.addEventListener('message', handleIframeMessage);

    window.exportSiteHtmlDownload = function() {
        const iframeEl = document.getElementById('live-editor-iframe');
        if (!iframeEl || !iframeEl.contentDocument) {
            alert('Pratinjau situs belum siap untuk diunduh.');
            return;
        }
        const cleanHtml = typeof getCleanHtmlFromIframe === 'function'
            ? getCleanHtmlFromIframe(iframeEl)
            : '<!DOCTYPE html>\n' + iframeEl.contentDocument.documentElement.outerHTML;
        const blob = new Blob([cleanHtml], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const domainSlug = (currentProject && currentProject.domain ? currentProject.domain : 'website-umkm').replace(/[^a-z0-9.-]/gi, '_');
        a.href = url;
        a.download = `${domainSlug}-index.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };
    
    // Render new tabs
    renderProfileTab(currentUserData, matchingOrder);
    renderOrdersTab(window.allUserOrders);
    renderBillingTab(userProjects);
}

// Global function to switch projects
window.switchProject = function(orderId) {
    window.location.hash = '#project-' + orderId;
    window.location.reload();
}

// Helper to clean query strings for better geocoding accuracy (remove specific local Indonesian tokens like house numbers, RT/RW, blocks)
function cleanQueryForGeocoding(query) {
    if (!query) return '';
    return query
        .replace(/no\s*\.?\s*\d+/gi, '')     // Hapus No. 12 atau No.06
        .replace(/rt\s*\.?\s*\d+/gi, '')     // Hapus RT.01 atau RT 02
        .replace(/rw\s*\.?\s*\d+/gi, '')     // Hapus RW.02 atau RW 03
        .replace(/blok\s*[a-z0-9\-]+/gi, '')  // Hapus Blok A-1
        .replace(/,\s*,/g, ',')              // Hapus koma ganda
        .replace(/\s+/g, ' ')                // Hapus spasi ganda
        .trim();
}

async function geocodeAddressClientSide(address) {
    if (!address) return null;
    
    const cleanedAddress = cleanQueryForGeocoding(address);
    if (!cleanedAddress) return null;
    
    // 1. Coba menggunakan Mapbox Geocoding jika token dikonfigurasi di CONFIG atau localStorage
    const mapboxToken = localStorage.getItem('mapbox_access_token') || (typeof CONFIG !== 'undefined' ? CONFIG.mapboxToken : null);
    if (mapboxToken) {
        try {
            console.log(`Client Geocoding - Menggunakan Mapbox untuk: "${cleanedAddress}" (asli: "${address}")`);
            const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(cleanedAddress)}.json?access_token=${mapboxToken}&limit=1&country=id`;
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                if (data && data.features && data.features.length > 0) {
                    const center = data.features[0].center; // Mapbox: [longitude, latitude]
                    console.log(`Client Geocoding - Mapbox SUKSES -> lat: ${center[1]}, lng: ${center[0]}`);
                    return {
                        lat: center[1],
                        lng: center[0]
                    };
                }
            }
        } catch (e) {
            console.error("Client Geocoding - Mapbox gagal, menggunakan fallback Nominatim:", e);
        }
    }
    
    // 2. Fallback: Menggunakan OpenStreetMap Nominatim dengan Penyisiran Progresif
    let parts = cleanedAddress.split(',').map(p => p.trim()).filter(p => p.length > 0);
    
    for (let i = 0; i < Math.min(parts.length, 4); i++) {
        const query = parts.slice(i).join(', ');
        if (!query) continue;
        
        try {
            console.log(`Client Geocoding Fallback - Percobaan ${i + 1}: "${query}"`);
            const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&countrycodes=id`);
            if (res.ok) {
                const data = await res.json();
                if (data && data.length > 0) {
                    console.log(`Client Geocoding SUKSES untuk query: "${query}" -> lat: ${data[0].lat}, lng: ${data[0].lon}`);
                    return {
                        lat: parseFloat(data[0].lat),
                        lng: parseFloat(data[0].lon)
                    };
                }
            }
        } catch (e) {
            console.error(`Client Geocoding Error pada percobaan ${i + 1} ("${query}"):`, e);
        }
        
        await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    // Percobaan cadangan sederhana
    let hasStreet = parts.find(p => p.toLowerCase().startsWith('jl') || p.toLowerCase().startsWith('jalan'));
    let hasCity = parts.find(p => p.toLowerCase().includes('kota') || p.toLowerCase().includes('kabupaten') || p.toLowerCase().includes('balikpapan') || p.toLowerCase().includes('jakarta') || p.toLowerCase().includes('surabaya'));
    
    if (hasStreet && hasCity) {
        const simpleQuery = `${hasStreet}, ${hasCity}, Indonesia`;
        try {
            console.log(`Client Geocoding Fallback - Percobaan Cadangan Sederhana: "${simpleQuery}"`);
            const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(simpleQuery)}&format=json&limit=1&countrycodes=id`);
            if (res.ok) {
                const data = await res.json();
                if (data && data.length > 0) {
                    return {
                        lat: parseFloat(data[0].lat),
                        lng: parseFloat(data[0].lon)
                    };
                }
            }
        } catch (e) {
            console.error("Client Geocoding Error pada query cadangan:", e);
        }
    }
    return null;
}

// --- PROFILE LOGIC ---
window.profileMap = null;
window.profileMarker = null;

window.initProfileMap = function() {
    const latInput = document.getElementById('f-profile-lat');
    const lngInput = document.getElementById('f-profile-lng');
    if (!latInput || !lngInput) return;

    let lat = parseFloat(latInput.value) || -2.5489;
    let lng = parseFloat(lngInput.value) || 118.0149;
    let zoom = (latInput.value && latInput.value !== 'Mencari...') ? 14 : 4;

    const mapContainer = document.getElementById('mini-map-picker');
    if (!mapContainer) return;

    // Timeout kecil agar render kontainer Leaflet sempurna (mencegah tiles abu-abu)
    setTimeout(() => {
        if (!window.profileMap) {
            // Inisialisasi Map
            window.profileMap = L.map('mini-map-picker').setView([lat, lng], zoom);
            L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
                maxZoom: 19
            }).addTo(window.profileMap);

            window.profileMarker = L.marker([lat, lng], { draggable: true }).addTo(window.profileMap);

            // Update Lat/Lng ketika pin diseret
            window.profileMarker.on('dragend', function(e) {
                const pos = e.target.getLatLng();
                latInput.value = pos.lat.toFixed(6);
                lngInput.value = pos.lng.toFixed(6);
            });

            // Klik peta untuk memindahkan pin marker secara manual
            window.profileMap.on('click', function(e) {
                window.profileMarker.setLatLng(e.latlng);
                latInput.value = e.latlng.lat.toFixed(6);
                lngInput.value = e.latlng.lng.toFixed(6);
            });
        } else {
            window.profileMap.invalidateSize();
            window.profileMap.setView([lat, lng]);
            window.profileMarker.setLatLng([lat, lng]);
        }
    }, 150);
};

function renderProfileTab(session, latestOrder) {
    const profiles = JSON.parse(localStorage.getItem('htws_customer_profiles_v1') || '{}');
    let profile = profiles[session.id];
    
    const projName = currentProject?.businessName || currentProject?.customerName || latestOrder?.businessName || profile?.businessName || '';
    const projType = currentProject?.businessType || profile?.businessType || 'umkm';
    const projAddress = currentProject?.address || profile?.address || '';
    const projProduct = currentProject?.product || profile?.product || '';
    const projImage = currentProject?.imageUrl || profile?.imageUrl || '';
    const projPhone = currentProject?.phone || profile?.whatsapp || latestOrder?.whatsapp || '';
    const projSubCat = currentProject?.subCategory || profile?.subCategory || 'Kuliner';
    const projTags = currentProject?.tags || profile?.tags || '';
    const projLat = currentProject?.lat || profile?.lat || '';
    const projLng = currentProject?.lng || profile?.lng || '';

    if (!profile) {
        profile = {
            fullName: session.displayName || latestOrder?.customerName || session.username,
            businessName: projName,
            whatsapp: projPhone,
            email: session.username,
            businessType: projType,
            address: projAddress,
            product: projProduct,
            imageUrl: projImage,
            subCategory: projSubCat,
            tags: projTags,
            lat: projLat,
            lng: projLng
        };
        profiles[session.id] = profile;
        localStorage.setItem('htws_customer_profiles_v1', JSON.stringify(profiles));
    } else {
        if (!profile.businessName) profile.businessName = projName;
        if (!profile.businessType) profile.businessType = projType;
        if (!profile.address) profile.address = projAddress;
        if (!profile.product) profile.product = projProduct;
        if (!profile.imageUrl) profile.imageUrl = projImage;
        if (!profile.whatsapp) profile.whatsapp = projPhone;
        if (!profile.subCategory) profile.subCategory = projSubCat;
        if (!profile.tags) profile.tags = projTags;
        if (!profile.lat) profile.lat = projLat;
        if (!profile.lng) profile.lng = projLng;
    }

    document.getElementById('profile-avatar').innerText = (profile.fullName || 'U').charAt(0).toUpperCase();
    document.getElementById('profile-display-name').innerText = profile.fullName;
    document.getElementById('profile-display-email').innerText = profile.email;

    document.getElementById('f-profile-name').value = profile.fullName;
    document.getElementById('f-profile-email').value = profile.email;
    document.getElementById('f-profile-business').value = profile.businessName;
    document.getElementById('f-profile-wa').value = profile.whatsapp;
    document.getElementById('f-profile-type').value = profile.businessType;
    document.getElementById('f-profile-subcategory').value = profile.subCategory;
    document.getElementById('f-profile-product').value = profile.product;
    document.getElementById('f-profile-tags').value = profile.tags;
    document.getElementById('f-profile-image').value = profile.imageUrl;
    document.getElementById('f-profile-address').value = profile.address;
    document.getElementById('f-profile-lat').value = profile.lat;
    document.getElementById('f-profile-lng').value = profile.lng;

    // Tambahkan sinkronisasi otomatis geocoding teks alamat ke mini-map picker saat blur
    document.getElementById('f-profile-address').addEventListener('blur', async function() {
        const addr = this.value;
        const warningEl = document.getElementById('f-profile-map-warning');
        if (warningEl) warningEl.classList.add('hidden'); // Reset warning
        
        if (addr) {
            const coords = await geocodeAddressClientSide(addr);
            if (coords) {
                document.getElementById('f-profile-lat').value = coords.lat.toFixed(6);
                document.getElementById('f-profile-lng').value = coords.lng.toFixed(6);
                if (window.profileMap) {
                    window.profileMap.setView([coords.lat, coords.lng], 14);
                    window.profileMarker.setLatLng([coords.lat, coords.lng]);
                }
            } else {
                // Hapus koordinat lama agar tidak salah kaprah, dan tampilkan warning
                document.getElementById('f-profile-lat').value = '';
                document.getElementById('f-profile-lng').value = '';
                if (warningEl) warningEl.classList.remove('hidden');
            }
        }
    });

    document.getElementById('form-profile').addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const fullName = document.getElementById('f-profile-name').value;
        const businessName = document.getElementById('f-profile-business').value;
        const whatsapp = document.getElementById('f-profile-wa').value;
        const businessType = document.getElementById('f-profile-type').value;
        const subCategory = document.getElementById('f-profile-subcategory').value;
        const product = document.getElementById('f-profile-product').value;
        const tags = document.getElementById('f-profile-tags').value;
        const imageUrl = document.getElementById('f-profile-image').value;
        const address = document.getElementById('f-profile-address').value;
        const latVal = document.getElementById('f-profile-lat').value;
        const lngVal = document.getElementById('f-profile-lng').value;
        const warningEl = document.getElementById('f-profile-map-warning');

        // 1. Update session profile object
        profile.fullName = fullName;
        profile.businessName = businessName;
        profile.whatsapp = whatsapp;
        profile.businessType = businessType;
        profile.subCategory = subCategory;
        profile.product = product;
        profile.tags = tags;
        profile.imageUrl = imageUrl;
        profile.address = address;
        
        if (latVal && lngVal && latVal !== 'Mencari...' && lngVal !== 'Mencari...') {
            profile.lat = parseFloat(latVal);
            profile.lng = parseFloat(lngVal);
            if (warningEl) warningEl.classList.add('hidden');
        } else {
            let coords = await geocodeAddressClientSide(address);
            if (coords) {
                profile.lat = coords.lat;
                profile.lng = coords.lng;
                document.getElementById('f-profile-lat').value = coords.lat.toFixed(6);
                document.getElementById('f-profile-lng').value = coords.lng.toFixed(6);
                if (warningEl) warningEl.classList.add('hidden');
            } else {
                if (warningEl) warningEl.classList.remove('hidden');
                alert("Alamat usaha Anda tidak dapat ditemukan secara otomatis di peta. Silakan geser PIN MERAH di peta secara manual untuk menandai lokasi usaha Anda terlebih dahulu sebelum menyimpan.");
                return; // Batalkan penyimpanan jika koordinat tidak valid
            }
        }

        profiles[session.id] = profile;
        localStorage.setItem('htws_customer_profiles_v1', JSON.stringify(profiles));
        
        // 2. Update currentProject in local storage
        if (currentProject) {
            currentProject.businessName = businessName;
            currentProject.businessType = businessType;
            currentProject.subCategory = subCategory;
            currentProject.address = address;
            currentProject.product = product;
            currentProject.tags = tags;
            currentProject.imageUrl = imageUrl;
            currentProject.phone = whatsapp;
            currentProject.status = 'live_active'; // Set status live so it maps
            if (profile.lat && profile.lng) {
                currentProject.lat = profile.lat;
                currentProject.lng = profile.lng;
            }
            
            const projects = window.loadCustomerProjects();
            const idx = projects.findIndex(p => p.id === currentProject.id);
            if (idx > -1) {
                projects[idx] = currentProject;
                window.saveCustomerProjects(projects);
            } else {
                projects.push(currentProject);
                window.saveCustomerProjects(projects);
            }
        }
        
        // 3. Try updating Backend API if running
        let apiSuccess = false;
        try {
            const baseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
            const apiRes = await fetch(`${baseUrl}/api/projects/${currentProject.id}/profile`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + await getSupabaseAccessToken()
                },
                body: JSON.stringify({
                    businessName,
                    businessType,
                    address,
                    product,
                    phone: whatsapp,
                    imageUrl,
                    subCategory,
                    tags,
                    lat: profile.lat,
                    lng: profile.lng,
                    ownerId: session.id
                })
            });
            if (apiRes.ok) {
                apiSuccess = true;
                const resData = await apiRes.json();
                console.log("Backend profile sync success:", resData);
            }
        } catch (err) {
            console.warn("Backend API sync failed, using localStorage fallback:", err);
        }

        alert(apiSuccess 
            ? "Profil berhasil diperbarui dan disinkronkan ke server cloud!" 
            : "Profil berhasil diperbarui secara lokal (Offline Mode)!");
            
        document.getElementById('profile-avatar').innerText = (profile.fullName || 'U').charAt(0).toUpperCase();
        document.getElementById('profile-display-name').innerText = profile.fullName;
        
        // Update top right header
        document.getElementById('user-company').innerText = profile.businessName || profile.fullName;
        document.getElementById('user-initial').innerText = (profile.businessName || profile.fullName || 'U').charAt(0).toUpperCase();
    });
}

// --- ORDERS LOGIC ---
function renderOrdersTab(userOrders) {
    const container = document.getElementById('orders-container');
    if (!userOrders || userOrders.length === 0) {
        container.innerHTML = `<div class="p-8 text-center text-slate-500">Belum ada pesanan.</div>`;
        return;
    }

    const tableHeader = `
        <div class="overflow-x-auto hidden md:block">
            <table class="w-full text-left border-collapse">
                <thead>
                    <tr class="border-b border-slate-200 bg-slate-50">
                        <th class="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">ID Order</th>
                        <th class="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Layanan</th>
                        <th class="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Total</th>
                        <th class="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                        <th class="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Aksi</th>
                    </tr>
                </thead>
                <tbody class="text-sm">
    `;
    
    let tableRows = '';
    let mobileCards = '<div class="md:hidden divide-y divide-slate-100">';

    [...userOrders].reverse().forEach(o => {
        let statusBadge = '';
        let actions = '';
        const targetProjectId = escapeHtml(String(o.projectId || o.id));
        const safeDomain = escapeHtml(o.fullDomain || '');

        if (o.status === 'pending_payment') {
            statusBadge = `<span class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-200 text-slate-700">Menunggu Pembayaran</span>`;
            actions = `<button onclick="handlePayNow('${escapeHtml(String(o.id))}')" class="px-3 py-1.5 bg-brand-600 text-white rounded text-xs font-bold hover:bg-brand-700 transition shadow-sm mb-1 w-full md:w-auto">Bayar Sekarang</button>`;
        } else if (o.status === 'payment_review') {
            statusBadge = `<span class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-700">Menunggu Verifikasi</span>`;
            actions = `<button onclick="switchTab('status', document.getElementById('menu-status'))" class="px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-700 hover:bg-slate-100 transition shadow-sm w-full md:w-auto">Detail</button>`;
        } else if (o.status === 'paid') {
            statusBadge = `<span class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-green-100 text-green-700">Pembayaran Diterima</span>`;
            actions = `<button onclick="switchTab('status', document.getElementById('menu-status'))" class="px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-700 hover:bg-slate-100 transition shadow-sm w-full md:w-auto">Detail</button>`;
        } else if (o.status === 'in_progress' || o.status === 'approved_for_deploy') {
            statusBadge = `<span class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700">Antrean Deploy Otomatis</span>`;
            actions = `<button onclick="switchTab('editor', document.getElementById('menu-editor'))" class="px-3 py-1.5 bg-brand-50 border border-brand-200 text-brand-700 rounded text-xs font-bold hover:bg-brand-100 transition shadow-sm w-full md:w-auto">Buka Editor</button>`;
        } else if (o.status === 'live_active') {
            statusBadge = `<span class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-700">Website Aktif</span>`;
            actions = `<button onclick="window.open('https://${safeDomain}', '_blank')" class="px-3 py-1.5 bg-purple-600 text-white rounded text-xs font-bold hover:bg-purple-700 transition shadow-sm mb-1 w-full md:w-auto">Lihat Website</button>
                       <button onclick="openRenewalQrisModal('${targetProjectId}', 1)" class="px-3 py-1.5 bg-emerald-600 text-white rounded text-xs font-bold hover:bg-emerald-700 transition shadow-sm w-full md:w-auto">Perpanjang QRIS</button>`;
        } else if (o.status === 'grace_period') {
            statusBadge = `<span class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800">Masa Tenggang</span>`;
            actions = `<button onclick="openRenewalQrisModal('${targetProjectId}', 1)" class="px-3 py-1.5 bg-amber-600 text-white rounded text-xs font-bold hover:bg-amber-700 transition shadow-sm w-full md:w-auto">Perpanjang Sekarang</button>`;
        } else {
            statusBadge = `<span class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-red-100 text-red-700">${escapeHtml(String(o.status || '-'))}</span>`;
            actions = `<button onclick="openRenewalQrisModal('${targetProjectId}', 1)" class="px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-700 hover:bg-slate-100 transition shadow-sm w-full md:w-auto">Perpanjang</button>`;
        }

        const dateStr = new Date(o.createdAt).toLocaleDateString('id-ID');
        const priceStr = new Intl.NumberFormat('id-ID', {style:'currency',currency:'IDR',minimumFractionDigits:0}).format(o.total);

        // Table Row (Desktop)
        tableRows += `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
                <td class="p-4 font-bold text-slate-700">
                    ${o.id}<br><span class="text-[10px] font-normal text-slate-400">${dateStr}</span>
                </td>
                <td class="p-4 text-slate-600">
                    <span class="font-bold">${o.templateName || 'Template'}</span><br>
                    <span class="text-[10px]">${o.fullDomain}</span>
                </td>
                <td class="p-4 font-bold text-brand-600">${priceStr}</td>
                <td class="p-4">${statusBadge}</td>
                <td class="p-4 flex flex-col items-start gap-1">${actions}</td>
            </tr>
        `;

        // Card (Mobile)
        mobileCards += `
            <div class="p-4 space-y-3">
                <div class="flex justify-between items-start">
                    <div>
                        <p class="text-xs font-bold text-slate-400 mb-1">${o.id} &bull; ${dateStr}</p>
                        <p class="font-bold text-slate-900">${o.templateName || 'Template'}</p>
                        <p class="text-xs text-brand-600">${o.fullDomain}</p>
                    </div>
                    ${statusBadge}
                </div>
                <div class="flex justify-between items-center pt-2">
                    <p class="font-black text-slate-800">${priceStr}</p>
                </div>
                <div class="pt-2 flex flex-col gap-2">
                    ${actions}
                </div>
            </div>
        `;
    });

    const tableFooter = `</tbody></table></div>`;
    mobileCards += `</div>`;

    container.innerHTML = tableHeader + tableRows + tableFooter + mobileCards;
}

window.handlePayNow = function(orderId) {
    const orders = JSON.parse(localStorage.getItem('htws_orders_v1') || '[]');
    const order = orders.find(o => o.id === orderId);
    if(order) {
        showPendingPaymentScreen(order);
    }
}

// Activity Log State
let activityLog = ['Menunggu aktivitas edit dari Anda...'];

function renderActivityLog() {
    const container = document.getElementById('activity-log-container');
    if(!container) return;
    
    container.innerHTML = activityLog.map((log, idx) => `
        <div class="flex items-start gap-3 text-sm text-slate-600 bg-white p-3 rounded-lg border border-slate-100 shadow-sm fade-in">
            <div class="w-2 h-2 mt-1.5 rounded-full bg-blue-400 shrink-0"></div>
            <span>${log}</span>
        </div>
    `).join('');
}

function setDeviceMode(mode) {
    const wrapper = document.getElementById('iframe-wrapper');
    const btnDesktop = document.getElementById('btn-desktop');
    const btnTablet = document.getElementById('btn-tablet');
    const btnMobile = document.getElementById('btn-mobile');
    
    if (!wrapper) return;
    
    const activeClass = "px-2.5 py-1 rounded-md bg-white text-brand-700 font-bold shadow-sm transition text-xs flex items-center gap-1";
    const inactiveClass = "px-2.5 py-1 rounded-md text-slate-500 hover:text-slate-800 transition text-xs flex items-center gap-1";

    if (btnDesktop) btnDesktop.className = inactiveClass;
    if (btnTablet) btnTablet.className = inactiveClass;
    if (btnMobile) btnMobile.className = inactiveClass;
    
    const isMobileViewport = window.innerWidth <= 768;

    if (mode === 'desktop') {
        wrapper.className = "w-full h-full bg-white shadow-2xl overflow-hidden transition-all duration-300 ease-in-out border border-slate-200 rounded-xl relative";
        if (btnDesktop) btnDesktop.className = activeClass;
    } else if (mode === 'tablet') {
        const tabletWidth = isMobileViewport ? 'w-full max-w-[95%]' : 'w-[768px]';
        wrapper.className = `${tabletWidth} h-[1024px] max-h-full bg-white shadow-2xl overflow-hidden transition-all duration-300 ease-in-out rounded-[2rem] ring-4 ring-slate-800 relative my-auto`;
        if (btnTablet) btnTablet.className = activeClass;
    } else if (mode === 'mobile') {
        const mobileWidth = isMobileViewport ? 'w-full max-w-[340px]' : 'w-[375px]';
        wrapper.className = `${mobileWidth} h-[812px] max-h-full bg-white shadow-2xl overflow-hidden transition-all duration-300 ease-in-out rounded-[2.5rem] ring-4 ring-slate-800 relative my-auto`;
        if (btnMobile) btnMobile.className = activeClass;
    }
}

// ==========================================
// KODE / PRATINJAU (VIEW MODE) CONTROLLER
// ==========================================
let currentViewMode = 'preview'; // 'preview' | 'code'
let isCodeEditMode = false;

window.setViewMode = function(mode) {
    const iframeWrapper = document.getElementById('iframe-wrapper');
    const codeWrapper = document.getElementById('code-wrapper');
    const btnCode = document.getElementById('btn-view-code');
    const btnPreview = document.getElementById('btn-view-preview');
    const deviceToggles = document.getElementById('device-toggles-container');

    if (!iframeWrapper || !codeWrapper) return;

    const activePillClass = "px-3.5 sm:px-4 py-1 rounded-full text-xs sm:text-sm font-medium bg-[#121316] text-white shadow-sm transition-all duration-200 cursor-pointer focus:outline-none";
    const inactivePillClass = "px-3.5 sm:px-4 py-1 rounded-full text-xs sm:text-sm font-medium text-slate-300 hover:text-white bg-transparent transition-all duration-200 cursor-pointer focus:outline-none";

    if (mode === 'code') {
        currentViewMode = 'code';
        if (btnCode) btnCode.className = activePillClass;
        if (btnPreview) btnPreview.className = inactivePillClass;

        iframeWrapper.classList.add('hidden');
        codeWrapper.classList.remove('hidden');

        if (deviceToggles) {
            deviceToggles.classList.add('opacity-40', 'pointer-events-none');
        }

        refreshCodeFromIframe();
    } else {
        // Mode 'preview'
        // If code in textarea was edited in edit mode, apply to iframe
        if (isCodeEditMode) {
            applyCodeToPreview(false);
        }

        currentViewMode = 'preview';
        if (btnPreview) btnPreview.className = activePillClass;
        if (btnCode) btnCode.className = inactivePillClass;

        iframeWrapper.classList.remove('hidden');
        codeWrapper.classList.add('hidden');

        if (deviceToggles) {
            deviceToggles.classList.remove('opacity-40', 'pointer-events-none');
        }
    }
};

window.getCleanHtmlFromIframe = function() {
    const iframe = document.getElementById('live-editor-iframe');
    if (!iframe) return '';
    try {
        const doc = iframe.contentDocument || iframe.contentWindow.document;
        if (!doc || !doc.documentElement) return '';

        const clonedDoc = doc.documentElement.cloneNode(true);
        clonedDoc.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
        clonedDoc.querySelectorAll('.gemini-img-editable').forEach(img => {
            img.classList.remove('gemini-img-editable');
            if (img.getAttribute('class') === '') img.removeAttribute('class');
            if (img.title === 'Klik untuk mengganti foto ini') img.removeAttribute('title');
        });
        const styleEl = clonedDoc.querySelector('#gemini-builder-style');
        if (styleEl) styleEl.remove();

        return "<!DOCTYPE html>\n" + clonedDoc.outerHTML;
    } catch (e) {
        console.warn("getCleanHtmlFromIframe error:", e);
        return '';
    }
};

window.formatHtml = function(html) {
    if (!html) return '';
    let formatted = '';
    const reg = /(>)(<)(\/*)/g;
    let clean = html.replace(/\r\n/g, '\n').replace(reg, '$1\n$2$3');
    let pad = 0;
    const lines = clean.split('\n');

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();
        if (!line) continue;

        let indent = 0;
        if (line.match(/^<\/\w/)) {
            if (pad > 0) pad -= 1;
        } else if (line.match(/^<\w[^>]*[^\/]>.*$/)) {
            const hasCloseOnSameLine = line.match(/.+<\/\w[^>]*>$/);
            const isVoid = /^<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr|!DOCTYPE)/i.test(line);
            if (!hasCloseOnSameLine && !isVoid && !line.endsWith('/>')) {
                indent = 1;
            }
        }

        formatted += '  '.repeat(pad) + line + '\n';
        pad += indent;
        if (pad < 0) pad = 0;
    }
    return formatted.trim();
};

function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

window.highlightHtmlSyntax = function(rawLine) {
    if (!rawLine || !rawLine.trim()) return '&nbsp;';

    // 1. Comments line
    if (/^\s*<!--.*-->\s*$/.test(rawLine)) {
        return `<span style="color: #64748b; font-style: italic;">${escapeHtml(rawLine)}</span>`;
    }

    // 2. DOCTYPE
    if (/<!DOCTYPE/i.test(rawLine)) {
        return `<span style="color: #38bdf8; font-weight: 600;">${escapeHtml(rawLine)}</span>`;
    }

    let escaped = escapeHtml(rawLine);

    // Comments inside line
    escaped = escaped.replace(/(&lt;!--.*?--&gt;)/g, '<span style="color: #64748b; font-style: italic;">$1</span>');

    // Tags &lt;tag or &lt;/tag
    escaped = escaped.replace(/(&lt;\/?)([a-zA-Z0-9:-]+)/g, function(_, p1, p2) {
        return `<span style="color: #94a3b8;">${p1}</span><span style="color: #f43f5e; font-weight: 600;">${p2}</span>`;
    });

    // Tag end /&gt; or &gt;
    escaped = escaped.replace(/(\/?&gt;)/g, '<span style="color: #94a3b8;">$1</span>');

    // Attribute names
    escaped = escaped.replace(/\s([a-zA-Z0-9_:-]+)=/g, function(_, attr) {
        return ` <span style="color: #fbbf24;">${attr}</span>=`;
    });

    // Attribute string values
    escaped = escaped.replace(/="([^"]*)"/g, function(_, val) {
        return `="<span style="color: #34d399;">${val}</span>"`;
    });
    escaped = escaped.replace(/='([^']*)'/g, function(_, val) {
        return `='<span style="color: #34d399;">${val}</span>'`;
    });

    return escaped || '&nbsp;';
};

window.renderHighlightedLines = function(codeText) {
    const wrapper = document.getElementById('code-lines-wrapper');
    if (!wrapper) return;

    const lines = codeText.split('\n');
    let html = '';
    for (let i = 0; i < lines.length; i++) {
        const lineNum = i + 1;
        const highlighted = highlightHtmlSyntax(lines[i]);
        html += `
            <div class="flex leading-6 hover:bg-white/[0.04] transition-colors group">
                <span class="w-11 sm:w-14 pr-3 text-right text-slate-500/60 select-none text-[11px] font-mono shrink-0 py-0.5 border-r border-white/5 mr-3 group-hover:text-slate-400">${lineNum}</span>
                <span class="flex-1 whitespace-pre pr-4 font-mono text-[12px] sm:text-[13px] text-slate-200 py-0.5">${highlighted}</span>
            </div>
        `;
    }
    wrapper.innerHTML = html;
};

window.refreshCodeFromIframe = function() {
    const rawHtml = getCleanHtmlFromIframe();
    if (!rawHtml) return;

    const formatted = formatHtml(rawHtml);
    const textarea = document.getElementById('code-editor-textarea');
    if (textarea) {
        textarea.value = formatted;
        if (typeof codeUndoManager !== 'undefined') {
            codeUndoManager.init(formatted);
        }
    }

    renderHighlightedLines(formatted);
    if (typeof updateCodeLineNumbersGutter === 'function') updateCodeLineNumbersGutter();
    if (typeof updateCodeFooterStatus === 'function') updateCodeFooterStatus();
};

window.toggleCodeEditMode = function() {
    isCodeEditMode = !isCodeEditMode;
    const viewContainer = document.getElementById('code-view-container');
    const editContainer = document.getElementById('code-edit-container');
    const btnToggle = document.getElementById('btn-toggle-code-edit');
    const text = document.getElementById('text-code-mode');
    const textarea = document.getElementById('code-editor-textarea');

    if (isCodeEditMode) {
        if (viewContainer) viewContainer.classList.add('hidden');
        if (editContainer) editContainer.classList.remove('hidden');
        if (text) text.innerText = 'Lihat Kode';
        if (btnToggle) {
            btnToggle.classList.add('bg-sky-500/20', 'text-sky-300', 'border-sky-500/40');
            btnToggle.classList.remove('bg-white/5', 'text-slate-300');
        }
        if (typeof updateCodeLineNumbersGutter === 'function') updateCodeLineNumbersGutter();
        if (typeof updateCodeFooterStatus === 'function') updateCodeFooterStatus();

        // Search Compatibility: Focus and scroll active search match into textarea
        if (typeof codeSearchResults !== 'undefined' && codeSearchResults.length > 0 && currentSearchIndex >= 0) {
            if (typeof focusTextareaMatch === 'function') {
                focusTextareaMatch(currentSearchIndex);
            }
        } else if (textarea) {
            textarea.focus();
        }
    } else {
        if (textarea) {
            const searchInput = document.getElementById('code-search-input');
            const query = searchInput ? searchInput.value.trim() : '';
            if (query && typeof performCodeSearch === 'function') {
                performCodeSearch(query);
                if (currentSearchIndex >= 0 && typeof focusHighlightMatch === 'function') {
                    focusHighlightMatch(currentSearchIndex);
                }
            } else {
                renderHighlightedLines(textarea.value);
            }
            if (typeof updateCodeFooterStatus === 'function') updateCodeFooterStatus();
        }
        if (viewContainer) viewContainer.classList.remove('hidden');
        if (editContainer) editContainer.classList.add('hidden');
        if (text) text.innerText = 'Edit Kode';
        if (btnToggle) {
            btnToggle.classList.remove('bg-sky-500/20', 'text-sky-300', 'border-sky-500/40');
            btnToggle.classList.add('bg-white/5', 'text-slate-300');
        }
    }
};

// ==========================================
// DRAFTING & PERSISTENCE ENGINE (DELTA OVERRIDES + LOCAL + SERVER)
// ==========================================
let currentSiteOverrides = {
    theme: {},
    overrides: {},
    hidden_sections: []
};

// Terapkan delta overrides ke dalam DOM iframe secara langsung
window.applyOverridesToIframeDom = function(iframe, siteOverrides) {
    if (!iframe || !siteOverrides) return;
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    if (!doc) return;

    const theme = siteOverrides.theme || {};
    const overrides = siteOverrides.overrides || {};
    const hiddenSections = Array.isArray(siteOverrides.hidden_sections) ? siteOverrides.hidden_sections : [];

    // 1. Terapkan Tema CSS Variables (:root)
    if (theme && typeof theme === 'object') {
        for (const [varName, val] of Object.entries(theme)) {
            if (varName.startsWith('--') && val) {
                doc.documentElement.style.setProperty(varName, val);
            }
        }
    }

    // 2. Terapkan Overrides [data-edit] & Tag SEO
    if (overrides && typeof overrides === 'object') {
        for (const [key, val] of Object.entries(overrides)) {
            if (val === undefined || val === null) continue;
            const strVal = String(val);

            // SEO overrides
            if (key === 'seo.title') {
                doc.title = strVal;
                continue;
            }
            if (key === 'seo.description') {
                let meta = doc.querySelector('meta[name="description"]');
                if (meta) meta.setAttribute('content', strVal);
                continue;
            }
            if (key === 'seo.image') {
                let meta = doc.querySelector('meta[property="og:image"]');
                if (meta) meta.setAttribute('content', strVal);
                continue;
            }

            const el = doc.querySelector(`[data-edit="${key}"]`);
            if (el) {
                const tag = el.tagName.toLowerCase();
                const type = (el.getAttribute('data-edit-type') || '').toLowerCase().trim();
                if (tag === 'img') {
                    el.src = strVal;
                } else if (tag === 'a') {
                    if (type === 'whatsapp') {
                        const cleanPhone = strVal.replace(/\D/g, '');
                        const intlPhone = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone;
                        el.href = `https://wa.me/${intlPhone}`;
                    } else {
                        el.href = strVal;
                    }
                } else {
                    el.textContent = strVal;
                }
            }
        }
    }

    // 3. Terapkan Hidden Sections
    hiddenSections.forEach(secName => {
        if (!secName) return;
        const target = doc.querySelector(`[data-section="${secName}"]`);
        if (target) target.style.display = 'none';
    });
};

// Ekstrak delta overrides dari DOM iframe (data-edit, theme vars, hidden sections, SEO)
window.extractSiteOverridesFromIframe = function(iframe) {
    if (!iframe) return { theme: {}, overrides: {}, hidden_sections: [] };
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    if (!doc) return { theme: {}, overrides: {}, hidden_sections: [] };

    const overrides = {};
    const theme = {};
    const hidden_sections = [];

    // a. Elemen dengan [data-edit]
    doc.querySelectorAll('[data-edit]').forEach(el => {
        const key = el.getAttribute('data-edit');
        if (!key) return;
        const type = (el.getAttribute('data-edit-type') || '').toLowerCase().trim();
        const tag = el.tagName.toLowerCase();

        if (tag === 'img') {
            const src = el.getAttribute('src');
            if (src) overrides[key] = src;
        } else if (tag === 'a') {
            const href = el.getAttribute('href');
            const text = el.textContent ? el.textContent.trim() : '';
            if (type === 'whatsapp') {
                overrides[key] = href || text;
            } else {
                if (href) overrides[key] = href;
                if (text) overrides[`${key}.text`] = text;
            }
        } else {
            overrides[key] = el.textContent ? el.textContent.trim() : '';
        }
    });

    // b. Tag SEO
    const titleEl = doc.querySelector('title');
    if (titleEl && titleEl.textContent) {
        overrides['seo.title'] = titleEl.textContent.trim();
    }
    const metaDesc = doc.querySelector('meta[name="description"]');
    if (metaDesc && metaDesc.getAttribute('content')) {
        overrides['seo.description'] = metaDesc.getAttribute('content').trim();
    }
    const ogImg = doc.querySelector('meta[property="og:image"]');
    if (ogImg && ogImg.getAttribute('content')) {
        overrides['seo.image'] = ogImg.getAttribute('content').trim();
    }

    // c. Variabel Tema CSS (:root)
    if (doc.documentElement && doc.documentElement.style) {
        const rootStyles = doc.documentElement.style;
        for (let i = 0; i < rootStyles.length; i++) {
            const varName = rootStyles[i];
            if (varName && varName.startsWith('--')) {
                const val = rootStyles.getPropertyValue(varName).trim();
                if (val) theme[varName] = val;
            }
        }
    }

    // d. Bagian yang disembunyikan
    doc.querySelectorAll('[data-section]').forEach(el => {
        const secName = el.getAttribute('data-section');
        if (secName && (el.style.display === 'none' || el.classList.contains('hidden'))) {
            if (!hidden_sections.includes(secName)) hidden_sections.push(secName);
        }
    });

    return { theme, overrides, hidden_sections };
};

let localDraftTimer = null;

window.saveLocalDraft = function(htmlContent = null) {
    if (isReadOnly) return;
    clearTimeout(localDraftTimer);
    localDraftTimer = setTimeout(() => {
        try {
            const projectId = (currentProject && (currentProject.id || currentProject.projectId)) || 'default';
            const localOverridesKey = 'htws_local_overrides_' + projectId;
            const localDraftKey = 'htws_local_draft_' + projectId;

            const iframe = document.getElementById('live-editor-iframe');
            if (iframe && !currentProject.isLegacyDetached) {
                const extracted = extractSiteOverridesFromIframe(iframe);
                if (extracted) {
                    currentSiteOverrides.overrides = Object.assign({}, currentSiteOverrides.overrides, extracted.overrides);
                    currentSiteOverrides.theme = Object.assign({}, currentSiteOverrides.theme, extracted.theme);
                    currentSiteOverrides.hidden_sections = extracted.hidden_sections || [];
                }
                localStorage.setItem(localOverridesKey, JSON.stringify(currentSiteOverrides));
                localStorage.setItem(localOverridesKey + '_time', new Date().toISOString());
                localStorage.setItem(localOverridesKey + '_synced', 'false');
            }

            // Simpan juga salinan HTML untuk fallback pratinjau instan
            let htmlToSave = htmlContent;
            if (!htmlToSave) {
                if (typeof isCodeEditMode !== 'undefined' && isCodeEditMode) {
                    const textarea = document.getElementById('code-editor-textarea');
                    if (textarea && textarea.value) htmlToSave = textarea.value;
                }
                if (!htmlToSave) {
                    htmlToSave = getCleanHtmlFromIframe();
                }
            }

            if (htmlToSave && htmlToSave.trim()) {
                localStorage.setItem(localDraftKey, htmlToSave);
                localStorage.setItem(localDraftKey + '_time', new Date().toISOString());
                localStorage.setItem(localDraftKey + '_synced', 'false');
            }

            // Update UI badge
            updateDraftSyncStatusBadge(false);
        } catch (err) {
            console.warn("Auto-save local draft warning:", err);
        }
    }, 800);
};

window.updateDraftSyncStatusBadge = function(isSynced) {
    const badge = document.getElementById('code-sync-status');
    if (!badge) return;

    if (isSynced) {
        badge.className = 'text-emerald-400/90 font-medium flex items-center gap-1.5';
        badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>Tersimpan di Server</span>';
    } else {
        badge.className = 'text-amber-400/90 font-medium flex items-center gap-1.5';
        badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span><span>Draf tersimpan di browser</span>';
    }
};

window.applyCodeToPreview = async function(showFeedback = true) {
    const textarea = document.getElementById('code-editor-textarea');
    let newHtml = textarea ? textarea.value : '';
    if (!newHtml || !newHtml.trim()) {
        newHtml = getCleanHtmlFromIframe();
    }
    if (!newHtml || !newHtml.trim()) return;

    const iframe = document.getElementById('live-editor-iframe');
    if (iframe && typeof isCodeEditMode !== 'undefined' && isCodeEditMode) {
        iframe.removeAttribute('src');
        iframe.srcdoc = newHtml;

        iframe.onload = () => {
            injectUniversalEditor(iframe);
            if (typeof parseIframeToSchema === 'function') {
                parseIframeToSchema(iframe);
            }
            if (typeof pushEditorHistory === 'function') {
                pushEditorHistory(iframe);
            }
        };
    }

    const btn = document.getElementById('btn-apply-code');
    if (btn && showFeedback) {
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin text-[10px]"></i> <span>Menyimpan ke Server...</span>';
        btn.disabled = true;
    }

    const projectId = (currentProject && (currentProject.id || currentProject.projectId)) || 'default';
    const localDraftKey = 'htws_local_draft_' + projectId;
    const localOverridesKey = 'htws_local_overrides_' + projectId;

    // 1. Simpan draf ke localStorage
    try {
        localStorage.setItem(localDraftKey, newHtml);
        if (currentSiteOverrides) {
            localStorage.setItem(localOverridesKey, JSON.stringify(currentSiteOverrides));
        }
    } catch(e) {}

    // 2. Commit ke Server (Delta Overrides Engine vs Legacy HTML)
    let serverSuccess = false;
    if (currentProject && currentProject.id) {
        try {
            const token = await getSupabaseAccessToken();
            const baseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : (window.location.port === '3000' ? window.location.origin : 'http://localhost:5000');
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = 'Bearer ' + token;

            if (currentProject.isLegacyDetached) {
                // Mode Legacy: Simpan raw custom_html
                const res = await fetch(`${baseUrl}/api/projects/${currentProject.id}/html`, {
                    method: 'PUT',
                    headers: headers,
                    body: JSON.stringify({ customHtml: newHtml, status: 'pending_review' })
                });

                if (res.ok) {
                    serverSuccess = true;
                } else if (window.supabaseClient) {
                    const { error: supaErr } = await window.supabaseClient.from('projects').update({
                        custom_html: newHtml,
                        status: 'pending_review',
                        updated_at: new Date().toISOString()
                    }).eq('id', currentProject.id);
                    if (!supaErr) serverSuccess = true;
                }
            } else {
                // Mode Data-Driven: Ekstrak delta overrides & kompilasi di backend
                if (iframe) {
                    const extracted = extractSiteOverridesFromIframe(iframe);
                    if (extracted) {
                        currentSiteOverrides.overrides = Object.assign({}, currentSiteOverrides.overrides, extracted.overrides);
                        currentSiteOverrides.theme = Object.assign({}, currentSiteOverrides.theme, extracted.theme);
                        currentSiteOverrides.hidden_sections = extracted.hidden_sections || [];
                    }
                }

                const res = await fetch(`${baseUrl}/api/projects/${currentProject.id}/overrides`, {
                    method: 'PUT',
                    headers: headers,
                    body: JSON.stringify({
                        site_overrides: currentSiteOverrides,
                        commit_note: 'Publikasi mandiri via Visual Site Editor',
                        status: 'approved_for_deploy'
                    })
                });

                const resData = await res.json();
                if (res.ok && resData.success) {
                    serverSuccess = true;
                    currentProject.siteOverrides = currentSiteOverrides;
                    if (resData.project && resData.project.status) {
                        currentProject.status = resData.project.status;
                    }
                    if (resData.project && resData.project.custom_html) {
                        currentProject.customHtml = resData.project.custom_html;
                    }
                } else {
                    console.warn("Overrides API warning:", resData.error);
                }
            }
        } catch (err) {
            console.warn("API save error:", err);
        }
    }

    // 3. Update memory state (tanpa mengunci editor ke pending_review untuk proyek data-driven)
    if (currentProject) {
        currentProject.customHtml = newHtml;
        if (currentProject.isLegacyDetached) {
            if (!currentProject.pendingUpdate) currentProject.pendingUpdate = {};
            currentProject.pendingUpdate.rawExportedHtml = newHtml;
            currentProject.pendingUpdate.submittedAt = new Date().toISOString();
        } else {
            currentProject.pendingUpdate = null;
        }

        const projects = window.loadCustomerProjects ? window.loadCustomerProjects() : JSON.parse(localStorage.getItem('htws_customer_projects_v1')||'[]');
        const idx = projects.findIndex(p => p.id === currentProject.id);
        if (idx > -1) {
            projects[idx] = currentProject;
            if(window.saveCustomerProjects) window.saveCustomerProjects(projects);
            else localStorage.setItem('htws_customer_projects_v1', JSON.stringify(projects));
        }
    }

    // Mark as synced
    if (serverSuccess) {
        localStorage.setItem(localDraftKey + '_synced', 'true');
        localStorage.setItem(localOverridesKey + '_synced', 'true');
        updateDraftSyncStatusBadge(true);
    }

    if (btn && showFeedback) {
        btn.disabled = false;
        btn.innerHTML = serverSuccess ? '<i class="fa-solid fa-check text-[10px]"></i> <span>Tersimpan di Server!</span>' : '<i class="fa-solid fa-floppy-disk text-[10px]"></i> <span>Terapkan</span>';
        btn.classList.add('bg-teal-500');
        setTimeout(() => {
            if (btn) {
                btn.innerHTML = '<i class="fa-solid fa-floppy-disk text-[10px]"></i> <span>Terapkan</span>';
                btn.classList.remove('bg-teal-500');
            }
        }, 2000);
    }

    if (typeof addActivityLog === 'function') {
        addActivityLog(serverSuccess ? 'Perubahan berhasil disimpan ke Server' : 'Perubahan diterapkan ke Live Preview');
    }
};

window.copyCodePreview = function() {
    const textarea = document.getElementById('code-editor-textarea');
    const codeText = textarea ? textarea.value : getCleanHtmlFromIframe();
    if (!codeText) return;

    navigator.clipboard.writeText(codeText).then(() => {
        const btn = document.getElementById('btn-copy-code');
        const text = document.getElementById('text-copy-code');

        if (btn) {
            btn.classList.add('bg-emerald-600', 'hover:bg-emerald-500');
            btn.classList.remove('bg-brand-600', 'hover:bg-brand-500');
        }
        if (text) text.innerText = 'Tersalin!';

        setTimeout(() => {
            if (btn) {
                btn.classList.remove('bg-emerald-600', 'hover:bg-emerald-500');
                btn.classList.add('bg-brand-600', 'hover:bg-brand-500');
            }
            if (text) text.innerText = 'Salin';
        }, 2000);
    }).catch(err => {
        console.error("Gagal menyalin kode:", err);
    });
};

window.formatCodePreview = function() {
    const textarea = document.getElementById('code-editor-textarea');
    if (!textarea) return;
    const currentVal = textarea.value || getCleanHtmlFromIframe();
    const formatted = formatHtml(currentVal);
    if (typeof codeUndoManager !== 'undefined') {
        codeUndoManager.pushState(formatted, textarea.selectionStart, textarea.selectionEnd, textarea.scrollTop, true);
    }
    textarea.value = formatted;
    if (typeof updateCodeLineNumbersGutter === 'function') updateCodeLineNumbersGutter();
    if (typeof updateCodeFooterStatus === 'function') updateCodeFooterStatus();
    if (!isCodeEditMode) {
        renderHighlightedLines(formatted);
    }
    if (typeof saveLocalDraft === 'function') saveLocalDraft(formatted);
};

// ==========================================
// CODE UNDO / REDO ENGINE (IDE GRADE)
// ==========================================
const codeUndoManager = {
    stack: [],
    index: -1,
    maxStack: 200,
    isUndoingOrRedoing: false,
    lastPushTime: 0,

    init(initialValue) {
        this.stack = [{
            value: initialValue || '',
            selectionStart: 0,
            selectionEnd: 0,
            scrollTop: 0
        }];
        this.index = 0;
    },

    pushState(value, selStart = null, selEnd = null, scrollTop = null, force = false) {
        if (this.isUndoingOrRedoing) return;
        const textarea = document.getElementById('code-editor-textarea');
        if (!textarea) return;

        if (selStart === null) selStart = textarea.selectionStart;
        if (selEnd === null) selEnd = textarea.selectionEnd;
        if (scrollTop === null) scrollTop = textarea.scrollTop;

        if (this.stack.length === 0) {
            this.init(value);
            return;
        }

        const current = this.stack[this.index];
        if (current && current.value === value) {
            current.selectionStart = selStart;
            current.selectionEnd = selEnd;
            current.scrollTop = scrollTop;
            return;
        }

        const now = Date.now();
        // Group rapid character typing (within 400ms) unless force is specified
        if (!force && (now - this.lastPushTime < 400) && this.index > 0) {
            this.stack[this.index] = { value, selectionStart: selStart, selectionEnd: selEnd, scrollTop };
            this.lastPushTime = now;
            return;
        }

        this.lastPushTime = now;
        this.stack = this.stack.slice(0, this.index + 1);
        this.stack.push({ value, selectionStart: selStart, selectionEnd: selEnd, scrollTop });
        if (this.stack.length > this.maxStack) {
            this.stack.shift();
        }
        this.index = this.stack.length - 1;
    },

    undo() {
        if (this.index > 0) {
            this.index--;
            this.applyCurrentState();
            return true;
        }
        return false;
    },

    redo() {
        if (this.index < this.stack.length - 1) {
            this.index++;
            this.applyCurrentState();
            return true;
        }
        return false;
    },

    applyCurrentState() {
        const textarea = document.getElementById('code-editor-textarea');
        if (!textarea) return;
        const state = this.stack[this.index];
        if (!state) return;

        this.isUndoingOrRedoing = true;
        textarea.value = state.value;
        textarea.selectionStart = state.selectionStart;
        textarea.selectionEnd = state.selectionEnd;
        textarea.scrollTop = state.scrollTop;
        this.isUndoingOrRedoing = false;

        updateCodeLineNumbersGutter();
        updateCodeFooterStatus();
        if (typeof saveLocalDraft === 'function') saveLocalDraft(state.value);
    }
};

// ==========================================
// GUTTER & STATUS BAR REAL-TIME SYNCHRONIZATION
// ==========================================
let lastGutterLineCount = 0;

function updateCodeLineNumbersGutter() {
    const gutter = document.getElementById('code-edit-gutter');
    const textarea = document.getElementById('code-editor-textarea');
    if (!gutter || !textarea) return;

    const lines = textarea.value.split('\n');
    const lineCount = lines.length;

    const selStart = textarea.selectionStart || 0;
    const curLine = textarea.value.substring(0, selStart).split('\n').length;

    if (lineCount !== lastGutterLineCount) {
        lastGutterLineCount = lineCount;
        let gutterHtml = '';
        for (let i = 1; i <= lineCount; i++) {
            gutterHtml += `<div id="gutter-line-${i}" class="gutter-line-item ${i === curLine ? 'gutter-line-active' : ''}">${i}</div>`;
        }
        gutter.innerHTML = gutterHtml;
    } else {
        const prevActive = gutter.querySelector('.gutter-line-active');
        if (prevActive) prevActive.classList.remove('gutter-line-active');
        const curEl = document.getElementById(`gutter-line-${curLine}`);
        if (curEl) curEl.classList.add('gutter-line-active');
    }

    gutter.scrollTop = textarea.scrollTop;
}

function updateCodeFooterStatus() {
    const textarea = document.getElementById('code-editor-textarea');
    const cursorEl = document.getElementById('code-status-cursor');
    const linesEl = document.getElementById('code-status-lines');
    const sizeEl = document.getElementById('code-status-size');
    if (!textarea) return;

    const text = textarea.value;
    const selStart = textarea.selectionStart || 0;
    const selEnd = textarea.selectionEnd || 0;

    const textBefore = text.substring(0, selStart);
    const linesBefore = textBefore.split('\n');
    const curLine = linesBefore.length;
    const curCol = linesBefore[linesBefore.length - 1].length + 1;

    if (cursorEl) {
        if (selEnd > selStart) {
            const selLen = selEnd - selStart;
            cursorEl.innerText = `Baris ${curLine}, Kol ${curCol} (${selLen} dipilih)`;
        } else {
            cursorEl.innerText = `Baris ${curLine}, Kol ${curCol}`;
        }
    }

    if (linesEl) {
        const totalLines = text.split('\n').length;
        linesEl.innerText = `${totalLines.toLocaleString('id-ID')} baris`;
    }

    if (sizeEl) {
        const bytes = new Blob([text]).size;
        sizeEl.innerText = `${(bytes / 1024).toFixed(1)} KB`;
    }
}

// ==========================================
// CODE SEARCH & REPLACE (VS CODE / ANTIGRAVITY IDE STYLE)
// ==========================================
let codeSearchResults = [];
let currentSearchIndex = -1;
let currentSearchQuery = '';

window.toggleCodeSearch = function(forceOpen = null) {
    const widget = document.getElementById('code-search-widget');
    const input = document.getElementById('code-search-input');
    const btnSearch = document.getElementById('btn-toggle-code-search');
    if (!widget) return;

    const isOpen = forceOpen !== null ? forceOpen : widget.classList.contains('hidden');

    if (isOpen) {
        widget.classList.remove('hidden');
        if (btnSearch) {
            btnSearch.classList.add('bg-white/15', 'text-white', 'border-slate-500');
        }
        if (input) {
            input.focus();
            input.select();
            if (input.value && input.value.trim()) {
                performCodeSearch(input.value);
            }
        }
    } else {
        widget.classList.add('hidden');
        if (btnSearch) {
            btnSearch.classList.remove('bg-white/15', 'text-white', 'border-slate-500');
        }
        clearCodeSearchHighlights();
    }
};

window.toggleCodeReplaceRow = function(forceOpen = null) {
    const replaceRow = document.getElementById('code-replace-row');
    const chevron = document.getElementById('replace-chevron-icon');
    const replaceInput = document.getElementById('code-replace-input');
    if (!replaceRow) return;

    toggleCodeSearch(true);

    const isOpen = forceOpen !== null ? forceOpen : replaceRow.classList.contains('hidden');
    if (isOpen) {
        replaceRow.classList.remove('hidden');
        if (chevron) chevron.classList.add('rotate-90');
        if (replaceInput) {
            replaceInput.focus();
            replaceInput.select();
        }
    } else {
        replaceRow.classList.add('hidden');
        if (chevron) chevron.classList.remove('rotate-90');
    }
};

window.performCodeSearch = function(query) {
    query = (query || '').trim();
    currentSearchQuery = query;
    const counter = document.getElementById('code-search-counter');
    codeSearchResults = [];
    currentSearchIndex = -1;

    if (!query) {
        clearCodeSearchHighlights();
        if (counter) counter.innerText = '0/0';
        return;
    }

    const textarea = document.getElementById('code-editor-textarea');
    const codeText = textarea ? textarea.value : (getCleanHtmlFromIframe() || '');
    const lowerText = codeText.toLowerCase();
    const lowerQuery = query.toLowerCase();

    // Unified global offset calculation
    let pos = 0;
    while ((pos = lowerText.indexOf(lowerQuery, pos)) !== -1) {
        const matchStart = pos;
        const matchEnd = pos + query.length;
        const textBefore = codeText.substring(0, matchStart);
        const lineNum = textBefore.split('\n').length;
        codeSearchResults.push({
            index: codeSearchResults.length,
            start: matchStart,
            end: matchEnd,
            lineNum: lineNum
        });
        pos += Math.max(1, query.length);
    }

    if (codeSearchResults.length === 0) {
        if (counter) counter.innerText = '0/0';
        if (!isCodeEditMode) renderHighlightedLines(codeText);
        return;
    }

    currentSearchIndex = 0;
    if (counter) counter.innerText = `1/${codeSearchResults.length}`;

    if (isCodeEditMode) {
        focusTextareaMatch(0);
    } else {
        // Render syntax highlighting with <mark> for matches
        const wrapper = document.getElementById('code-lines-wrapper');
        if (wrapper) {
            const lines = codeText.split('\n');
            let html = '';
            let matchCounter = 0;
            const safeRegex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');

            for (let i = 0; i < lines.length; i++) {
                const lineNum = i + 1;
                const lineText = lines[i];
                const lowerLine = lineText.toLowerCase();

                if (lowerLine.includes(lowerQuery)) {
                    const highlighted = highlightHtmlSyntax(lineText);
                    const replacedLine = highlighted.replace(/(<[^>]*>)|([^<]+)/g, function(match, isTag, textNode) {
                        if (isTag) return isTag;
                        return textNode.replace(safeRegex, function(m) {
                            const mIdx = matchCounter++;
                            return `<mark id="code-match-${mIdx}" class="code-search-match">${m}</mark>`;
                        });
                    });

                    html += `
                        <div id="code-line-row-${i}" class="flex leading-6 hover:bg-white/[0.04] transition-colors group">
                            <span class="w-11 sm:w-14 pr-3 text-right text-slate-500/60 select-none text-[11px] font-mono shrink-0 py-0.5 border-r border-white/5 mr-3 group-hover:text-slate-400">${lineNum}</span>
                            <span class="flex-1 whitespace-pre pr-4 font-mono text-[12px] sm:text-[13px] text-slate-200 py-0.5">${replacedLine}</span>
                        </div>
                    `;
                } else {
                    const highlighted = highlightHtmlSyntax(lineText);
                    html += `
                        <div id="code-line-row-${i}" class="flex leading-6 hover:bg-white/[0.04] transition-colors group">
                            <span class="w-11 sm:w-14 pr-3 text-right text-slate-500/60 select-none text-[11px] font-mono shrink-0 py-0.5 border-r border-white/5 mr-3 group-hover:text-slate-400">${lineNum}</span>
                            <span class="flex-1 whitespace-pre pr-4 font-mono text-[12px] sm:text-[13px] text-slate-200 py-0.5">${highlighted}</span>
                        </div>
                    `;
                }
            }
            wrapper.innerHTML = html;
            focusHighlightMatch(0);
        }
    }
};

window.navigateCodeSearch = function(direction) {
    if (codeSearchResults.length === 0) return;

    currentSearchIndex += direction;
    if (currentSearchIndex >= codeSearchResults.length) {
        currentSearchIndex = 0;
    } else if (currentSearchIndex < 0) {
        currentSearchIndex = codeSearchResults.length - 1;
    }

    const counter = document.getElementById('code-search-counter');
    if (counter) {
        counter.innerText = `${currentSearchIndex + 1}/${codeSearchResults.length}`;
    }

    if (isCodeEditMode) {
        focusTextareaMatch(currentSearchIndex);
    } else {
        focusHighlightMatch(currentSearchIndex);
    }
};

function focusHighlightMatch(index) {
    document.querySelectorAll('.code-search-active').forEach(el => {
        el.classList.remove('code-search-active');
        el.classList.add('code-search-match');
    });

    const targetEl = document.getElementById(`code-match-${index}`);
    if (targetEl) {
        targetEl.classList.remove('code-search-match');
        targetEl.classList.add('code-search-active');
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function focusTextareaMatch(index) {
    const textarea = document.getElementById('code-editor-textarea');
    const match = codeSearchResults[index];
    if (!textarea || !match) return;

    textarea.focus();
    textarea.setSelectionRange(match.start, match.end);

    const lineHeight = 22;
    const targetScroll = Math.max(0, (match.lineNum - 6) * lineHeight);
    textarea.scrollTop = targetScroll;

    const gutter = document.getElementById('code-edit-gutter');
    if (gutter) gutter.scrollTop = targetScroll;

    updateCodeLineNumbersGutter();
    updateCodeFooterStatus();
}

function clearCodeSearchHighlights() {
    codeSearchResults = [];
    currentSearchIndex = -1;
    currentSearchQuery = '';
    const counter = document.getElementById('code-search-counter');
    if (counter) counter.innerText = '0/0';

    if (!isCodeEditMode) {
        const textarea = document.getElementById('code-editor-textarea');
        if (textarea) renderHighlightedLines(textarea.value);
    }
}

// ==========================================
// REPLACE FUNCTIONALITY (GANTI / GANTI SEMUA)
// ==========================================
window.executeCodeReplace = function(replaceAll = false) {
    const searchInput = document.getElementById('code-search-input');
    const replaceInput = document.getElementById('code-replace-input');
    const textarea = document.getElementById('code-editor-textarea');
    if (!searchInput || !replaceInput || !textarea) return;

    const query = searchInput.value.trim();
    const replacement = replaceInput.value;
    if (!query) return;

    // Ensure we are in edit mode for replacing
    if (!isCodeEditMode) {
        toggleCodeEditMode();
    }

    if (codeSearchResults.length === 0 || currentSearchIndex < 0) {
        performCodeSearch(query);
    }

    if (codeSearchResults.length === 0) {
        if (typeof showToastNotification === 'function') {
            showToastNotification('Tidak ada teks yang cocok untuk diganti', 'info');
        }
        return;
    }

    const currentVal = textarea.value;

    if (replaceAll) {
        const count = codeSearchResults.length;
        const safeRegex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        const newVal = currentVal.replace(safeRegex, replacement);

        codeUndoManager.pushState(newVal, 0, 0, textarea.scrollTop, true);
        textarea.value = newVal;

        updateCodeLineNumbersGutter();
        updateCodeFooterStatus();
        if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);

        performCodeSearch(query);
        if (typeof showToastNotification === 'function') {
            showToastNotification(`${count} kemunculan berhasil diganti`, 'success');
        }
    } else {
        // Single replace active match
        const match = codeSearchResults[currentSearchIndex];
        if (!match) return;

        const newVal = currentVal.substring(0, match.start) + replacement + currentVal.substring(match.end);
        const nextCursorPos = match.start + replacement.length;

        codeUndoManager.pushState(newVal, nextCursorPos, nextCursorPos, textarea.scrollTop, true);
        textarea.value = newVal;

        updateCodeLineNumbersGutter();
        updateCodeFooterStatus();
        if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);

        // Re-run search and advance to next match
        const prevIndex = currentSearchIndex;
        performCodeSearch(query);
        if (codeSearchResults.length > 0) {
            currentSearchIndex = prevIndex >= codeSearchResults.length ? 0 : prevIndex;
            focusTextareaMatch(currentSearchIndex);
            const counter = document.getElementById('code-search-counter');
            if (counter) counter.innerText = `${currentSearchIndex + 1}/${codeSearchResults.length}`;
        }
    }
};

// Go to line helper (Ctrl+G)
window.promptGoToLine = function() {
    const textarea = document.getElementById('code-editor-textarea');
    if (!textarea) return;
    const lines = textarea.value.split('\n');
    const input = prompt(`Lompat ke baris (1 - ${lines.length}):`, '1');
    if (!input) return;
    const lineNum = parseInt(input, 10);
    if (isNaN(lineNum) || lineNum < 1 || lineNum > lines.length) return;

    if (!isCodeEditMode) {
        toggleCodeEditMode();
    }

    let charOffset = 0;
    for (let i = 0; i < lineNum - 1; i++) {
        charOffset += lines[i].length + 1;
    }
    textarea.focus();
    textarea.setSelectionRange(charOffset, charOffset);
    const lineHeight = 22;
    textarea.scrollTop = Math.max(0, (lineNum - 6) * lineHeight);
    updateCodeLineNumbersGutter();
    updateCodeFooterStatus();
};

// Shortcuts Modal Helper
window.toggleShortcutsModal = function(show = true) {
    const modal = document.getElementById('modal-code-shortcuts');
    if (!modal) return;
    if (show) modal.classList.remove('hidden');
    else modal.classList.add('hidden');
};

// Fullscreen Preview Toggle Function
let isPreviewFullscreen = false;

window.toggleFullscreenPreview = function() {
    const panel = document.getElementById('preview-panel');
    const icon = document.getElementById('fullscreen-icon');
    const btn = document.getElementById('btn-fullscreen');
    
    if (!panel) return;

    isPreviewFullscreen = !isPreviewFullscreen;

    if (isPreviewFullscreen) {
        panel.classList.add('!fixed', '!inset-0', '!z-[9999]', '!w-screen', '!h-screen', '!max-h-none', '!rounded-none', '!border-none');
        if (icon) {
            icon.classList.remove('fa-expand');
            icon.classList.add('fa-compress');
        }
        if (btn) {
            btn.classList.add('bg-brand-600', 'text-white', '!border-brand-600');
            btn.classList.remove('bg-slate-100', 'text-slate-700');
        }
        
        // Native browser fullscreen trigger if allowed
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
        }
    } else {
        panel.classList.remove('!fixed', '!inset-0', '!z-[9999]', '!w-screen', '!h-screen', '!max-h-none', '!rounded-none', '!border-none');
        if (icon) {
            icon.classList.remove('fa-compress');
            icon.classList.add('fa-expand');
        }
        if (btn) {
            btn.classList.remove('bg-brand-600', 'text-white', '!border-brand-600');
            btn.classList.add('bg-slate-100', 'text-slate-700');
        }

        if (document.exitFullscreen && document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        }
    }
};

function renderEditorForm() {
    // Disabled: Replaced by Universal Visual Editor
}

function handleFormChange(field) {
    // Disabled
}

function handleImageUpload(event, targetField) {
    // Disabled
}

function renderListItems() {
    // Disabled
}

function addNewListItem() {
    // Disabled
}

function editListItem(index) {
    // Disabled
}

function removeListItem(index) {
    if (isReadOnly) return;
    if (!confirm("Hapus item ini?")) return;
    const isProfile = currentProject.templateFamily === 'company_profile';
    if (isProfile) currentDraft.services.splice(index, 1);
    else currentDraft.products.splice(index, 1);
    
    renderListItems();
    updateLivePreview();
}

// --- Studio Visual Editor Core Engine ---
let dynamicSchema = {};
let editorHistory = [];
let editorHistoryIndex = -1;
let currentActiveCategory = null;

// 1. Core Parser Engine: Parse Iframe DOM & Create Schema
function parseIframeToSchema(iframe) {
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    if (!doc) return;

    dynamicSchema = {};

    // a. Detect CSS Variables (:root Theme Vars)
    const styleTags = doc.querySelectorAll('style');
    let rootVarFound = false;
    
    styleTags.forEach(styleTag => {
        const cssText = styleTag.textContent;
        const rootMatch = cssText.match(/:root\s*{([^}]+)}/);
        if (rootMatch) {
            if (!dynamicSchema['Global Theme']) {
                dynamicSchema['Global Theme'] = { title: 'Tampilan & Tema Global', icon: 'fa-palette', fields: [] };
            }
            const vars = rootMatch[1].split(';');
            vars.forEach(v => {
                if (v.trim()) {
                    const [varName, val] = v.split(':').map(s => (s || '').trim());
                    if (varName && varName.startsWith('--') && !dynamicSchema['Global Theme'].fields.find(f => f.prop === varName)) {
                        addFieldForCSSVar(dynamicSchema['Global Theme'].fields, varName, val);
                        rootVarFound = true;
                    }
                }
            });
        }
    });

    // Check inline styles on <html> root
    if (doc.documentElement && doc.documentElement.style) {
        const rootStyles = doc.documentElement.style;
        for (let i = 0; i < rootStyles.length; i++) {
            const varName = rootStyles[i];
            if (varName.startsWith('--')) {
                const val = rootStyles.getPropertyValue(varName).trim();
                if (!dynamicSchema['Global Theme']) {
                    dynamicSchema['Global Theme'] = { title: 'Tampilan & Tema Global', icon: 'fa-palette', fields: [] };
                }
                if (!dynamicSchema['Global Theme'].fields.find(f => f.prop === varName)) {
                    addFieldForCSSVar(dynamicSchema['Global Theme'].fields, varName, val);
                }
            }
        }
    }

    // b. Detect Elements based on [data-edit] OR Magic Auto-Detect Fallback
    let editables = Array.from(doc.querySelectorAll('[data-edit]'));

    if (editables.length === 0) {
        const autoTargetTags = doc.querySelectorAll('h1, h2, h3, h4, h5, h6, p, img, button, a[href]');
        autoTargetTags.forEach((el, index) => {
            if (el.tagName !== 'IMG' && !el.textContent.trim()) return;
            if (el.closest('nav, header') && el.tagName === 'P') return;

            const autoKey = `auto-${el.tagName.toLowerCase()}-${index}`;
            el.setAttribute('data-edit', autoKey);
            editables.push(el);
        });
    }

    editables.forEach(el => {
        const key = el.getAttribute('data-edit');
        const tag = el.tagName.toLowerCase();

        const parent = el.closest('section, header, footer, nav, aside, div[id], div[class*="section"]');
        let categoryId = 'Elemen Umum';
        let icon = 'fa-cubes';

        if (parent) {
            categoryId = parent.id || parent.className.split(' ')[0] || parent.tagName.toLowerCase();
            categoryId = categoryId.replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

            const lowerCat = categoryId.toLowerCase();
            if (lowerCat.includes('nav') || lowerCat.includes('header')) icon = 'fa-compass';
            else if (lowerCat.includes('foot')) icon = 'fa-shoe-prints';
            else if (lowerCat.includes('hero') || lowerCat.includes('banner')) icon = 'fa-image';
            else if (lowerCat.includes('about') || lowerCat.includes('profil')) icon = 'fa-building';
            else if (lowerCat.includes('service') || lowerCat.includes('layanan') || lowerCat.includes('produk')) icon = 'fa-box-open';
            else if (lowerCat.includes('contact') || lowerCat.includes('kontak')) icon = 'fa-address-book';
        }

        if (!dynamicSchema[categoryId]) {
            dynamicSchema[categoryId] = { title: categoryId, icon: icon, fields: [] };
        }

        let labelName = key.replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        if (key.startsWith('auto-')) {
            const tagName = tag.toUpperCase();
            let snippet = '';
            if (tag === 'img') snippet = 'Gambar';
            else snippet = el.textContent.trim().substring(0, 24) + (el.textContent.trim().length > 24 ? '...' : '');
            labelName = `${tagName}: ${snippet}`;
        }

        if (tag === 'img') {
            dynamicSchema[categoryId].fields.push({
                id: key, bindKey: key, type: 'image', target: 'src', label: labelName, value: el.getAttribute('src') || ''
            });
        } else if (tag === 'a') {
            dynamicSchema[categoryId].fields.push({
                id: key + '_text', bindKey: key, type: 'text', target: 'innerHTML', label: labelName + ' (Teks Tombol)', value: el.innerHTML.trim()
            });
            dynamicSchema[categoryId].fields.push({
                id: key + '_href', bindKey: key, type: 'url', target: 'href', label: labelName + ' (Link Destination)', value: el.getAttribute('href') || ''
            });
        } else if (tag === 'p' || tag === 'div') {
            dynamicSchema[categoryId].fields.push({
                id: key, bindKey: key, type: 'textarea', target: 'innerHTML', label: labelName, value: el.innerHTML.trim()
            });
        } else {
            dynamicSchema[categoryId].fields.push({
                id: key, bindKey: key, type: 'text', target: 'innerHTML', label: labelName, value: el.innerHTML.trim()
            });
        }
    });

    if (dynamicSchema['Global Theme'] && dynamicSchema['Global Theme'].fields.length === 0) {
        delete dynamicSchema['Global Theme'];
    }

    renderSidebarCategories();
}

function addFieldForCSSVar(fieldArray, varName, val) {
    const label = varName.replace('--', '').replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    if (val.startsWith('#') || val.startsWith('rgb') || varName.includes('color') || varName.includes('bg')) {
        fieldArray.push({ id: varName, type: 'css_color', prop: varName, label: label, value: val });
    } else if (val.includes('px') || val.includes('rem') || val.includes('%')) {
        let num = parseFloat(val) || 0;
        let unit = val.replace(/[0-9.]/g, '') || 'px';
        fieldArray.push({ id: varName, type: 'css_range', prop: varName, unit: unit, label: label, value: num });
    } else {
        fieldArray.push({ id: varName, type: 'css_text', prop: varName, label: label, value: val });
    }
}

// 2. Render Sidebar Navigation (Layer 1)
function renderSidebarCategories() {
    const categoriesContainer = document.getElementById('dynamic-categories');
    const emptyState = document.getElementById('empty-state');
    if (!categoriesContainer) return;

    categoriesContainer.innerHTML = '';
    const keys = Object.keys(dynamicSchema);

    if (keys.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    const groupTitle = document.createElement('div');
    groupTitle.className = 'text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-2 px-1 flex justify-between items-center';
    groupTitle.innerHTML = `<span>Seksi & Komponen Halaman</span><span class="bg-brand-50 text-brand-600 px-1.5 py-0.5 rounded text-[10px]">${keys.length} seksi</span>`;
    categoriesContainer.appendChild(groupTitle);

    keys.forEach(catId => {
        const cat = dynamicSchema[catId];
        if (cat.fields.length === 0) return;

        const item = document.createElement('div');
        item.className = 'bg-white p-3 rounded-xl border border-slate-200 shadow-sm hover:border-brand-500 hover:shadow transition-all cursor-pointer flex items-center justify-between group';
        item.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-lg bg-slate-100 group-hover:bg-brand-50 group-hover:text-brand-600 text-slate-500 flex items-center justify-center transition-colors">
                    <i class="fa-solid ${cat.icon} text-sm"></i>
                </div>
                <div>
                    <span class="font-bold text-slate-800 text-xs block group-hover:text-brand-600 transition-colors">${cat.title}</span>
                    <span class="text-[10px] text-slate-400 font-medium">${cat.fields.length} item dapat diedit</span>
                </div>
            </div>
            <i class="fa-solid fa-chevron-right text-xs text-slate-300 group-hover:text-brand-600 group-hover:translate-x-0.5 transition-all"></i>
        `;
        item.addEventListener('click', () => openCategory(catId));
        categoriesContainer.appendChild(item);
    });
}

// 3. Open Category (Layer 2 Settings View)
function openCategory(categoryId) {
    currentActiveCategory = categoryId;
    const catData = dynamicSchema[categoryId];
    const settingsTitle = document.getElementById('settings-title');
    const formContainer = document.getElementById('settings-form-container');
    const categoriesView = document.getElementById('categories-view');
    const settingsView = document.getElementById('settings-view');

    if (!catData || !formContainer || !settingsTitle) return;

    settingsTitle.textContent = catData.title;
    formContainer.innerHTML = '';

    catData.fields.forEach(field => {
        let controlHtml = '';
        const val = field.value || '';

        if (field.type === 'text' || field.type === 'url' || field.type === 'css_text') {
            controlHtml = `
                <input type="${field.type === 'url' ? 'url' : 'text'}" 
                       id="${field.id}" 
                       value="${escapeAttr(val)}" 
                       data-bind-info='${JSON.stringify(field)}'
                       class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium text-xs focus:ring-2 focus:ring-brand-500 focus:bg-white outline-none transition shadow-sm"
                       placeholder="Masukkan nilai ${field.label.toLowerCase()}...">
            `;
        } else if (field.type === 'textarea') {
            controlHtml = `
                <textarea id="${field.id}" 
                          data-bind-info='${JSON.stringify(field)}'
                          rows="3"
                          class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium text-xs focus:ring-2 focus:ring-brand-500 focus:bg-white outline-none transition shadow-sm resize-y"
                          placeholder="Masukkan teks paragraf...">${escapeHtml(val)}</textarea>
            `;
        } else if (field.type === 'css_color') {
            controlHtml = `
                <div class="flex items-center gap-2">
                    <input type="color" 
                           id="${field.id}" 
                           value="${val.startsWith('#') ? val : '#3b82f6'}" 
                           data-bind-info='${JSON.stringify(field)}'
                           class="w-9 h-9 border border-slate-200 rounded-lg cursor-pointer p-0.5 bg-white shadow-sm">
                    <input type="text" 
                           value="${escapeAttr(val)}" 
                           readonly 
                           class="flex-1 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded-lg font-mono text-xs text-slate-600 outline-none">
                </div>
            `;
        } else if (field.type === 'css_range') {
            controlHtml = `
                <div class="space-y-1.5">
                    <div class="flex items-center gap-3">
                        <input type="range" 
                               id="${field.id}" 
                               value="${val}" 
                               min="0" 
                               max="100" 
                               data-bind-info='${JSON.stringify(field)}'
                               class="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-brand-600">
                        <span class="range-val text-xs font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded border border-brand-200 shrink-0" id="val-${field.id}">${val}${field.unit}</span>
                    </div>
                </div>
            `;
        } else if (field.type === 'image') {
            controlHtml = `
                <div class="border-2 border-dashed border-slate-200 hover:border-brand-500 rounded-xl p-3 text-center bg-slate-50 transition cursor-pointer relative group">
                    <img src="${escapeAttr(val)}" id="preview-${field.id}" class="max-h-28 mx-auto rounded-lg shadow-sm mb-2 object-cover ${val ? 'block' : 'hidden'}">
                    <div class="upload-placeholder text-slate-500 space-y-1 ${val ? 'hidden' : 'block'}">
                        <i class="fa-solid fa-cloud-arrow-up text-xl text-brand-500"></i>
                        <p class="text-xs font-semibold text-slate-700">Pilih / Upload Gambar</p>
                        <p class="text-[10px] text-slate-400">Klik untuk mengganti URL atau upload file</p>
                    </div>
                    <input type="file" accept="image/*" data-image-bind='${JSON.stringify(field)}' class="absolute inset-0 opacity-0 cursor-pointer w-full h-full">
                </div>
            `;
        }

        const group = document.createElement('div');
        group.className = 'space-y-1.5 bg-white p-3 rounded-xl border border-slate-100 shadow-sm';
        group.innerHTML = `<label class="block text-xs font-bold text-slate-700 flex justify-between items-center">${escapeHtml(field.label)}</label>${controlHtml}`;
        formContainer.appendChild(group);
    });

    const iframe = document.getElementById('live-editor-iframe');
    attachFormListeners(iframe);

    // Slide layer view
    categoriesView.classList.remove('translate-x-0', 'opacity-100', 'z-10');
    categoriesView.classList.add('-translate-x-full', 'opacity-0', 'pointer-events-none');

    settingsView.classList.remove('translate-x-full', 'opacity-0', 'z-20');
    settingsView.classList.add('translate-x-0', 'opacity-100', 'z-30');
}

function escapeAttr(str) {
    if (!str) return '';
    return String(str).replace(/"/g, '&quot;');
}

// Close Settings View & back to Category List
function closeSettingsView() {
    const categoriesView = document.getElementById('categories-view');
    const settingsView = document.getElementById('settings-view');
    if (!categoriesView || !settingsView) return;

    settingsView.classList.remove('translate-x-0', 'opacity-100', 'z-30');
    settingsView.classList.add('translate-x-full', 'opacity-0');

    categoriesView.classList.remove('-translate-x-full', 'opacity-0', 'pointer-events-none');
    categoriesView.classList.add('translate-x-0', 'opacity-100', 'z-10');

    currentActiveCategory = null;
    const iframe = document.getElementById('live-editor-iframe');
    if (iframe) parseIframeToSchema(iframe);
}

// 4. Live Update (Sidebar -> Iframe)
function attachFormListeners(iframe) {
    if (!iframe) return;
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    const formContainer = document.getElementById('settings-form-container');
    if (!doc || !formContainer) return;

    formContainer.querySelectorAll('[data-bind-info]').forEach(el => {
        el.addEventListener('input', (e) => {
            const field = JSON.parse(e.target.getAttribute('data-bind-info'));
            const value = e.target.value;
            field.value = value;

            if (field.prop) {
                const finalVal = field.type === 'css_range' ? value + field.unit : value;
                doc.documentElement.style.setProperty(field.prop, finalVal);
                currentSiteOverrides.theme[field.prop] = finalVal;
                if (field.type === 'css_range') {
                    const valLbl = document.getElementById(`val-${field.id}`);
                    if (valLbl) valLbl.textContent = finalVal;
                }
                if (field.type === 'css_color') {
                    if (e.target.nextElementSibling) e.target.nextElementSibling.value = finalVal;
                }
            } else {
                const targetEl = doc.querySelector(`[data-edit="${field.bindKey}"]`);
                if (targetEl) {
                    if (field.target === 'href') {
                        targetEl.href = value;
                        currentSiteOverrides.overrides[field.bindKey] = value;
                    } else {
                        targetEl.textContent = value;
                        currentSiteOverrides.overrides[field.bindKey] = value;
                    }
                }
            }
            if (typeof saveLocalDraft === 'function') saveLocalDraft();
        });

        el.addEventListener('change', () => {
            pushEditorHistory(iframe);
            addActivityLog(`Mengubah properti ${el.id}`);
            if (typeof saveLocalDraft === 'function') saveLocalDraft();
        });
    });

    formContainer.querySelectorAll('[data-image-bind]').forEach(input => {
        input.addEventListener('change', async function(e) {
            const file = e.target.files[0];
            if (!file) return;

            const field = JSON.parse(this.getAttribute('data-image-bind'));
            const formData = new FormData();
            formData.append('file', file);

            // Tampilkan loading state jika perlu (bisa ditambahkan efek spinner)
            const prevImg = document.getElementById(`preview-${field.id}`);
            const uploadText = this.closest('.upload-placeholder')?.querySelector('p');
            if (uploadText) uploadText.innerText = 'Mengunggah...';

            try {
                const token = await getSupabaseAccessToken();
                const baseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : (window.location.port === '3000' ? window.location.origin : 'http://localhost:5000');
                const apiUrl = `${baseUrl}/api/upload`;
                const response = await fetch(apiUrl, {
                    method: 'POST',
                    headers: {
                        'Authorization': 'Bearer ' + token
                    },
                    body: formData
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.error || 'Gagal mengunggah file');
                }

                const publicUrl = result.url;
                const targetKey = field.id || field.bindKey;
                const targetEl = doc.querySelector(`[data-edit="${targetKey}"]`);
                if (targetEl) {
                    if (targetEl.tagName.toLowerCase() === 'video') {
                        targetEl.src = publicUrl;
                    } else {
                        targetEl.src = publicUrl;
                        if(targetEl.srcset) targetEl.removeAttribute('srcset');
                    }
                }
                currentSiteOverrides.overrides[targetKey] = publicUrl;
                if (typeof saveLocalDraft === 'function') saveLocalDraft();

                if (prevImg) {
                    prevImg.src = publicUrl;
                    prevImg.classList.remove('hidden');
                    if (prevImg.nextElementSibling) prevImg.nextElementSibling.classList.add('hidden');
                }
                
                if (uploadText) uploadText.innerText = 'Pilih / Upload Gambar';
                pushEditorHistory(iframe);
                addActivityLog(`Upload file baru untuk ${field.label} sukses`);

            } catch (err) {
                alert('Error Upload: ' + err.message);
                if (uploadText) uploadText.innerText = 'Pilih / Upload Gambar';
            }
        });
    });
}

// 5. History Stack (Undo / Redo)
function pushEditorHistory(iframe) {
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    if (!doc) return;

    const currentHTML = "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
    editorHistory = editorHistory.slice(0, editorHistoryIndex + 1);
    editorHistory.push(currentHTML);
    if (editorHistory.length > 30) editorHistory.shift();
    else editorHistoryIndex++;

    updateHistoryButtonsState();
}

function undoEditor() {
    if (editorHistoryIndex > 0) {
        editorHistoryIndex--;
        restoreEditorState();
        addActivityLog("Melakukan Undo perubahan");
    }
}

function redoEditor() {
    if (editorHistoryIndex < editorHistory.length - 1) {
        editorHistoryIndex++;
        restoreEditorState();
        addActivityLog("Melakukan Redo perubahan");
    }
}

function restoreEditorState() {
    const iframe = document.getElementById('live-editor-iframe');
    if (!iframe || !editorHistory[editorHistoryIndex]) return;

    iframe.srcdoc = editorHistory[editorHistoryIndex];
    iframe.onload = () => {
        injectUniversalEditor(iframe);
        parseIframeToSchema(iframe);
        if (currentActiveCategory) openCategory(currentActiveCategory);
    };
    updateHistoryButtonsState();
}

function updateHistoryButtonsState() {
    const btnUndo = document.getElementById('btn-editor-undo');
    const btnRedo = document.getElementById('btn-editor-redo');

    if (btnUndo) btnUndo.disabled = editorHistoryIndex <= 0;
    if (btnRedo) btnRedo.disabled = editorHistoryIndex >= editorHistory.length - 1;
}

function addActivityLog(msg) {
    activityLog.unshift(msg);
    if (activityLog.length > 10) activityLog.pop();
    renderActivityLog();
}

// 6. Universal Editor Script Injection for Live Preview
function injectUniversalEditor(iframe) {
    if (isReadOnly) return;

    const doc = iframe.contentDocument || iframe.contentWindow.document;
    if (!doc) return;

    // Direct inline editable setup
    const magicStyles = `
        [contenteditable="true"] {
            transition: all 0.2s ease !important;
            border-radius: 4px !important;
        }
        [contenteditable="true"]:hover {
            outline: 2px dashed #2563eb !important;
            background-color: rgba(37, 99, 235, 0.08) !important;
            cursor: text !important;
        }
        [contenteditable="true"]:focus {
            outline: 2px solid #2563eb !important;
            background-color: rgba(37, 99, 235, 0.05) !important;
        }
        img.gemini-img-editable {
            transition: all 0.2s ease !important;
        }
        img.gemini-img-editable:hover {
            outline: 3px dashed #10b981 !important;
            cursor: pointer !important;
            opacity: 0.9 !important;
        }
    `;

    let styleEl = doc.getElementById('gemini-builder-style');
    if (!styleEl) {
        styleEl = doc.createElement('style');
        styleEl.id = 'gemini-builder-style';
        doc.head.appendChild(styleEl);
    }
    styleEl.textContent = magicStyles;

    const textElements = doc.querySelectorAll('h1, h2, h3, h4, h5, h6, p, span, a, button, li, td, th, label');
    textElements.forEach(el => {
        if (el.children.length <= 1 || ['H1','H2','H3','P','A','BUTTON'].includes(el.tagName)) {
            el.setAttribute('contenteditable', 'true');
            if (el.tagName === 'A' || el.tagName === 'BUTTON') {
                el.addEventListener('click', (e) => e.preventDefault());
            }
            el.addEventListener('input', () => {
                window.parent.postMessage({ type: 'LOG_ACTIVITY', msg: `Edit teks elemen ${el.tagName.toLowerCase()}` }, '*');
                window.parent.postMessage({ type: 'SYNC_DOM' }, '*');
            });
        }
    });

    doc.querySelectorAll('img').forEach(img => {
        img.classList.add('gemini-img-editable');
        img.title = 'Klik untuk mengganti foto ini';
        img.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            let fileInput = document.getElementById('visual-editor-file-input');
            if (!fileInput) {
                fileInput = document.createElement('input');
                fileInput.id = 'visual-editor-file-input';
                fileInput.type = 'file';
                fileInput.accept = 'image/*';
                fileInput.style.display = 'none';
                document.body.appendChild(fileInput);
            }

            fileInput.onchange = async () => {
                const file = fileInput.files[0];
                if (!file) return;

                if (file.size > 5 * 1024 * 1024) {
                    alert('Ukuran gambar maksimal 5MB.');
                    fileInput.value = '';
                    return;
                }

                const prevSrc = img.src;
                img.src = URL.createObjectURL(file);
                addActivityLog(`Mengunggah gambar baru (${file.name})...`);

                try {
                    const formData = new FormData();
                    formData.append('image', file);

                    const token = await getSupabaseAccessToken();
                    const baseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : (window.location.port === '3000' ? window.location.origin : 'http://localhost:5000');
                    const headers = {};
                    if (token) headers['Authorization'] = 'Bearer ' + token;

                    const res = await fetch(`${baseUrl}/api/upload`, {
                        method: 'POST',
                        headers: headers,
                        body: formData
                    });

                    const data = await res.json();
                    if (!res.ok || !data.url) {
                        throw new Error(data.error || 'Gagal mengunggah foto');
                    }

                    img.src = data.url;
                    addActivityLog(`Foto berhasil diperbarui (${file.name})`);
                    parseIframeToSchema(iframe);
                    pushEditorHistory(iframe);
                } catch(err) {
                    console.error('Image upload error:', err);
                    alert('Gagal mengunggah gambar: ' + err.message);
                    img.src = prevSrc;
                } finally {
                    fileInput.value = '';
                }
            };

            fileInput.click();
        });
    });

    parseIframeToSchema(iframe);
    pushEditorHistory(iframe);
}

function handleIframeMessage(event) {
    if (!event.data || typeof event.data !== 'object') return;

    // [SECURITY GUARD 1] Verifikasi bahwa sumber pesan hanya berasal dari iframe editor kita
    const iframe = document.getElementById('live-editor-iframe');
    if (!iframe || !iframe.contentWindow || event.source !== iframe.contentWindow) {
        return;
    }

    // [SECURITY GUARD 2] Whitelist tipe event yang sah
    const ALLOWED_TYPES = ['LOG_ACTIVITY', 'SYNC_DOM', 'EXPORT_RESULT'];
    if (!ALLOWED_TYPES.includes(event.data.type)) {
        console.warn('[Security Guard] Mengabaikan event postMessage tak dikenal:', event.data.type);
        return;
    }

    if (event.data.type === 'LOG_ACTIVITY' && typeof event.data.msg === 'string') {
        // Escape teks pesan sebelum dirender ke activity log UI
        const cleanMsg = event.data.msg.replace(/</g, '&lt;').replace(/>/g, '&gt;').slice(0, 150);
        addActivityLog(cleanMsg);
    }

    if (event.data.type === 'SYNC_DOM') {
        parseIframeToSchema(iframe);
        pushEditorHistory(iframe);
        if (typeof currentViewMode !== 'undefined' && currentViewMode === 'code') {
            refreshCodeFromIframe();
        }
        if (typeof saveLocalDraft === 'function') {
            saveLocalDraft();
        }
    }

    if (event.data.type === 'EXPORT_RESULT' && typeof event.data.html === 'string') {
        processSubmission(event.data.html);
    }
}

// Attach UI Listeners for Editor Back & Undo/Redo & Hotkeys
document.addEventListener('DOMContentLoaded', () => {
    const btnBack = document.getElementById('btn-editor-back');
    if (btnBack) btnBack.addEventListener('click', closeSettingsView);

    const btnUndo = document.getElementById('btn-editor-undo');
    if (btnUndo) btnUndo.addEventListener('click', undoEditor);

    const btnRedo = document.getElementById('btn-editor-redo');
    if (btnRedo) btnRedo.addEventListener('click', redoEditor);

    // Global hotkey listener: DO NOT hijack Ctrl+Z / Ctrl+Y when typing in input or textarea!
    document.addEventListener('keydown', (e) => {
        const active = document.activeElement;
        const isInputField = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);

        // Visual Builder history only triggers when NOT inside input or textarea
        if (!isInputField && (e.ctrlKey || e.metaKey)) {
            if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); undoEditor(); }
            if (e.key === 'y' || e.key === 'Y') { e.preventDefault(); redoEditor(); }
        }

        // Global shortcuts for Code Editor when on editor tab in code mode
        if (e.ctrlKey || e.metaKey) {
            const keyLower = e.key.toLowerCase();
            const editorTab = document.getElementById('tab-editor');
            const isEditorActive = editorTab && editorTab.classList.contains('active');

            if (isEditorActive && typeof currentViewMode !== 'undefined' && currentViewMode === 'code') {
                if (keyLower === 'f') {
                    e.preventDefault();
                    toggleCodeSearch(true);
                } else if (keyLower === 'h') {
                    e.preventDefault();
                    toggleCodeReplaceRow(true);
                } else if (keyLower === 'g') {
                    e.preventDefault();
                    promptGoToLine();
                } else if (keyLower === 's') {
                    e.preventDefault();
                    applyCodeToPreview(true);
                }
            }
        }
    });

    // ==========================================
    // PROGRAMMER KEYBOARD SHORTCUTS & TEXTAREA ENGINE
    // ==========================================
    const codeTextarea = document.getElementById('code-editor-textarea');
    if (codeTextarea) {
        // Sync scroll between textarea and line numbers gutter
        codeTextarea.addEventListener('scroll', () => {
            const gutter = document.getElementById('code-edit-gutter');
            if (gutter) gutter.scrollTop = codeTextarea.scrollTop;
        });

        // Dynamic footer cursor position
        codeTextarea.addEventListener('keyup', updateCodeFooterStatus);
        codeTextarea.addEventListener('click', updateCodeFooterStatus);
        codeTextarea.addEventListener('select', updateCodeFooterStatus);

        codeTextarea.addEventListener('input', () => {
            if (typeof codeUndoManager !== 'undefined') {
                codeUndoManager.pushState(codeTextarea.value);
            }
            updateCodeLineNumbersGutter();
            updateCodeFooterStatus();
            if (typeof saveLocalDraft === 'function') {
                saveLocalDraft(codeTextarea.value);
            }
        });

        codeTextarea.addEventListener('keydown', (e) => {
            const start = codeTextarea.selectionStart;
            const end = codeTextarea.selectionEnd;
            const val = codeTextarea.value;

            // 1. UNDO: Ctrl+Z (Cmd+Z)
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                codeUndoManager.undo();
                return;
            }

            // 2. REDO: Ctrl+Y or Ctrl+Shift+Z
            if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
                ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')) {
                e.preventDefault();
                codeUndoManager.redo();
                return;
            }

            // 3. APPLY / SAVE: Ctrl+S
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                applyCodeToPreview(true);
                return;
            }

            // 4. FIND: Ctrl+F
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
                e.preventDefault();
                toggleCodeSearch(true);
                return;
            }

            // 5. REPLACE: Ctrl+H
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
                e.preventDefault();
                toggleCodeReplaceRow(true);
                return;
            }

            // 6. GO TO LINE: Ctrl+G
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
                e.preventDefault();
                promptGoToLine();
                return;
            }

            // 7. DUPLICATE LINE: Shift+Alt+Down or Ctrl+Shift+D
            if ((e.shiftKey && e.altKey && e.key === 'ArrowDown') ||
                ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd')) {
                e.preventDefault();
                const lineStart = val.lastIndexOf('\n', start - 1) + 1;
                let lineEnd = val.indexOf('\n', end);
                if (lineEnd === -1) lineEnd = val.length;

                const selectedBlock = val.substring(lineStart, lineEnd);
                const newVal = val.substring(0, lineEnd) + '\n' + selectedBlock + val.substring(lineEnd);
                const offset = selectedBlock.length + 1;

                codeUndoManager.pushState(newVal, start + offset, end + offset, codeTextarea.scrollTop, true);
                codeTextarea.value = newVal;
                codeTextarea.setSelectionRange(start + offset, end + offset);
                updateCodeLineNumbersGutter();
                updateCodeFooterStatus();
                if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);
                return;
            }

            // 8. MOVE LINE UP / DOWN: Alt+Up / Alt+Down
            if (e.altKey && !e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                e.preventDefault();
                const lines = val.split('\n');
                const curLineIdx = val.substring(0, start).split('\n').length - 1;

                if (e.key === 'ArrowUp' && curLineIdx > 0) {
                    const temp = lines[curLineIdx];
                    lines[curLineIdx] = lines[curLineIdx - 1];
                    lines[curLineIdx - 1] = temp;
                    const newVal = lines.join('\n');

                    let newPos = 0;
                    for (let i = 0; i < curLineIdx - 1; i++) newPos += lines[i].length + 1;
                    const colOffset = start - (val.lastIndexOf('\n', start - 1) + 1);
                    newPos += Math.min(colOffset, lines[curLineIdx - 1].length);

                    codeUndoManager.pushState(newVal, newPos, newPos, codeTextarea.scrollTop, true);
                    codeTextarea.value = newVal;
                    codeTextarea.setSelectionRange(newPos, newPos);
                    updateCodeLineNumbersGutter();
                    updateCodeFooterStatus();
                    if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);
                } else if (e.key === 'ArrowDown' && curLineIdx < lines.length - 1) {
                    const temp = lines[curLineIdx];
                    lines[curLineIdx] = lines[curLineIdx + 1];
                    lines[curLineIdx + 1] = temp;
                    const newVal = lines.join('\n');

                    let newPos = 0;
                    for (let i = 0; i <= curLineIdx; i++) newPos += lines[i].length + 1;
                    const colOffset = start - (val.lastIndexOf('\n', start - 1) + 1);
                    newPos += Math.min(colOffset, lines[curLineIdx + 1].length);

                    codeUndoManager.pushState(newVal, newPos, newPos, codeTextarea.scrollTop, true);
                    codeTextarea.value = newVal;
                    codeTextarea.setSelectionRange(newPos, newPos);
                    updateCodeLineNumbersGutter();
                    updateCodeFooterStatus();
                    if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);
                }
                return;
            }

            // 9. DELETE LINE: Ctrl+Shift+K
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                const lineStart = val.lastIndexOf('\n', start - 1) + 1;
                let lineEnd = val.indexOf('\n', end);
                const deleteEnd = lineEnd === -1 ? val.length : lineEnd + 1;
                const newVal = val.substring(0, lineStart) + val.substring(deleteEnd);

                codeUndoManager.pushState(newVal, lineStart, lineStart, codeTextarea.scrollTop, true);
                codeTextarea.value = newVal;
                codeTextarea.setSelectionRange(lineStart, lineStart);
                updateCodeLineNumbersGutter();
                updateCodeFooterStatus();
                if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);
                return;
            }

            // 10. TOGGLE HTML COMMENT: Ctrl+/ (Cmd+/)
            if ((e.ctrlKey || e.metaKey) && e.key === '/') {
                e.preventDefault();
                let lineStart = val.lastIndexOf('\n', start - 1) + 1;
                let lineEnd = val.indexOf('\n', end);
                if (lineEnd === -1) lineEnd = val.length;

                const targetBlock = val.substring(lineStart, lineEnd);
                const trimmed = targetBlock.trim();
                let newBlock = '';

                if (trimmed.startsWith('<!--') && trimmed.endsWith('-->')) {
                    // Uncomment
                    newBlock = targetBlock.replace('<!--', '').replace('-->', '');
                    if (newBlock.startsWith(' ') && newBlock.endsWith(' ')) {
                        newBlock = newBlock.substring(1, newBlock.length - 1);
                    }
                } else {
                    // Comment
                    newBlock = `<!-- ${targetBlock} -->`;
                }

                const newVal = val.substring(0, lineStart) + newBlock + val.substring(lineEnd);
                const newStart = lineStart;
                const newEnd = lineStart + newBlock.length;

                codeUndoManager.pushState(newVal, newStart, newEnd, codeTextarea.scrollTop, true);
                codeTextarea.value = newVal;
                codeTextarea.setSelectionRange(newStart, newEnd);
                updateCodeLineNumbersGutter();
                updateCodeFooterStatus();
                if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);
                return;
            }

            // 11. TAB / SHIFT+TAB (Multi-line and single-line indent/outdent)
            if (e.key === 'Tab') {
                e.preventDefault();
                if (!e.shiftKey) {
                    if (start === end) {
                        // Insert 2 spaces
                        const newVal = val.substring(0, start) + '  ' + val.substring(end);
                        codeUndoManager.pushState(newVal, start + 2, start + 2, codeTextarea.scrollTop, true);
                        codeTextarea.value = newVal;
                        codeTextarea.setSelectionRange(start + 2, start + 2);
                    } else {
                        // Multi-line indent
                        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
                        let lineEnd = val.indexOf('\n', end);
                        if (lineEnd === -1) lineEnd = val.length;

                        const block = val.substring(lineStart, lineEnd);
                        const lines = block.split('\n');
                        const indented = lines.map(l => '  ' + l).join('\n');
                        const newVal = val.substring(0, lineStart) + indented + val.substring(lineEnd);
                        const addedChars = lines.length * 2;

                        codeUndoManager.pushState(newVal, start + 2, end + addedChars, codeTextarea.scrollTop, true);
                        codeTextarea.value = newVal;
                        codeTextarea.setSelectionRange(start + 2, end + addedChars);
                    }
                } else {
                    // Shift+Tab: Outdent
                    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
                    let lineEnd = val.indexOf('\n', end);
                    if (lineEnd === -1) lineEnd = val.length;

                    const block = val.substring(lineStart, lineEnd);
                    const lines = block.split('\n');
                    let removedFirst = 0;
                    let totalRemoved = 0;

                    const outdented = lines.map((l, idx) => {
                        let rem = 0;
                        if (l.startsWith('  ')) rem = 2;
                        else if (l.startsWith(' ') || l.startsWith('\t')) rem = 1;
                        if (idx === 0) removedFirst = rem;
                        totalRemoved += rem;
                        return l.substring(rem);
                    }).join('\n');

                    const newVal = val.substring(0, lineStart) + outdented + val.substring(lineEnd);
                    const newStart = Math.max(lineStart, start - removedFirst);
                    const newEnd = Math.max(newStart, end - totalRemoved);

                    codeUndoManager.pushState(newVal, newStart, newEnd, codeTextarea.scrollTop, true);
                    codeTextarea.value = newVal;
                    codeTextarea.setSelectionRange(newStart, newEnd);
                }

                updateCodeLineNumbersGutter();
                updateCodeFooterStatus();
                if (typeof saveLocalDraft === 'function') saveLocalDraft(codeTextarea.value);
                return;
            }

            // 12. AUTO-CLOSING PAIRS & SELECTION WRAPPING
            const pairMap = { '"': '"', "'": "'", '(': ')', '[': ']', '{': '}', '<': '>' };
            if (pairMap[e.key]) {
                if (start !== end) {
                    // Wrap selection!
                    e.preventDefault();
                    const openChar = e.key;
                    const closeChar = pairMap[e.key];
                    const selectedText = val.substring(start, end);
                    const newVal = val.substring(0, start) + openChar + selectedText + closeChar + val.substring(end);

                    codeUndoManager.pushState(newVal, start + 1, end + 1, codeTextarea.scrollTop, true);
                    codeTextarea.value = newVal;
                    codeTextarea.setSelectionRange(start + 1, end + 1);
                    updateCodeFooterStatus();
                    if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);
                    return;
                } else {
                    // Step over closing quote if next char matches
                    if ((e.key === '"' || e.key === "'") && val[start] === e.key) {
                        e.preventDefault();
                        codeTextarea.setSelectionRange(start + 1, start + 1);
                        return;
                    }

                    // Auto-insert pair for quotes and brackets
                    e.preventDefault();
                    const openChar = e.key;
                    const closeChar = pairMap[e.key];
                    const newVal = val.substring(0, start) + openChar + closeChar + val.substring(end);

                    codeUndoManager.pushState(newVal, start + 1, start + 1, codeTextarea.scrollTop, true);
                    codeTextarea.value = newVal;
                    codeTextarea.setSelectionRange(start + 1, start + 1);
                    updateCodeFooterStatus();
                    if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);
                    return;
                }
            }

            // 13. BACKSPACE PAIR HANDLING
            if (e.key === 'Backspace' && start === end && start > 0) {
                const prevChar = val[start - 1];
                const nextChar = val[start];
                if ((prevChar === '"' && nextChar === '"') ||
                    (prevChar === "'" && nextChar === "'") ||
                    (prevChar === '(' && nextChar === ')') ||
                    (prevChar === '[' && nextChar === ']') ||
                    (prevChar === '{' && nextChar === '}') ||
                    (prevChar === '<' && nextChar === '>')) {
                    e.preventDefault();
                    const newVal = val.substring(0, start - 1) + val.substring(start + 1);
                    codeUndoManager.pushState(newVal, start - 1, start - 1, codeTextarea.scrollTop, true);
                    codeTextarea.value = newVal;
                    codeTextarea.setSelectionRange(start - 1, start - 1);
                    updateCodeLineNumbersGutter();
                    updateCodeFooterStatus();
                    if (typeof saveLocalDraft === 'function') saveLocalDraft(newVal);
                    return;
                }
            }
        });
    }

    // Code Search Input Listeners (Realtime search, Enter next, Shift+Enter prev, Esc close)
    const searchInput = document.getElementById('code-search-input');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            performCodeSearch(e.target.value);
        });
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                navigateCodeSearch(e.shiftKey ? -1 : 1);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                toggleCodeSearch(false);
            }
        });
    }

    // Code Replace Input Listeners
    const replaceInput = document.getElementById('code-replace-input');
    if (replaceInput) {
        replaceInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if ((e.ctrlKey || e.metaKey) && e.altKey) {
                    executeCodeReplace(true); // Replace all
                } else {
                    executeCodeReplace(false); // Single replace
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                toggleCodeSearch(false);
            }
        });
    }
});

function submitForApproval() {
    if (isReadOnly) return;
    
    // Set loading state on button
    const btn = document.getElementById('btn-submit-approval');
    if (btn) {
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Menyimpan...';
        btn.disabled = true;
    }

    const iframe = document.getElementById('live-editor-iframe');
    if (iframe && iframe.contentDocument) {
        // Clone the document to remove editor injects
        const clonedDoc = iframe.contentDocument.documentElement.cloneNode(true);
        clonedDoc.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
        clonedDoc.querySelectorAll('.gemini-img-editable').forEach(img => img.classList.remove('gemini-img-editable'));
        const styleEl = clonedDoc.querySelector('#gemini-builder-style');
        if (styleEl) styleEl.remove();
        
        const exportedHtml = "<!DOCTYPE html>\n" + clonedDoc.outerHTML;
        processSubmission(exportedHtml);
    } else {
        processSubmission("HTML Error");
    }
}

async function processSubmission(exportedHtml) {
    if (!currentProject || !currentProject.id) return;

    const iframe = document.getElementById('live-editor-iframe');
    const projectId = currentProject.id;
    const localDraftKey = 'htws_local_draft_' + projectId;
    const localOverridesKey = 'htws_local_overrides_' + projectId;

    // SYNC TO BACKEND API (Delta Overrides Engine -> Instant Self-Service Publish vs Legacy HTML -> Admin Review)
    let serverSuccess = false;
    let publishedStatus = currentProject.status;
    try {
        const token = await getSupabaseAccessToken();
        const baseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : (window.location.port === '3000' ? window.location.origin : 'http://localhost:5000');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = 'Bearer ' + token;

        if (currentProject.isLegacyDetached) {
            const res = await fetch(`${baseUrl}/api/projects/${currentProject.id}/html`, {
                method: 'PUT',
                headers: headers,
                body: JSON.stringify({ customHtml: exportedHtml, status: 'pending_review' })
            });
            if (res.ok) {
                serverSuccess = true;
                publishedStatus = 'pending_review';
            }
        } else {
            if (iframe) {
                const extracted = extractSiteOverridesFromIframe(iframe);
                if (extracted) {
                    currentSiteOverrides.overrides = Object.assign({}, currentSiteOverrides.overrides, extracted.overrides);
                    currentSiteOverrides.theme = Object.assign({}, currentSiteOverrides.theme, extracted.theme);
                    currentSiteOverrides.hidden_sections = extracted.hidden_sections || [];
                }
            }

            const res = await fetch(`${baseUrl}/api/projects/${currentProject.id}/overrides`, {
                method: 'PUT',
                headers: headers,
                body: JSON.stringify({
                    site_overrides: currentSiteOverrides,
                    commit_note: 'Publikasi mandiri oleh pemilik usaha via Visual Editor',
                    status: 'approved_for_deploy'
                })
            });

            const resData = await res.json();
            if (res.ok && resData.success) {
                serverSuccess = true;
                currentProject.siteOverrides = currentSiteOverrides;
                if (resData.project && resData.project.status) {
                    publishedStatus = resData.project.status;
                    currentProject.status = publishedStatus;
                } else {
                    publishedStatus = 'approved_for_deploy';
                    currentProject.status = publishedStatus;
                }
                if (resData.project && resData.project.custom_html) {
                    currentProject.customHtml = resData.project.custom_html;
                }
            } else {
                console.warn('Overrides submit warning:', resData.error);
            }
        }
    } catch(e) {
        console.error('API submission error:', e);
    }

    if (serverSuccess) {
        if (currentProject.isLegacyDetached) {
            currentProject.pendingUpdate = {
                status: 'pending_review',
                submittedAt: new Date().toISOString(),
                submittedBy: currentProject.customerUsername || currentProject.owner_email || 'Customer',
                content: currentSiteOverrides,
                rawExportedHtml: exportedHtml,
                note: 'Perubahan HTML legacy menunggu peninjauan Admin.'
            };
        } else {
            currentProject.pendingUpdate = null;
        }

        const projects = window.loadCustomerProjects ? window.loadCustomerProjects() : JSON.parse(localStorage.getItem('htws_customer_projects_v1')||'[]');
        const idx = projects.findIndex(p => p.id === currentProject.id);
        if (idx > -1) {
            projects[idx] = currentProject;
            if(window.saveCustomerProjects) window.saveCustomerProjects(projects);
            else localStorage.setItem('htws_customer_projects_v1', JSON.stringify(projects));
        }

        localStorage.setItem(localDraftKey + '_synced', 'true');
        localStorage.setItem(localOverridesKey + '_synced', 'true');
        if (currentProject.isLegacyDetached) {
            alert('Perubahan proyek legacy telah disimpan dan diajukan untuk peninjauan keamanan Admin.');
        } else {
            alert('Perubahan website Anda berhasil disimpan dan otomatis masuk antrean publikasi ke domain!');
        }
        window.location.reload();
    } else {
        alert('Gagal menyimpan perubahan ke server. Silakan coba kembali.');
        const btn = document.getElementById('btn-submit-approval');
        if (btn) {
            btn.innerHTML = '<i class="fa-solid fa-bolt"></i> Simpan & Publikasikan';
            btn.disabled = false;
        }
    }
}

async function loadAndRenderRevisions(projectId) {
    const historyContainer = document.getElementById('update-history-list');
    if (!historyContainer || !projectId) return;

    try {
        const token = await getSupabaseAccessToken();
        const baseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : (window.location.port === '3000' ? window.location.origin : 'http://localhost:5000');
        const headers = {};
        if (token) headers['Authorization'] = 'Bearer ' + token;

        const res = await fetch(`${baseUrl}/api/projects/${projectId}/revisions`, { headers });
        if (!res.ok) return;
        const revisions = await res.json();
        
        if (Array.isArray(revisions) && revisions.length > 0) {
            historyContainer.innerHTML = revisions.map((rev, index) => {
                const dateStr = new Date(rev.created_at).toLocaleString('id-ID');
                const isLatest = index === 0;
                return `
                    <div class="p-4 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center hover:bg-slate-100/80 transition">
                        <div>
                            <div class="flex items-center gap-2 mb-1">
                                <span class="px-2 py-0.5 rounded text-[10px] font-bold ${isLatest ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">
                                    ${isLatest ? 'Versi Aktif (Live)' : `Revisi #${revisions.length - index}`}
                                </span>
                                <span class="text-xs text-slate-400">• ${dateStr}</span>
                            </div>
                            <p class="font-bold text-slate-800 text-sm">${escapeHtml(rev.commit_note || 'Update kustomisasi')}</p>
                            <p class="text-xs text-slate-500 mt-0.5">Template: ${escapeHtml(rev.template_id)} (v${rev.template_version || 1}) • Oleh: ${escapeHtml(rev.created_by)}</p>
                        </div>
                        <div>
                            ${!isLatest ? `
                                <button type="button" onclick="rollbackToRevision('${rev.id}')" class="px-3 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border border-brand-200">
                                    <i class="fa-solid fa-rotate-left"></i> Rollback
                                </button>
                            ` : `
                                <i class="fa-solid fa-circle-check text-emerald-500 text-xl" title="Versi Sedang Berjalan"></i>
                            `}
                        </div>
                    </div>
                `;
            }).join('');
        }
    } catch (e) {
        console.warn('Gagal memuat histori revisi:', e);
    }
}

window.rollbackToRevision = async function(revisionId) {
    if (!currentProject || !currentProject.id) return;
    if (!confirm('Apakah Anda yakin ingin mengembalikan website ke revisi ini? Perubahan saat ini akan digantikan oleh versi yang dipilih.')) {
        return;
    }

    try {
        const token = await getSupabaseAccessToken();
        const baseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : (window.location.port === '3000' ? window.location.origin : 'http://localhost:5000');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = 'Bearer ' + token;

        const res = await fetch(`${baseUrl}/api/projects/${currentProject.id}/revisions/${revisionId}/rollback`, {
            method: 'POST',
            headers: headers
        });

        const data = await res.json();
        if (res.ok && data.success) {
            alert('Website berhasil di-rollback ke versi yang dipilih!');
            const localOverridesKey = 'htws_local_overrides_' + currentProject.id;
            localStorage.removeItem(localOverridesKey);
            window.location.reload();
        } else {
            alert('Gagal rollback: ' + (data.error || 'Terjadi kesalahan'));
        }
    } catch (err) {
        console.error('Error saat rollback:', err);
        alert('Gagal rollback: ' + err.message);
    }
};

function renderStatusHistory() {
    const statusContainer = document.getElementById('current-update-status');
    const historyContainer = document.getElementById('update-history-list');
    
    if (statusContainer) {
        if (currentProject.pendingUpdate) {
            let badge = '';
            if (currentProject.pendingUpdate.status === 'pending_review') {
                badge = '<span class="px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-bold">Menunggu Review Admin</span>';
            } else if (currentProject.pendingUpdate.status === 'rejected') {
                badge = '<span class="px-3 py-1 bg-red-100 text-red-800 rounded-full text-xs font-bold">Ditolak</span>';
            }
            
            statusContainer.innerHTML = `
                <div class="flex justify-between items-center">
                    <div>
                        <p class="text-sm text-slate-500 mb-1">Dikirim pada: ${new Date(currentProject.pendingUpdate.submittedAt).toLocaleString('id-ID')}</p>
                        <p class="font-bold text-slate-800">${escapeHtml(currentProject.pendingUpdate.note)}</p>
                        ${currentProject.pendingUpdate.rejectionReason ? '<p class="text-sm text-red-600 mt-2 bg-red-50 p-2 rounded">Alasan: ' + escapeHtml(currentProject.pendingUpdate.rejectionReason) + '</p>' : ''}
                    </div>
                    <div>${badge}</div>
                </div>
            `;
        } else {
            statusContainer.innerHTML = '<p class="text-slate-500 text-sm">Tidak ada pembaruan draf yang aktif saat ini.</p>';
        }
    }

    if (currentProject && currentProject.id) {
        loadAndRenderRevisions(currentProject.id);
    } else if (historyContainer) {
        historyContainer.innerHTML = '<p class="text-slate-500 text-sm">Belum ada riwayat update yang tersimpan.</p>';
    }
}

// Sidebar Navigation
function navDash(tabId) {
    document.querySelectorAll('.dash-section').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(tabId);
    if(target) target.classList.add('active');

    document.querySelectorAll('.dash-nav-link').forEach(el => {
        el.classList.remove('text-brand-600', 'bg-brand-50');
        el.classList.add('text-slate-600', 'hover:bg-slate-50', 'hover:text-slate-900');
        
        if(el.dataset.target === tabId) {
            el.classList.add('text-brand-600', 'bg-brand-50');
            el.classList.remove('text-slate-600', 'hover:bg-slate-50', 'hover:text-slate-900');
        }
    });

    if (window.innerWidth < 768) {
        document.getElementById('dash-sidebar').classList.add('-translate-x-full');
        document.getElementById('dash-mobile-overlay').classList.add('hidden');
    }

    // Toggle Desktop Right Panel
    if (tabId === 'dash-edit' || tabId === 'dash-products') {
        document.getElementById('left-content-area').classList.add('lg:w-1/2');
        document.getElementById('right-preview-panel').classList.remove('hidden');
        document.getElementById('right-preview-panel').classList.add('flex');
    } else {
        document.getElementById('left-content-area').classList.remove('lg:w-1/2');
        document.getElementById('right-preview-panel').classList.add('hidden');
        document.getElementById('right-preview-panel').classList.remove('flex');
    }
}

function toggleDashSidebar() {
    const sidebar = document.getElementById('dash-sidebar');
    const overlay = document.getElementById('dash-mobile-overlay');
    sidebar.classList.toggle('-translate-x-full');
    overlay.classList.toggle('hidden');
}

// Fullscreen Access Denied handling
function showAccessDenied() {
    const overlay = document.getElementById('status-overlay');
    const content = document.getElementById('status-overlay-content');
    overlay.classList.remove('hidden');
    content.innerHTML = `
        <i class="fa-solid fa-lock text-6xl text-red-500 mb-5"></i>
        <h2 class="text-2xl font-black text-slate-900 mb-3">Akses Ditolak</h2>
        <p class="text-slate-600 mb-6">Dashboard hanya tersedia untuk customer aktif.</p>
        <button onclick="window.location.href='index.html'" class="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold py-3 rounded-xl transition-colors">Kembali ke Beranda</button>
    `;
}

function showPendingPaymentScreen(order) {
    const qrisUrl = (currentProject && (currentProject.payment_invoice_url || currentProject.liveContent?.qrImageUrl)) || (order && order.qrImageUrl);
    const orderId = (currentProject && (currentProject.payment_external_id || currentProject.id)) || (order && order.id) || '-';
    const totalAmount = (currentProject && currentProject.liveContent?.amount) || (order && order.total) || 1450000;
    const formattedTotal = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(totalAmount);

    document.getElementById('mobile-backdrop').style.display = 'none';
    const aside = document.querySelector('aside');
    if (aside) aside.style.display = 'none';

    let actionContent = '';
    if (qrisUrl) {
        actionContent = `
            <div class="my-5 p-4 bg-slate-900 border border-slate-800 rounded-2xl text-white text-center space-y-3">
                <div class="inline-block bg-white p-3 rounded-xl shadow-lg border-2 border-slate-700">
                    <img src="${qrisUrl}" alt="QRIS Dinamis" class="w-48 h-48 object-contain mx-auto rounded-lg">
                    <div class="mt-2 text-slate-900 font-black text-[9px] tracking-wider uppercase">
                        <span class="bg-[#e42313] text-white px-1.5 py-0.2 rounded font-black">QRIS</span> NASIONAL
                    </div>
                </div>
                <p class="text-xs text-slate-300">Pindai dengan GoPay, BCA, Livin' Mandiri, BRImo, DANA, OVO, ShopeePay</p>
                <div class="flex gap-2 justify-center pt-1">
                    <button type="button" onclick="checkDashboardQrisStatus('${orderId}')" class="px-5 py-2.5 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-1.5 mx-auto">
                        <i class="fa-solid fa-rotate-right"></i> Cek Status Pembayaran
                    </button>
                </div>
            </div>
        `;
    } else {
        const statusText = order && order.status === 'payment_review' 
            ? "Pembayaran Anda sedang dalam proses peninjauan Admin." 
            : "Menunggu penyelesaian pembayaran tagihan.";
        actionContent = `
            <p class="text-slate-500 mb-6">${statusText}</p>
            <button onclick="window.location.href='index.html'" class="mt-2 px-6 py-2.5 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 transition">Kembali ke Checkout</button>
        `;
    }

    document.querySelector('main').innerHTML = `
        <div class="min-h-screen flex items-center justify-center bg-slate-50 p-6">
            <div class="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center border border-slate-200 fade-in">
                <div class="w-16 h-16 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl shadow-sm">
                    <i class="fa-solid fa-clock"></i>
                </div>
                <h2 class="text-2xl font-black text-slate-900 mb-1">Menunggu Pembayaran</h2>
                <p class="text-xs text-slate-500 mb-4">Selesaikan pembayaran untuk mengaktifkan provisioning website otomatis.</p>
                
                <div class="bg-slate-50 p-4 rounded-xl border border-slate-100 text-left space-y-2 mb-4">
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-slate-500 font-bold">Nomor Invoice:</span>
                        <span class="font-mono font-black text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">${orderId}</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-slate-500 font-bold">Total Tagihan:</span>
                        <span class="font-black text-sm text-brand-600">${formattedTotal}</span>
                    </div>
                </div>

                ${actionContent}

                <button onclick="handleLogout()" class="block w-full text-center mt-4 text-xs font-bold text-slate-400 hover:text-slate-700 transition">Logout Akun</button>
            </div>
        </div>
    `;
}

window.checkDashboardQrisStatus = async function(orderId) {
    try {
        const baseUrl = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : '') || `${window.location.protocol}//${window.location.hostname}:5000`;
        const res = await fetch(`${baseUrl}/api/payment/status/${orderId}`);
        if (!res.ok) throw new Error('Gagal memeriksa status');
        const data = await res.json();
        if (data.is_paid) {
            alert('🎉 Pembayaran telah terverifikasi lunas! Membuka dashboard...');
            window.location.reload();
        } else {
            alert('Status saat ini: Belum terbayar (Pending). Silakan scan QRIS untuk menyelesaikan.');
        }
    } catch (err) {
        alert('Gagal cek status: ' + err.message);
    }
};

function dashToast(msg, type='success') {
    alert(msg); // Simplified for MVP
}

window.toggleMobilePreview = function() {
    const panel = document.getElementById('preview-panel');
    const overlay = document.getElementById('preview-overlay');
    
    if (panel.classList.contains('translate-y-full')) {
        // Open
        panel.classList.remove('translate-y-full');
        overlay.classList.remove('hidden');
        setTimeout(() => overlay.classList.remove('opacity-0'), 10);
    } else {
        // Close
        panel.classList.add('translate-y-full');
        overlay.classList.add('opacity-0');
        setTimeout(() => overlay.classList.add('hidden'), 300);
    }
}

function computeProjectExpiryDate(p) {
    if (p && p.expiresAt) {
        const parsed = new Date(p.expiresAt);
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    const base = (p && p.createdAt) ? new Date(p.createdAt) : new Date();
    const safeBase = Number.isNaN(base.getTime()) ? new Date() : new Date(base.getTime());
    const yrs = Math.max(1, Number((p && p.durationYears) || 1));
    safeBase.setFullYear(safeBase.getFullYear() + yrs);
    return safeBase;
}

function calculateClientRenewalEstimate(domainName, years) {
    const d = String(domainName || '').toLowerCase();
    let domainPrice = 150000;
    if (d.endsWith('.co.id')) domainPrice = 300000;
    else if (d.endsWith('.my.id')) domainPrice = 50000;
    else if (d.endsWith('.id')) domainPrice = 250000;
    const yrs = [1, 2, 3].includes(Number(years)) ? Number(years) : 1;
    const recurringPerYear = 1000000 + domainPrice;
    const discounts = { 1: 0, 2: 150000, 3: 300000 };
    return (recurringPerYear * yrs) - (discounts[yrs] || 0);
}

function showEmptyProjectsScreen(email) {
    const backdrop = document.getElementById('mobile-backdrop');
    if (backdrop) backdrop.style.display = 'none';
    const aside = document.querySelector('aside');
    if (aside) aside.style.display = 'none';
    const mainEl = document.querySelector('main');
    if (!mainEl) return;

    mainEl.innerHTML = `
        <div class="min-h-screen flex items-center justify-center bg-slate-50 p-6">
            <div class="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center border border-slate-200 fade-in">
                <div class="w-16 h-16 bg-brand-50 text-brand-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl border border-brand-100">
                    <i class="fa-solid fa-globe"></i>
                </div>
                <h2 class="text-2xl font-black text-slate-900 mb-2">Belum Ada Website Aktif</h2>
                <p class="text-xs text-slate-500 mb-5 leading-relaxed">
                    Akun <strong>${escapeHtml(email || '')}</strong> belum memiliki pesanan website terdaftar. Pilih template usaha dan domain Anda untuk memulai dalam hitungan menit.
                </p>
                <button onclick="window.location.href='index.html'" class="w-full py-3 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-bold text-sm transition shadow-sm">
                    Buat Website Usaha Sekarang
                </button>
                <button onclick="handleLogout()" class="block w-full text-center mt-4 text-xs font-bold text-slate-400 hover:text-slate-700 transition">
                    Logout Akun
                </button>
            </div>
        </div>
    `;
}

function showSuspendedScreen() {
    const backdrop = document.getElementById('mobile-backdrop');
    if (backdrop) backdrop.style.display = 'none';
    const aside = document.querySelector('aside');
    if (aside) aside.style.display = 'none';
    const mainEl = document.querySelector('main');
    if (!mainEl) return;

    const domainStr = escapeHtml((currentProject && (currentProject.fullDomain || currentProject.domain)) || '-');
    const projId = escapeHtml(String((currentProject && currentProject.id) || ''));
    mainEl.innerHTML = `
        <div class="min-h-screen flex items-center justify-center bg-slate-50 p-6">
            <div class="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center border border-red-200 fade-in">
                <div class="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl border border-red-100">
                    <i class="fa-solid fa-ban"></i>
                </div>
                <h2 class="text-2xl font-black text-slate-900 mb-2">Layanan Website Ditangguhkan</h2>
                <p class="text-xs text-slate-600 mb-5 leading-relaxed">
                    Layanan untuk domain <strong>${domainStr}</strong> sedang tidak aktif karena masa langganan berakhir atau pembayaran dibatalkan. Anda dapat mengaktifkan kembali layanan kapan saja.
                </p>
                ${projId ? `
                <button onclick="openRenewalQrisModal('${projId}', 1)" class="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm transition shadow-sm mb-2.5">
                    <i class="fa-solid fa-qrcode mr-1.5"></i> Aktifkan Kembali via QRIS
                </button>` : ''}
                <button onclick="window.location.href='index.html'" class="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition">
                    Kembali ke Beranda
                </button>
                <button onclick="handleLogout()" class="block w-full text-center mt-4 text-xs font-bold text-slate-400 hover:text-slate-700 transition">
                    Logout Akun
                </button>
            </div>
        </div>
    `;
}

function showGracePeriodDashboardReadOnly() {
    isReadOnly = true;
    const btnSubmit = document.getElementById('btn-submit-approval');
    if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.classList.add('opacity-50', 'cursor-not-allowed');
    }
    const existingBanner = document.getElementById('grace-period-banner');
    if (existingBanner) return;

    const mainEl = document.querySelector('main');
    if (!mainEl) return;
    const projId = escapeHtml(String((currentProject && currentProject.id) || ''));
    const domainStr = escapeHtml((currentProject && (currentProject.fullDomain || currentProject.domain)) || '');

    const banner = document.createElement('div');
    banner.id = 'grace-period-banner';
    banner.className = 'bg-amber-50 border-b border-amber-200 px-6 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3';
    banner.innerHTML = `
        <div class="flex items-center gap-2.5 text-xs text-amber-900">
            <i class="fa-solid fa-triangle-exclamation text-amber-600 text-base"></i>
            <span><strong>Masa Tenggang Layanan:</strong> Masa aktif domain <strong>${domainStr}</strong> telah melewati jatuh tempo. Editor dikunci sementara hingga perpanjangan selesai.</span>
        </div>
        <button onclick="openRenewalQrisModal('${projId}', 1)" class="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-sm shrink-0">
            <i class="fa-solid fa-qrcode mr-1"></i> Perpanjang QRIS Sekarang
        </button>
    `;
    mainEl.prepend(banner);
}

function renderProjectsList(userProjects) {
    const container = document.getElementById('project-list-container');
    if (!container) return;

    if (!userProjects || userProjects.length === 0) {
        container.innerHTML = `<div class="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500 font-medium">Belum ada website terdaftar. Silakan lakukan order template terlebih dahulu.</div>`;
        return;
    }

    container.innerHTML = userProjects.map(p => {
        const isCurrent = currentProject && (currentProject.id === p.id || currentProject.projectId === p.projectId);
        const domainStr = p.fullDomain || p.domain || 'belum-ada-domain.com';
        const safeDomain = escapeHtml(domainStr);
        const safeId = escapeHtml(String(p.id));
        const templateStr = escapeHtml(p.templateName || p.template || 'Template Website');
        const statusText = p.status || 'payment_review';
        const expiryDate = computeProjectExpiryDate(p);
        const expiryFormatted = expiryDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
        const daysLeft = Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

        let statusBadgeClass = 'bg-slate-100 text-slate-700';
        if (statusText === 'live_active') statusBadgeClass = 'bg-purple-100 text-purple-700';
        else if (statusText === 'approved_for_deploy') statusBadgeClass = 'bg-emerald-100 text-emerald-700';
        else if (statusText === 'payment_review') statusBadgeClass = 'bg-amber-100 text-amber-700';
        else if (statusText === 'in_progress') statusBadgeClass = 'bg-blue-100 text-blue-700';
        else if (statusText === 'grace_period') statusBadgeClass = 'bg-red-100 text-red-700';

        const isOnlineOrDeploying = statusText === 'live_active' || statusText === 'approved_for_deploy';

        return `
        <div class="bg-white p-6 rounded-2xl border ${isCurrent ? 'border-brand-500 ring-2 ring-brand-100' : 'border-slate-200'} shadow-sm space-y-4 hover:shadow-md transition duration-300">
            <div class="flex justify-between items-start">
                <div>
                    <h4 class="text-xs font-bold text-slate-400 uppercase tracking-widest">Website Usaha</h4>
                    <a href="${statusText === 'live_active' ? 'https://' + safeDomain : '#'}" target="${statusText === 'live_active' ? '_blank' : '_self'}" class="text-lg font-black text-brand-600 hover:underline flex items-center gap-1.5 mt-1">
                        ${safeDomain} <i class="fa-solid fa-external-link text-xs"></i>
                    </a>
                    <p class="text-xs text-slate-500 mt-1 font-semibold">${templateStr}</p>
                </div>
                <span class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${statusBadgeClass}">
                    ${escapeHtml(statusText.replace(/_/g, ' '))}
                </span>
            </div>

            <div class="border-t border-dashed border-slate-100 pt-3">
                <h5 class="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-2.5">
                    <i class="fa-solid fa-shield-halved text-emerald-600"></i> Infrastruktur & Masa Aktif Layanan
                </h5>
                <div class="grid grid-cols-2 gap-2 text-xs">
                    <div class="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                        <span class="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">Keamanan HTTPS</span>
                        <span class="font-bold text-slate-800 mt-0.5 block">${isOnlineOrDeploying ? 'Auto-SSL Let\'s Encrypt' : 'Menunggu Aktivasi'}</span>
                    </div>
                    <div class="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                        <span class="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">Aktif Hingga</span>
                        <span class="font-bold ${daysLeft <= 30 ? 'text-amber-700' : 'text-slate-800'} mt-0.5 block">${escapeHtml(expiryFormatted)}</span>
                    </div>
                </div>
            </div>

            <div class="border-t border-dashed border-slate-100 pt-4 flex flex-wrap gap-2">
                <button onclick="switchActiveProject('${safeId}')" class="flex-grow py-2 px-3 ${isCurrent ? 'bg-brand-50 text-brand-700 border border-brand-200 font-black' : 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100'} rounded-xl text-xs font-bold transition">
                    ${isCurrent ? '<i class="fa-solid fa-circle-check mr-1 text-brand-600"></i> Aktif' : 'Kelola Web Ini'}
                </button>
                <button onclick="switchTab('editor', document.getElementById('menu-editor')); if (!${isCurrent}) { switchActiveProject('${safeId}') }" class="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-bold transition shadow-sm">
                    Visual Editor
                </button>
                <button onclick="openRenewalQrisModal('${safeId}', 1)" class="px-3.5 py-2 bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl text-xs font-bold transition shadow-sm" title="Perpanjang Masa Aktif Domain & Hosting">
                    <i class="fa-solid fa-qrcode mr-1"></i> Perpanjang
                </button>
            </div>
        </div>
        `;
    }).join('');
}

function renderBillingTab(userProjects) {
    const container = document.getElementById('billing-container');
    if (!container) return;

    if (!userProjects || userProjects.length === 0) {
        container.innerHTML = `<div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center text-slate-500 text-sm">Belum ada langganan website aktif.</div>`;
        return;
    }

    const fmtRp = (num) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num);

    container.innerHTML = userProjects.map(p => {
        const safeId = escapeHtml(String(p.id));
        const safeDomain = escapeHtml(p.fullDomain || p.domain || '-');
        const expiryDate = computeProjectExpiryDate(p);
        const expiryStr = expiryDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
        const daysLeft = Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        const price1Y = calculateClientRenewalEstimate(safeDomain, 1);
        const price2Y = calculateClientRenewalEstimate(safeDomain, 2);
        const price3Y = calculateClientRenewalEstimate(safeDomain, 3);

        const badgeHtml = daysLeft <= 0
            ? `<span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-100 text-red-700">Jatuh Tempo Terlewati</span>`
            : (daysLeft <= 30
                ? `<span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">Sisa ${daysLeft} Hari</span>`
                : `<span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">Aktif (${daysLeft} Hari)</span>`);

        return `
            <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <div class="flex items-center gap-2">
                            <h3 class="text-lg font-black text-slate-900">${safeDomain}</h3>
                            ${badgeHtml}
                        </div>
                        <p class="text-xs text-slate-500 mt-1">Jatuh tempo layanan saat ini: <strong class="text-slate-700">${escapeHtml(expiryStr)}</strong> (Bebas Biaya Setup Awal Rp 300.000 saat perpanjangan)</p>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div class="border border-slate-200 rounded-xl p-4 flex flex-col justify-between bg-slate-50/60">
                        <div>
                            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Perpanjang 1 Tahun</span>
                            <p class="text-lg font-black text-slate-900 mt-1">${fmtRp(price1Y)}</p>
                            <p class="text-[11px] text-slate-500 mt-0.5">Domain + Hosting Cloud + SSL + Support</p>
                        </div>
                        <button onclick="openRenewalQrisModal('${safeId}', 1)" class="mt-4 w-full py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition shadow-sm">
                            Bayar QRIS (1 Tahun)
                        </button>
                    </div>

                    <div class="border border-brand-200 rounded-xl p-4 flex flex-col justify-between bg-brand-50/30">
                        <div>
                            <div class="flex items-center justify-between">
                                <span class="text-[10px] font-bold uppercase tracking-wider text-brand-700">Perpanjang 2 Tahun</span>
                                <span class="text-[10px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">Hemat Rp 150rb</span>
                            </div>
                            <p class="text-lg font-black text-slate-900 mt-1">${fmtRp(price2Y)}</p>
                            <p class="text-[11px] text-slate-500 mt-0.5">Kunci harga domain & hosting 2 tahun</p>
                        </div>
                        <button onclick="openRenewalQrisModal('${safeId}', 2)" class="mt-4 w-full py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition shadow-sm">
                            Bayar QRIS (2 Tahun)
                        </button>
                    </div>

                    <div class="border border-slate-200 rounded-xl p-4 flex flex-col justify-between bg-slate-50/60">
                        <div>
                            <div class="flex items-center justify-between">
                                <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500">Perpanjang 3 Tahun</span>
                                <span class="text-[10px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">Hemat Rp 300rb</span>
                            </div>
                            <p class="text-lg font-black text-slate-900 mt-1">${fmtRp(price3Y)}</p>
                            <p class="text-[11px] text-slate-500 mt-0.5">Kunci harga domain & hosting 3 tahun</p>
                        </div>
                        <button onclick="openRenewalQrisModal('${safeId}', 3)" class="mt-4 w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-sm">
                            Bayar QRIS (3 Tahun)
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

window._renewalPollTimer = null;

window.closeRenewalQrisModal = function() {
    if (window._renewalPollTimer) {
        clearInterval(window._renewalPollTimer);
        window._renewalPollTimer = null;
    }
    const existing = document.getElementById('renewal-qris-modal');
    if (existing) existing.remove();
};

window.openRenewalQrisModal = async function(projectId, durationYears) {
    if (!projectId || projectId === 'proj_demo_makmur') {
        alert('Perpanjangan hanya tersedia untuk proyek website terdaftar.');
        return;
    }
    window.closeRenewalQrisModal();

    const modal = document.createElement('div');
    modal.id = 'renewal-qris-modal';
    modal.className = 'fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4';
    modal.innerHTML = `
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 text-center space-y-4">
            <div class="py-8">
                <i class="fa-solid fa-circle-notch fa-spin text-3xl text-brand-600 mb-3"></i>
                <p class="text-sm font-bold text-slate-800">Menyiapkan Tagihan QRIS Perpanjangan...</p>
                <p class="text-xs text-slate-500 mt-1">Menghitung tarif resmi tanpa biaya setup awal.</p>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    try {
        const token = await getSupabaseAccessToken();
        const baseUrl = (typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : '') || `${window.location.protocol}//${window.location.hostname}:5000`;
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = 'Bearer ' + token;

        const res = await fetch(`${baseUrl}/api/payment/create-renewal-qris`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                projectId: projectId,
                durationYears: Number(durationYears) || 1
            })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.error || 'Gagal membuat QRIS perpanjangan.');
        }

        const fmtAmount = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(data.amount);
        const safeOrderId = escapeHtml(data.order_id);
        const safeDomain = escapeHtml(data.domain_name || '');
        const safeQrUrl = escapeHtml(data.qr_image_url || '');

        modal.innerHTML = `
            <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 text-center space-y-4">
                <div class="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div class="text-left">
                        <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Perpanjangan Layanan (${Number(data.duration_years || 1)} Tahun)</span>
                        <h3 class="text-base font-black text-slate-900">${safeDomain}</h3>
                    </div>
                    <button type="button" onclick="closeRenewalQrisModal()" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div class="bg-slate-900 rounded-2xl p-4 text-white space-y-2.5">
                    <div class="inline-block bg-white p-3 rounded-xl">
                        <img src="${safeQrUrl}" alt="QRIS Perpanjangan" class="w-48 h-48 object-contain mx-auto">
                    </div>
                    <p class="text-xs text-slate-300">Scan menggunakan m-Banking atau e-Wallet (BCA, Mandiri, BRI, GoPay, OVO, DANA, ShopeePay)</p>
                </div>

                <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1.5 text-left">
                    <div class="flex justify-between">
                        <span class="text-slate-500">Nomor Invoice:</span>
                        <span class="font-mono font-bold text-slate-800">${safeOrderId}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-slate-500">Total Perpanjangan:</span>
                        <span class="font-black text-brand-600 text-sm">${fmtAmount}</span>
                    </div>
                </div>

                <div class="flex gap-2">
                    <button type="button" onclick="checkDashboardQrisStatus('${safeOrderId}')" class="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition shadow-sm">
                        <i class="fa-solid fa-rotate-right mr-1"></i> Cek Status Bayar
                    </button>
                    <button type="button" onclick="closeRenewalQrisModal()" class="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition">
                        Tutup
                    </button>
                </div>
            </div>
        `;

        window._renewalPollTimer = setInterval(async () => {
            try {
                const pollRes = await fetch(`${baseUrl}/api/payment/status/${encodeURIComponent(data.order_id)}`);
                if (!pollRes.ok) return;
                const pollData = await pollRes.json();
                if (pollData && pollData.is_paid) {
                    window.closeRenewalQrisModal();
                    alert('Perpanjangan masa aktif berhasil diverifikasi! Memuat ulang status terbaru...');
                    window.location.reload();
                }
            } catch (e) {}
        }, 4000);
    } catch (err) {
        modal.innerHTML = `
            <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 text-center space-y-4">
                <div class="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto text-xl">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                </div>
                <h3 class="text-base font-black text-slate-900">Gagal Membuat QRIS Perpanjangan</h3>
                <p class="text-xs text-slate-600">${escapeHtml(err.message || 'Terjadi kesalahan jaringan.')}</p>
                <button type="button" onclick="closeRenewalQrisModal()" class="w-full py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold">Tutup</button>
            </div>
        `;
    }
};

window.copyToClipboard = function(id, btn) {
    const input = document.getElementById(id);
    if (input) {
        const isPassword = input.type === 'password';
        if (isPassword) input.type = 'text';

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

        if (isPassword) input.type = 'password';
    }
};

window.switchActiveProject = function(projectId) {
    window.location.hash = `#project-${projectId}`;
    window.location.reload();
};

window.switchProject = window.switchActiveProject;

window.onload = initApp;
