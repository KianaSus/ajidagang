// =========================================================================
// 🛡️ HATITIGA ADMIN OPERATIONS CONSOLE — APPLICATION CONTROLLER
// =========================================================================

    const FONT_PRESETS = {
        'satoshi': {
            id: 'satoshi',
            name: 'Satoshi',
            badge: 'Editorial Modern',
            badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',
            family: "'Satoshi', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
            description: 'Typeface geometric grotesque kontemporer dari Fontshare. Sangat bersih, elegan, dan tegas untuk headline maupun angka tabular.',
            sample: 'HatiTiga Solusi — Transaksi ORD-7821 senilai Rp 2.499.000 LUNAS'
        },
        'inter': {
            id: 'inter',
            name: 'Inter',
            badge: 'Standar Antarmuka',
            badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
            family: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
            description: 'Standar industri software global. Dioptimasi khusus untuk keterbacaan mikro pada layar resolusi tinggi dan dashboard data.',
            sample: 'HatiTiga Solusi — Transaksi ORD-7821 senilai Rp 2.499.000 LUNAS'
        },
        'plus_jakarta': {
            id: 'plus_jakarta',
            name: 'Plus Jakarta Sans',
            badge: 'Modern Tech ID',
            badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            family: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
            description: 'Font geometris ramah rancangan desainer Indonesia, standar aplikasi tech modern.',
            sample: 'HatiTiga Solusi — Transaksi ORD-7821 senilai Rp 2.499.000 LUNAS'
        },
        'system': {
            id: 'system',
            name: 'System UI (Native OS)',
            badge: 'Zero Latency',
            badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
            family: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            description: 'Memakai font asli sistem operasi perangkat Anda. Cepat tanpa unduhan eksternal.',
            sample: 'HatiTiga Solusi — Transaksi ORD-7821 senilai Rp 2.499.000 LUNAS'
        },
        'mono': {
            id: 'mono',
            name: 'JetBrains Mono',
            badge: 'Console Data',
            badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
            family: "'JetBrains Mono', ui-monospace, monospace",
            description: 'Typeface monospaced khusus data tabular dan code monitoring.',
            sample: 'HatiTiga Solusi — Transaksi ORD-7821 senilai Rp 2.499.000 LUNAS'
        }
    };

    const STATUS_MAP = {
        'awaiting_transfer': {
            label: 'Menunggu Transfer',
            badge: 'bg-sky-50 text-sky-800 border-sky-200',
            indicator: 'bg-sky-500'
        },
        'payment_review': { 
            label: 'Perlu Verifikasi', 
            badge: 'bg-amber-50 text-amber-800 border-amber-200',
            indicator: 'bg-amber-500'
        },
        'pending_payment': { 
            label: 'Menunggu Bayar', 
            badge: 'bg-amber-50 text-amber-800 border-amber-200',
            indicator: 'bg-amber-500'
        },
        'payment_expired': {
            label: 'Kedaluwarsa Bayar',
            badge: 'bg-slate-100 text-slate-600 border-slate-300',
            indicator: 'bg-slate-400'
        },
        'paid': { 
            label: 'Lunas', 
            badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
            indicator: 'bg-emerald-500'
        },
        'setup_concierge': {
            label: 'Setup Terima Beres',
            badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
            indicator: 'bg-indigo-500'
        },
        'in_progress': { 
            label: 'Rakit VPS', 
            badge: 'bg-blue-50 text-brand-700 border-blue-200',
            indicator: 'bg-brand-600'
        },
        'approved_for_deploy': { 
            label: 'Antre Deploy', 
            badge: 'bg-purple-50 text-purple-800 border-purple-200',
            indicator: 'bg-purple-500'
        },
        'live_active': { 
            label: 'Live Aktif', 
            badge: 'bg-slate-100 text-slate-800 border-slate-300',
            indicator: 'bg-slate-600'
        },
        'payment_rejected': { 
            label: 'Ditolak', 
            badge: 'bg-rose-50 text-rose-800 border-rose-200',
            indicator: 'bg-rose-500'
        },
        'deploy_failed': { 
            label: 'Deploy Gagal', 
            badge: 'bg-rose-50 text-rose-800 border-rose-200',
            indicator: 'bg-rose-600'
        },
        'error_invalid_domain': { 
            label: 'Domain Ilegal', 
            badge: 'bg-amber-50 text-amber-800 border-amber-200',
            indicator: 'bg-amber-600'
        }
    };

    const PAYMENT_METHOD_MAP = {
        'manual_bank': {
            label: 'Transfer Bank',
            icon: 'fa-solid fa-building-columns',
            shortBadge: 'bg-slate-100 text-slate-700 border-slate-200',
            mode: 'Manual'
        },
        'xendit_va': {
            label: 'Xendit VA',
            icon: 'fa-solid fa-bolt',
            shortBadge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
            mode: 'Webhook'
        },
        'qris': {
            label: 'QRIS',
            icon: 'fa-solid fa-qrcode',
            shortBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            mode: 'Instant'
        }
    };

    // Central Application State
    const STATE = {
        dataSource: 'cloud', // 'cloud' (Supabase Live) or 'demo'
        currentTab: 'orders',
        currentFont: 'inter',
        orders: [],
        cloudOrders: [],
        demoOrders: [],
        selectedOrders: new Set(),
        searchQuery: '',
        filterStatus: 'all',
        filterPaymentMethod: 'all',
        filterBusinessType: 'all',
        page: 1,
        pageSize: 10,
        activeReviewOrder: null,
        activeProofBlobUrl: null,
        sessionToken: null,
        user: null,
        auditLogsLoaded: false,
        cloudAuditLogs: [],
        bankMutations: [],
        mutationCandidates: [],
        mutationsLoaded: false
    };

    // Central Storage & Persistent Audit Trail Helper
    const AdminStore = {
        getOrders: () => {
            try { return JSON.parse(localStorage.getItem('htws_orders_v1') || '[]'); }
            catch (e) { return []; }
        },
        setOrders: (orders) => {
            localStorage.setItem('htws_orders_v1', JSON.stringify(orders));
        },
        getAuditTrail: () => {
            if (Array.isArray(STATE.cloudAuditLogs) && STATE.cloudAuditLogs.length > 0) {
                return STATE.cloudAuditLogs;
            }
            try { return JSON.parse(localStorage.getItem('htws_admin_audit_trail') || '[]'); }
            catch (e) { return []; }
        },
        addAuditLog: (action, detail, targetId) => {
            const entry = {
                id: 'LOG-' + Date.now().toString(36),
                action,
                detail,
                timestamp: new Date().toISOString()
            };
            try {
                const logs = JSON.parse(localStorage.getItem('htws_admin_audit_trail') || '[]');
                logs.unshift(entry);
                localStorage.setItem('htws_admin_audit_trail', JSON.stringify(logs.slice(0, 100)));
                if (Array.isArray(STATE.cloudAuditLogs)) {
                    STATE.cloudAuditLogs.unshift(entry);
                }
            } catch (e) {}

            // Persist append-only ke backend PostgreSQL (admin_audit_logs)
            if (STATE.sessionToken) {
                const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
                fetch(`${apiBaseUrl}/api/orders/admin/audit-logs`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${STATE.sessionToken}`
                    },
                    body: JSON.stringify({ action, detail, targetId: targetId || null })
                }).catch(() => {});
            }
        }
    };

    async function syncAuditLogsFromServer() {
        if (!STATE.sessionToken) return;
        try {
            const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
            const res = await fetch(`${apiBaseUrl}/api/orders/admin/audit-logs`, {
                headers: { 'Authorization': `Bearer ${STATE.sessionToken}` }
            });
            if (!res.ok) return;
            const json = await res.json();
            if (json && json.success && Array.isArray(json.data)) {
                STATE.cloudAuditLogs = json.data.map(row => ({
                    id: row.id,
                    action: row.action,
                    detail: row.detail,
                    actorEmail: row.actor_email,
                    timestamp: row.created_at
                }));
                STATE.auditLogsLoaded = true;
                if (STATE.currentTab === 'audit') {
                    const container = document.getElementById('tab-dynamic-content');
                    if (container) renderAuditLogView(container);
                }
            }
        } catch (e) {}
    }

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function fmtIDR(num) {
        const val = Number(num) || 0;
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val);
    }

    function fmtDateID(dateStr) {
        if (!dateStr) return '-';
        try {
            return new Date(dateStr).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
        } catch (e) { return dateStr; }
    }

    function debounce(fn, delay) {
        let timer = null;
        return function(...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        let borderClass = 'border-slate-300 text-slate-900';
        let icon = 'fa-circle-info text-brand-600';

        if (type === 'success') { borderClass = 'border-emerald-500/30 text-emerald-950 bg-emerald-50/95'; icon = 'fa-circle-check text-emerald-600'; }
        if (type === 'warning') { borderClass = 'border-amber-500/30 text-amber-950 bg-amber-50/95'; icon = 'fa-triangle-exclamation text-amber-600'; }
        if (type === 'error') { borderClass = 'border-rose-500/30 text-rose-950 bg-rose-50/95'; icon = 'fa-circle-xmark text-rose-600'; }

        toast.className = `p-3 rounded-lg shadow-lg border flex items-center justify-between gap-2.5 text-xs font-medium pointer-events-auto bg-white ${borderClass} fade-in`;
        toast.innerHTML = `
            <div class="flex items-center gap-2">
                <i class="fa-solid ${icon} text-sm flex-shrink-0"></i>
                <span class="leading-snug">${escapeHtml(message)}</span>
            </div>
            <button onclick="this.parentElement.remove()" class="text-slate-400 hover:text-slate-600 p-0.5">
                <i class="fa-solid fa-xmark text-xs"></i>
            </button>
        `;
        container.appendChild(toast);
        setTimeout(() => { if (document.body.contains(toast)) toast.remove(); }, 3500);
    }

    let activeConfirmResolver = null;
    let activePromptResolver = null;

    function confirmAction(title, desc) {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirm-modal');
            document.getElementById('confirm-title').innerText = title;
            document.getElementById('confirm-message').innerText = desc;
            
            const btnOk = document.getElementById('confirm-btn-ok');
            const btnCancel = document.getElementById('confirm-btn-cancel');

            // Batalkan resolver sebelumnya jika masih menggantung
            if (activeConfirmResolver) {
                activeConfirmResolver(false);
            }
            activeConfirmResolver = resolve;

            btnOk.onclick = () => {
                modal.classList.add('hidden');
                activeConfirmResolver = null;
                resolve(true);
            };
            btnCancel.onclick = () => {
                modal.classList.add('hidden');
                activeConfirmResolver = null;
                resolve(false);
            };

            modal.classList.remove('hidden');
        });
    }

    function promptAction(title, label, defaultValue = '') {
        return new Promise((resolve) => {
            const modal = document.getElementById('prompt-modal');
            document.getElementById('prompt-title').innerText = title;
            document.getElementById('prompt-label').innerText = label;
            const input = document.getElementById('prompt-input');
            input.value = defaultValue;
            
            const btnOk = document.getElementById('prompt-btn-ok');
            const btnCancel = document.getElementById('prompt-btn-cancel');

            if (activePromptResolver) {
                activePromptResolver(null);
            }
            activePromptResolver = resolve;

            btnOk.onclick = () => {
                const val = input.value.trim();
                modal.classList.add('hidden');
                activePromptResolver = null;
                resolve(val);
            };
            btnCancel.onclick = () => {
                modal.classList.add('hidden');
                activePromptResolver = null;
                resolve(null);
            };

            modal.classList.remove('hidden');
            setTimeout(() => input.focus(), 50);
        });
    }

    function closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
        if (id === 'confirm-modal' && activeConfirmResolver) {
            activeConfirmResolver(false);
            activeConfirmResolver = null;
        }
        if (id === 'prompt-modal' && activePromptResolver) {
            activePromptResolver(null);
            activePromptResolver = null;
        }
        if (id === 'preview-html-modal') {
            const frame = document.getElementById('preview-frame');
            if (frame) frame.srcdoc = ''; // Bersihkan memori DOM preview
        }
    }

    function openSOPModal() {
        document.getElementById('sop-modal').classList.remove('hidden');
    }

    function toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        const backdrop = document.getElementById('sidebar-backdrop');
        sidebar.classList.toggle('-translate-x-full');
        backdrop.classList.toggle('hidden');
    }

    // Typography Preference Engine
    function loadFontOnDemand(fontKey) {
        if (fontKey === 'satoshi' && !document.getElementById('fontshare-satoshi-css')) {
            const link = document.createElement('link');
            link.id = 'fontshare-satoshi-css';
            link.rel = 'stylesheet';
            link.href = 'https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700,900&display=swap';
            document.head.appendChild(link);
        } else if (fontKey === 'plus_jakarta' && !document.getElementById('gfont-plus-jakarta-css')) {
            const link = document.createElement('link');
            link.id = 'gfont-plus-jakarta-css';
            link.rel = 'stylesheet';
            link.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';
            document.head.appendChild(link);
        }
    }

    function initFontPreference() {
        const savedFont = localStorage.getItem('htws_admin_font_preference') || 'inter';
        applyFont(savedFont, false);
    }

    function applyFont(fontKey, notify = true) {
        loadFontOnDemand(fontKey);
        const preset = FONT_PRESETS[fontKey] || FONT_PRESETS['inter'];
        STATE.currentFont = preset.id;
        
        document.documentElement.style.setProperty('--font-primary', preset.family);
        document.body.style.setProperty('--font-primary', preset.family);
        localStorage.setItem('htws_admin_font_preference', preset.id);

        const headerBadge = document.getElementById('header-font-badge');
        const sidebarIndicator = document.getElementById('sidebar-font-indicator');
        if (headerBadge) headerBadge.innerText = preset.name;
        if (sidebarIndicator) sidebarIndicator.innerText = preset.name;

        renderFontPresetsList();

        if (notify) {
            showToast(`Typeface diubah ke "${preset.name}".`, 'success');
            AdminStore.addAuditLog('CHANGE_TYPOGRAPHY', `Mengubah typeface console ke ${preset.name}`);
        }
    }

    function resetFontToDefault() {
        applyFont('inter', true);
    }

    function openFontSettingsModal() {
        renderFontPresetsList();
        document.getElementById('font-settings-modal').classList.remove('hidden');
    }

    function renderFontPresetsList() {
        const container = document.getElementById('font-preset-list');
        if (!container) return;

        container.innerHTML = Object.values(FONT_PRESETS).map(font => {
            const isActive = STATE.currentFont === font.id;
            return `
                <div data-admin-action="apply-font" data-font-id="${escapeHtml(font.id)}" class="p-3 rounded-xl border transition cursor-pointer flex flex-col gap-2 ${isActive ? 'bg-brand-50/50 border-brand-600 ring-1 ring-brand-600 shadow-2xs' : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'}">
                    <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2">
                            <span class="font-semibold text-xs text-slate-900" style="font-family: ${font.family}">${font.name}</span>
                            <span class="text-xs font-mono px-1.5 py-0.5 rounded border ${font.badgeClass}">${font.badge}</span>
                        </div>
                        ${isActive ? `
                        <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600">
                            <i class="fa-solid fa-circle-check"></i> Aktif
                        </span>
                        ` : `
                        <span class="text-[11px] font-medium text-slate-400 hover:text-brand-600">Pilih</span>
                        `}
                    </div>
                    <p class="text-[11px] text-slate-500 leading-snug">${font.description}</p>
                    <div class="pt-1 text-[11px] text-slate-800 font-medium px-2 py-1 rounded bg-slate-50 border border-slate-100" style="font-family: ${font.family}">
                        ${font.sample}
                    </div>
                </div>
            `;
        }).join('');
    }

    // Telemetry VPS Heartbeat Checker
    async function checkAgentHeartbeat() {
        if (document.hidden) return; // Lewatkan query Supabase jika tab sedang diminimalkan/tidak aktif
        const badge = document.getElementById('vps-heartbeat-badge');
        if (!badge) return;

        try {
            if (!window.supabaseClient) {
                badge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 rounded-lg';
                badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span><span>VPS: LOKAL DEMO</span>';
                return;
            }

            const { data } = await window.supabaseClient
                .from('agent_heartbeat')
                .select('*')
                .eq('agent_id', 'linux-mint-vps-01')
                .maybeSingle();

            if (data && data.last_ping_at) {
                const diff = (Date.now() - new Date(data.last_ping_at).getTime()) / 1000;
                if (diff <= 60 && data.status === 'ONLINE') {
                    badge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg shadow-2xs';
                    badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span><span>VPS: ONLINE 🟢</span>';
                } else {
                    const minsAgo = Math.floor(diff / 60);
                    const timeAgo = minsAgo > 0 ? `${minsAgo}m lalu` : `${Math.floor(diff)}s lalu`;
                    badge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 rounded-lg';
                    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span><span>VPS: OFFLINE (${timeAgo}) 🔴</span>`;
                }
            } else {
                badge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 rounded-lg';
                badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span><span>VPS: OFFLINE 🔴</span>';
            }
        } catch (e) {}
    }
    setInterval(checkAgentHeartbeat, 15000);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) checkAgentHeartbeat();
    });

    // Data Mapping from Supabase projects to Console Orders format
    function mapSupabaseProjectToOrder(p) {
        let paymentMethod = 'manual_bank';
        if (p.payment_method === 'manual_transfer') {
            paymentMethod = 'manual_bank';
        } else if (p.payment_method === 'qris') {
            paymentMethod = 'qris';
        } else if (p.payment_external_id) {
            const extId = String(p.payment_external_id);
            paymentMethod = (extId.startsWith('qr') || extId.startsWith('HTW-') || extId.startsWith('REN-'))
                ? 'qris'
                : 'xendit_va';
        }

        const liveMeta = (p.live_content && typeof p.live_content === 'object') ? p.live_content : {};
        const actualTotal = Number(liveMeta.verifiedAmount || p.expected_amount || liveMeta.expectedAmount || liveMeta.amount || 1450000);
        const actualDurationYears = Math.max(1, Number(liveMeta.durationYears || 1));
        const actualExpiresAt = p.expires_at || liveMeta.serviceExpiresAt || null;
        const proofObjectKey = p.proof_object_key || liveMeta.proofObjectKey || null;

        return {
            id: p.id,
            supabaseId: p.id,
            customerName: p.business_name || p.sender_name || (p.owner_email ? p.owner_email.split('@')[0] : 'Klien'),
            email: p.owner_email || '-',
            whatsapp: p.phone || '081234567890',
            fullDomain: p.domain_name,
            businessType: p.business_type || 'UMKM Bisnis',
            packageType: 'pro',
            packageName: p.template_id || 'Paket Website UMKM',
            paymentMethod: paymentMethod,
            paymentDetail: p.sender_bank ? `${p.sender_bank} (A/N ${p.sender_name || '-'})` : (paymentMethod === 'qris' ? 'QRIS Dinamis Otomatis' : 'Transfer Bank Kode Unik'),
            paymentRef: p.paid_reference || p.payment_external_id || ('INV-' + (p.id ? p.id.substring(0, 8) : '7821')),
            total: actualTotal,
            expectedAmount: Number(p.expected_amount || liveMeta.expectedAmount || actualTotal),
            uniqueCode: Number(p.unique_code ?? liveMeta.uniqueCode ?? 0),
            paymentDeadline: p.payment_deadline || liveMeta.paymentDeadline || null,
            paidVia: p.paid_via || null,
            paidReference: p.paid_reference || null,
            status: p.status || 'payment_review',
            senderBank: p.sender_bank || (paymentMethod === 'manual_bank' ? 'Transfer Bank' : 'QRIS / Gateway'),
            proofObjectKey: proofObjectKey,
            hasProof: Boolean(proofObjectKey || p.proof_image_url),
            proofImageUrl: p.proof_image_url || null,
            errorMessage: p.error_message || liveMeta.error_message || null,
            customHtml: p.custom_html || null,
            activation_status: p.activation_status || (p.auth_user_id ? 'invited' : 'pending'),
            invited_at: p.invited_at || null,
            auth_user_id: p.auth_user_id || null,
            createdAt: p.created_at || new Date().toISOString(),
            durationYears: actualDurationYears,
            expiresAt: actualExpiresAt
        };
    }

    // Demo Data Generator (50 Klien Standar)
    function generateDemo50Orders() {
        const rawClients = [
            { name: 'Budi Santoso', domain: 'kopiaceh.com', cat: 'Food & Agriculture Export', pkg: 'Paket Pro Ekspor', pay: 'manual_bank', bank: 'BCA (A/N Budi Santoso)', status: 'payment_review', daysAgo: 0, hasProof: true },
            { name: 'Siti Rahmawati', domain: 'batiklestari.co.id', cat: 'UMKM Online Shop', pkg: 'Paket Starter UMKM', pay: 'qris', bank: 'QRIS Mandiri Livin', status: 'in_progress', daysAgo: 2 },
            { name: 'Ahmad Fauzi', domain: 'sawitmakmur.id', cat: 'Export Company', pkg: 'Paket Enterprise Custom', pay: 'xendit_va', bank: 'Xendit BCA VA', status: 'live_active', daysAgo: 350 },
            { name: 'Hendro Wijaya', domain: 'autopartindo.com', cat: 'Otomotif & Bengkel', pkg: 'Paket Starter UMKM', pay: 'manual_bank', bank: 'BCA', status: 'live_active', daysAgo: 120 },
            { name: 'Dewi Lestari', domain: 'hijabsyari.id', cat: 'UMKM Online Shop', pkg: 'Paket Starter UMKM', pay: 'qris', bank: 'QRIS GoPay', status: 'payment_review', daysAgo: 0, hasProof: true },
            { name: 'Rian Pratama', domain: 'pratamalaw.co.id', cat: 'Jasa & Konsultan', pkg: 'Paket Pro Ekspor', pay: 'xendit_va', bank: 'Xendit BNI VA', status: 'live_active', daysAgo: 210 },
            { name: 'Maya Anggraini', domain: 'klinikcantikglow.id', cat: 'Medis & Klinik', pkg: 'Paket Starter UMKM', pay: 'qris', bank: 'QRIS BCA', status: 'paid', daysAgo: 1 },
            { name: 'Bambang Soediro', domain: 'mebeljeparaexport.com', cat: 'Export Company', pkg: 'Paket Enterprise Custom', pay: 'manual_bank', bank: 'Mandiri', status: 'live_active', daysAgo: 348 },
            { name: 'Faisal Basri', domain: 'bimbeljuara.sch.id', cat: 'Edukasi & Kursus', pkg: 'Paket Starter UMKM', pay: 'xendit_va', bank: 'Xendit BRI VA', status: 'in_progress', daysAgo: 3 },
            { name: 'Indah Permata', domain: 'villacanggubali.com', cat: 'Properti & Kos', pkg: 'Paket Enterprise Custom', pay: 'manual_bank', bank: 'BCA Prioritas', status: 'live_active', daysAgo: 85 },
            { name: 'Doni Firmansyah', domain: 'speedmotorsport.id', cat: 'Otomotif & Bengkel', pkg: 'Paket Starter UMKM', pay: 'manual_bank', bank: 'BRI', status: 'payment_rejected', daysAgo: 5 },
            { name: 'drg. Anisa Putri', domain: 'senyumdental.com', cat: 'Medis & Klinik', pkg: 'Paket Pro Ekspor', pay: 'qris', bank: 'QRIS BCA', status: 'live_active', daysAgo: 140 },
            { name: 'Eko Prasetyo', domain: 'rempahnusantara.id', cat: 'Food & Agriculture Export', pkg: 'Paket Pro Ekspor', pay: 'xendit_va', bank: 'Xendit Mandiri VA', status: 'live_active', daysAgo: 342 },
            { name: 'Rina Marlina', domain: 'sepatukulitgarut.com', cat: 'UMKM Online Shop', pkg: 'Paket Starter UMKM', pay: 'manual_bank', bank: 'BSI Syariah', status: 'payment_review', daysAgo: 1, hasProof: true },
            { name: 'Agus Salim', domain: 'notarisagussalim.com', cat: 'Jasa & Konsultan', pkg: 'Paket Pro Ekspor', pay: 'xendit_va', bank: 'Xendit BCA VA', status: 'paid', daysAgo: 2 }
        ];

        return rawClients.map((c, idx) => {
            const idNum = 7820 + idx + 1;
            return {
                id: 'ORD-' + idNum,
                supabaseId: null,
                customerName: c.name,
                email: c.name.toLowerCase().replace(/[^a-z]/g, '') + '@' + c.domain,
                whatsapp: '0812' + String(1000000 + idx * 47321).slice(0, 8),
                fullDomain: c.domain,
                businessType: c.cat,
                packageType: 'pro',
                packageName: c.pkg,
                paymentMethod: c.pay,
                paymentDetail: c.pay === 'manual_bank' ? 'BCA 883019281 A/N HatiTiga' : 'Payment Gateway Instant',
                paymentRef: 'REF-' + idNum,
                total: c.pkg.includes('Enterprise') ? 2499000 : (c.pkg.includes('Pro') ? 1499000 : 499000),
                status: c.status,
                senderBank: c.bank,
                proofImageUrl: c.hasProof ? 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop' : null,
                createdAt: new Date(Date.now() - c.daysAgo * 86400000).toISOString(),
                durationYears: 1
            };
        });
    }

    // Data Fetcher from Cloud (Supabase)
    async function syncCloudOrders() {
        try {
            const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
            let orders = [];

            // 1. Panggil endpoint Express backend (Service Role - memuat seluruh data Supabase live tanpa hambatan RLS)
            try {
                const headers = {};
                if (STATE.sessionToken) {
                    headers['Authorization'] = `Bearer ${STATE.sessionToken}`;
                }
                const res = await fetch(`${apiBaseUrl}/api/orders/admin/all`, { headers });
                if (res.ok) {
                    const json = await res.json();
                    if (json.data && Array.isArray(json.data) && json.data.length > 0) {
                        orders = json.data.map(mapSupabaseProjectToOrder);
                        return orders;
                    }
                }
            } catch (e) {
                console.warn('[Sync] Backend API call error:', e.message);
            }

            // 2. Direct query ke Supabase
            if (window.supabaseClient) {
                const { data, error } = await window.supabaseClient
                    .from('projects')
                    .select('*')
                    .order('created_at', { ascending: false });

                if (error) {
                    throw error;
                }

                if (data && Array.isArray(data)) {
                    orders = data.map(mapSupabaseProjectToOrder);
                    return orders;
                }
            }

            return orders;
        } catch (err) {
            console.warn('[Sync] Cloud sync error:', err.message);
            throw err;
        }
    }

    async function setDataSource(source) {
        STATE.dataSource = source;
        const btnCloud = document.getElementById('btn-source-cloud');
        const btnDemo = document.getElementById('btn-source-demo');

        if (source === 'cloud') {
            btnCloud.className = 'px-2 py-1 rounded-md transition bg-white text-slate-900 shadow-xs font-semibold';
            btnDemo.className = 'px-2 py-1 rounded-md transition text-slate-600 hover:text-slate-900';
            showToast('Menghubungkan ke Supabase Cloud...', 'info');

            try {
                const cloudData = await syncCloudOrders();
                STATE.orders = cloudData;
                if (cloudData.length > 0) {
                    showToast(`Terhubung: Memuat ${cloudData.length} pesanan riil Supabase.`, 'success');
                } else {
                    showToast('Terhubung ke Supabase Cloud: Belum ada pesanan aktif.', 'info');
                }
            } catch (err) {
                STATE.orders = [];
                console.error('[Cloud Sync Error]', err);
                showToast(`⚠️ Gagal memuat data Supabase: ${err.message || 'Koneksi terputus'}. Data fiktif dimatikan demi integritas sistem.`, 'error');
            }
        } else {
            btnDemo.className = 'px-2 py-1 rounded-md transition bg-white text-slate-900 shadow-xs font-semibold';
            btnCloud.className = 'px-2 py-1 rounded-md transition text-slate-600 hover:text-slate-900';
            if (STATE.demoOrders.length === 0) {
                STATE.demoOrders = generateDemo50Orders();
            }
            STATE.orders = STATE.demoOrders;
            showToast('Beralih ke Skenario Demo (50 Klien).', 'info');
        }

        STATE.page = 1;
        STATE.selectedOrders.clear();
        updateBadges();
        renderActiveTab();
    }

    function updateBadges() {
        const orders = STATE.orders;
        const reviewCount = orders.filter(o => o.status === 'payment_review').length;
        const inProgCount = orders.filter(o => o.status === 'in_progress' || o.status === 'approved_for_deploy').length;
        const now = new Date();
        const radarCount = orders.filter(o => {
            let expDate = o.expiresAt ? new Date(o.expiresAt) : null;
            if (!expDate || Number.isNaN(expDate.getTime())) {
                expDate = new Date(o.createdAt || Date.now());
                expDate.setFullYear(expDate.getFullYear() + (o.durationYears || 1));
            }
            let daysLeft = Math.ceil((expDate - now) / (1000 * 60 * 60 * 24));
            return daysLeft <= 30;
        }).length;

        const bOrders = document.getElementById('badge-orders-count');
        const bMutations = document.getElementById('badge-mutations-count');
        const bRev = document.getElementById('badge-revisions-count');
        const bRadar = document.getElementById('badge-radar-count');

        if (bOrders) {
            bOrders.innerText = reviewCount;
            if (reviewCount > 0) {
                bOrders.className = 'px-1.5 py-0.5 text-xs font-mono font-bold rounded bg-amber-500 text-white shadow-2xs animate-pulse';
                bOrders.title = `${reviewCount} pesanan menunggu verifikasi pembayaran!`;
            } else {
                bOrders.className = 'px-1.5 py-0.5 text-xs font-mono font-semibold rounded bg-slate-100 text-slate-600';
                bOrders.title = 'Tidak ada antrean verifikasi baru';
            }
        }
        if (bMutations) {
            const openMutCount = Array.isArray(STATE.bankMutations) ? STATE.bankMutations.length : 0;
            bMutations.innerText = openMutCount;
            bMutations.className = openMutCount > 0
                ? 'px-1.5 py-0.5 text-xs font-mono font-bold rounded bg-rose-500 text-white shadow-2xs'
                : 'px-1.5 py-0.5 text-xs font-mono font-semibold rounded bg-slate-100 text-slate-700';
        }
        if (bRev) {
            bRev.innerText = inProgCount;
            bRev.className = inProgCount > 0 
                ? 'px-1.5 py-0.5 text-xs font-mono font-semibold rounded bg-brand-50 text-brand-700 border border-brand-200' 
                : 'px-1.5 py-0.5 text-xs font-mono font-semibold rounded bg-slate-100 text-slate-600';
        }
        if (bRadar) {
            bRadar.innerText = radarCount;
            bRadar.className = radarCount > 0 
                ? 'px-1.5 py-0.5 text-xs font-mono font-semibold rounded bg-rose-50 text-rose-700 border border-rose-200' 
                : 'px-1.5 py-0.5 text-xs font-mono font-semibold rounded bg-slate-100 text-slate-600';
        }
    }

    function switchTab(tabId) {
        STATE.currentTab = tabId;
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.classList.remove('bg-brand-50', 'text-brand-600', 'border-brand-100');
            btn.classList.add('text-slate-600', 'hover:bg-slate-50', 'hover:text-slate-900', 'border-transparent');
        });

        const activeBtn = document.getElementById('nav-' + tabId);
        if (activeBtn) {
            activeBtn.classList.add('bg-brand-50', 'text-brand-600', 'border-brand-100');
            activeBtn.classList.remove('text-slate-600', 'hover:bg-slate-50', 'border-transparent');
        }

        const titleMap = {
            'orders': 'Pesanan Masuk & Verifikasi',
            'bank_mutations': 'Antrean Mutasi Bank Belum Cocok (Moota)',
            'pending_updates': 'Antrean Revisi & Deployment VPS',
            'radar': 'Radar Kedaluwarsa Domain & Hosting (H-30)',
            'templates': 'Katalog Master Template',
            'customers': 'Direktori Klien & Aset Usaha',
            'audit_log': 'Audit Trail Aktivitas Admin'
        };

        const searchPlaceholders = {
            'orders': 'Cari pesanan / domain... (/)',
            'bank_mutations': 'Cari mutasi / deskripsi bank... (/)',
            'pending_updates': 'Cari antrean VPS... (/)',
            'radar': 'Cari domain kedaluwarsa... (/)',
            'templates': 'Cari master template... (/)',
            'customers': 'Cari nama / email / domain... (/)',
            'audit_log': 'Cari aktivitas admin... (/)'
        };

        const searchInput = document.getElementById('global-search-input');
        if (searchInput) {
            searchInput.placeholder = searchPlaceholders[tabId] || 'Cari... (/)';
        }

        document.getElementById('header-title').innerText = titleMap[tabId] || 'Console Operasional';
        renderActiveTab();

        if (window.innerWidth < 1024) {
            const sidebar = document.getElementById('sidebar');
            const backdrop = document.getElementById('sidebar-backdrop');
            if (sidebar && !sidebar.classList.contains('-translate-x-full')) {
                sidebar.classList.add('-translate-x-full');
                if (backdrop) backdrop.classList.add('hidden');
            }
        }
    }

    function renderActiveTab() {
        const container = document.getElementById('content-area');
        if (!container) return;

        if (STATE.currentTab === 'orders') renderOrdersView(container);
        else if (STATE.currentTab === 'bank_mutations') renderBankMutationsView(container);
        else if (STATE.currentTab === 'pending_updates') renderPendingUpdatesView(container);
        else if (STATE.currentTab === 'radar') renderRadarView(container);
        else if (STATE.currentTab === 'templates') renderTemplatesView(container);
        else if (STATE.currentTab === 'customers') renderCustomersView(container);
        else if (STATE.currentTab === 'audit_log') renderAuditLogView(container);
    }

    // ==========================================
    // 1. ORDERS VIEW
    // ==========================================
    function renderOrdersView(container) {
        let data = [...STATE.orders];

        if (STATE.filterStatus !== 'all') {
            data = data.filter(o => o.status === STATE.filterStatus);
        }

        if (STATE.filterPaymentMethod !== 'all') {
            data = data.filter(o => o.paymentMethod === STATE.filterPaymentMethod);
        }

        if (STATE.filterBusinessType !== 'all') {
            data = data.filter(o => o.businessType === STATE.filterBusinessType);
        }

        if (STATE.searchQuery) {
            const q = STATE.searchQuery.toLowerCase();
            data = data.filter(o => 
                (o.customerName && o.customerName.toLowerCase().includes(q)) ||
                (o.fullDomain && o.fullDomain.toLowerCase().includes(q)) ||
                (o.whatsapp && o.whatsapp.includes(q)) ||
                (o.paymentRef && o.paymentRef.toLowerCase().includes(q)) ||
                (o.id && o.id.toLowerCase().includes(q))
            );
        }

        const totalReview = STATE.orders.filter(o => o.status === 'payment_review').length;
        const totalInProgress = STATE.orders.filter(o => o.status === 'in_progress' || o.status === 'approved_for_deploy').length;
        const totalLive = STATE.orders.filter(o => o.status === 'live_active').length;
        const totalRevenue = STATE.orders.filter(o => ['live_active', 'paid', 'in_progress', 'approved_for_deploy'].includes(o.status))
                                         .reduce((acc, curr) => acc + (curr.total || 0), 0);

        const total = data.length;
        const totalPages = Math.ceil(total / STATE.pageSize) || 1;
        const start = (STATE.page - 1) * STATE.pageSize;
        const paginated = data.slice(start, start + STATE.pageSize);
        const allSelected = paginated.length > 0 && paginated.every(o => STATE.selectedOrders.has(o.id));

        container.innerHTML = `
            <!-- KPI Overview Cards -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <span class="text-xs font-medium text-slate-500 block">Perlu Verifikasi</span>
                    <div class="flex items-baseline gap-2 mt-1">
                        <span class="font-mono text-xl font-bold text-amber-600">${totalReview}</span>
                        <span class="text-xs text-slate-400">transaksi</span>
                    </div>
                </div>

                <div class="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <span class="text-xs font-medium text-slate-500 block">Proses Rakit VPS</span>
                    <div class="flex items-baseline gap-2 mt-1">
                        <span class="font-mono text-xl font-bold text-brand-600">${totalInProgress}</span>
                        <span class="text-xs text-slate-400">antrean</span>
                    </div>
                </div>

                <div class="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <span class="text-xs font-medium text-slate-500 block">Klien Aktif (LIVE)</span>
                    <div class="flex items-baseline gap-2 mt-1">
                        <span class="font-mono text-xl font-bold text-slate-800">${totalLive}</span>
                        <span class="text-xs text-slate-400">domain</span>
                    </div>
                </div>

                <div class="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <span class="text-xs font-medium text-slate-500 block">Omzet Tertampung</span>
                    <div class="flex items-baseline gap-2 mt-1">
                        <span class="font-mono text-base font-bold text-slate-900">${fmtIDR(totalRevenue)}</span>
                    </div>
                </div>
            </div>

            <!-- Filter Controls Bar (Stable Height, Zero CLS) -->
            <div class="bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs">
                <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                    <div class="flex items-center gap-1 overflow-x-auto w-full sm:w-auto text-xs pb-1 sm:pb-0">
                        <button onclick="setFilterStatus('all')" class="px-2.5 py-1 rounded-md font-medium transition ${STATE.filterStatus === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}">Semua (${STATE.orders.length})</button>
                        <button onclick="setFilterStatus('awaiting_transfer')" class="px-2.5 py-1 rounded-md font-medium transition ${STATE.filterStatus === 'awaiting_transfer' ? 'bg-sky-100 text-sky-900 font-semibold' : 'text-slate-600 hover:bg-slate-100'}">Menunggu Transfer</button>
                        <button onclick="setFilterStatus('payment_review')" class="px-2.5 py-1 rounded-md font-medium transition ${STATE.filterStatus === 'payment_review' ? 'bg-amber-100 text-amber-900 font-semibold' : 'text-slate-600 hover:bg-slate-100'}">Perlu Verifikasi</button>
                        <button onclick="setFilterStatus('paid')" class="px-2.5 py-1 rounded-md font-medium transition ${STATE.filterStatus === 'paid' ? 'bg-emerald-100 text-emerald-900 font-semibold' : 'text-slate-600 hover:bg-slate-100'}">Lunas</button>
                        <button onclick="setFilterStatus('in_progress')" class="px-2.5 py-1 rounded-md font-medium transition ${STATE.filterStatus === 'in_progress' ? 'bg-blue-100 text-brand-900 font-semibold' : 'text-slate-600 hover:bg-slate-100'}">Rakit VPS</button>
                        <button onclick="setFilterStatus('live_active')" class="px-2.5 py-1 rounded-md font-medium transition ${STATE.filterStatus === 'live_active' ? 'bg-slate-200 text-slate-900 font-semibold' : 'text-slate-600 hover:bg-slate-100'}">Live Aktif</button>
                    </div>

                    <div class="flex items-center gap-2 self-end sm:self-auto text-xs">
                        <select onchange="setFilterPaymentMethod(this.value)" class="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-brand-600">
                            <option value="all" ${STATE.filterPaymentMethod === 'all' ? 'selected' : ''}>Semua Pembayaran</option>
                            <option value="manual_bank" ${STATE.filterPaymentMethod === 'manual_bank' ? 'selected' : ''}>Transfer Bank</option>
                            <option value="xendit_va" ${STATE.filterPaymentMethod === 'xendit_va' ? 'selected' : ''}>Xendit VA</option>
                            <option value="qris" ${STATE.filterPaymentMethod === 'qris' ? 'selected' : ''}>QRIS Scan</option>
                        </select>

                        <select onchange="setFilterBusinessType(this.value)" class="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-brand-600">
                            <option value="all" ${STATE.filterBusinessType === 'all' ? 'selected' : ''}>Semua Kategori</option>
                            <option value="UMKM Online Shop" ${STATE.filterBusinessType === 'UMKM Online Shop' ? 'selected' : ''}>Toko Online UMKM</option>
                            <option value="Food & Agriculture Export" ${STATE.filterBusinessType === 'Food & Agriculture Export' ? 'selected' : ''}>F&B / Komoditas</option>
                            <option value="Export Company" ${STATE.filterBusinessType === 'Export Company' ? 'selected' : ''}>Perusahaan Ekspor</option>
                            <option value="Jasa & Konsultan" ${STATE.filterBusinessType === 'Jasa & Konsultan' ? 'selected' : ''}>Jasa & Konsultan</option>
                        </select>
                    </div>
                </div>
            </div>

            <!-- Orders Table Container -->
            <div class="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr class="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                <th class="p-3 w-8 text-center">
                                    <input type="checkbox" onchange="toggleSelectAll(this.checked)" ${allSelected ? 'checked' : ''} class="rounded border-slate-300 text-brand-600 focus:ring-0 cursor-pointer">
                                </th>
                                <th class="p-3">Ref & Tanggal</th>
                                <th class="p-3">Klien / Kontak</th>
                                <th class="p-3">Domain / Bisnis</th>
                                <th class="p-3">Kanal Pembayaran</th>
                                <th class="p-3 text-center">Akses Akun</th>
                                <th class="p-3 text-right">Tagihan</th>
                                <th class="p-3 text-center">Status</th>
                                <th class="p-3 text-right">Tindakan Admin</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 font-normal">
                            ${paginated.length === 0 ? `
                            <tr>
                                <td colspan="9" class="p-8 text-center text-slate-400">
                                    Tidak ada transaksi yang cocok dengan kriteria filter.
                                </td>
                            </tr>
                            ` : paginated.map(o => {
                                const meta = STATUS_MAP[o.status] || { label: o.status, badge: 'bg-slate-100 text-slate-700 border-slate-200', indicator: 'bg-slate-400' };
                                const payMeta = PAYMENT_METHOD_MAP[o.paymentMethod] || PAYMENT_METHOD_MAP['manual_bank'];
                                const isChecked = STATE.selectedOrders.has(o.id);
                                
                                return `
                                <tr class="hover:bg-slate-50/70 transition ${isChecked ? 'bg-blue-50/30' : ''}">
                                    <td class="p-3 text-center">
                                        <input type="checkbox" data-admin-change="toggle-order" data-order-id="${escapeHtml(o.id)}" ${isChecked ? 'checked' : ''} class="rounded border-slate-300 text-brand-600 focus:ring-0 cursor-pointer">
                                    </td>
                                    <td class="p-3 whitespace-nowrap">
                                        <span class="font-mono font-semibold text-slate-900 block">${escapeHtml(o.id)}</span>
                                        <span class="text-xs text-slate-500 font-mono">${fmtDateID(o.createdAt)}</span>
                                    </td>
                                    <td class="p-3">
                                        <div class="font-medium text-slate-900">${escapeHtml(o.customerName)}</div>
                                        <div class="text-xs text-slate-500 font-mono">${escapeHtml(o.whatsapp)}</div>
                                    </td>
                                    <td class="p-3">
                                        <a href="https://${escapeHtml(o.fullDomain)}" target="_blank" class="font-mono text-brand-600 hover:underline block font-medium">
                                            ${escapeHtml(o.fullDomain)}
                                        </a>
                                        <span class="text-xs text-slate-500">${escapeHtml(o.businessType)}</span>
                                        ${o.errorMessage ? `
                                        <div class="mt-1 flex items-center gap-1 text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded px-1.5 py-0.5 max-w-xs truncate" title="${escapeHtml(o.errorMessage)}">
                                            <i class="fa-solid fa-triangle-exclamation shrink-0"></i>
                                            <span class="truncate">${escapeHtml(o.errorMessage)}</span>
                                        </div>
                                        ` : ''}
                                    </td>
                                    <td class="p-3">
                                        <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium border ${payMeta.shortBadge}">
                                            <i class="${payMeta.icon}"></i>
                                            <span>${payMeta.label}</span>
                                        </div>
                                        <div class="text-xs text-slate-500 font-mono mt-0.5">${escapeHtml(o.paymentRef || '-')}</div>
                                    </td>
                                    <td class="p-3 text-center">
                                        ${o.activation_status === 'active' ? `
                                            <span class="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-medium border border-emerald-200 rounded text-xs">Aktif ✓</span>
                                        ` : o.activation_status === 'invited' ? `
                                            <button type="button" data-admin-action="invite-customer" data-order-id="${escapeHtml(o.id)}" class="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-brand-700 border border-blue-200 rounded text-xs font-medium transition" title="Kirim ulang aktivasi">[ Resend ]</button>
                                        ` : `
                                            <button type="button" data-admin-action="invite-customer" data-order-id="${escapeHtml(o.id)}" class="px-2.5 py-1 bg-brand-600 hover:bg-brand-700 text-white rounded text-xs font-medium transition shadow-xs">Undang Klien</button>
                                        `}
                                    </td>
                                    <td class="p-3 whitespace-nowrap text-right font-mono font-medium text-slate-900">
                                        <div>${fmtIDR(o.total)}</div>
                                        ${o.uniqueCode ? `<span class="text-[10px] text-slate-400">kode: -${o.uniqueCode}</span>` : ''}
                                    </td>
                                    <td class="p-3 whitespace-nowrap text-center">
                                        <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium border ${meta.badge}">
                                            <span class="w-1.5 h-1.5 rounded-full ${meta.indicator}"></span>
                                            ${meta.label}
                                        </span>
                                    </td>
                                    <td class="p-3 whitespace-nowrap text-right">
                                        <div class="inline-flex items-center gap-1">
                                            ${(o.status === 'payment_review' || o.status === 'awaiting_transfer') ? `
                                            <button type="button" data-admin-action="open-review" data-order-id="${escapeHtml(o.id)}" class="px-2.5 py-1 bg-brand-600 hover:bg-brand-700 text-white rounded-md font-medium text-xs transition shadow-xs">
                                                ${o.status === 'awaiting_transfer' ? 'Konfirmasi' : 'Tinjau Bayar'}
                                            </button>
                                            ` : ''}

                                            ${o.status === 'paid' ? `
                                            <button type="button" data-admin-action="update-status" data-order-id="${escapeHtml(o.id)}" data-status="in_progress" class="px-2.5 py-1 bg-brand-600 hover:bg-brand-700 text-white rounded-md font-medium text-xs transition shadow-xs">
                                                Rakit VPS
                                            </button>
                                            ` : ''}

                                            ${(o.status === 'in_progress' || o.status === 'approved_for_deploy') ? `
                                            <button type="button" data-admin-action="update-status" data-order-id="${escapeHtml(o.id)}" data-status="live_active" class="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-md font-medium text-xs transition">
                                                Deploy LIVE
                                            </button>
                                            ` : ''}

                                            ${o.status === 'deploy_failed' ? `
                                            <button type="button" data-admin-action="update-status" data-order-id="${escapeHtml(o.id)}" data-status="live_active" class="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-md font-medium text-xs transition shadow-xs" title="Coba deploy ulang">
                                                <i class="fa-solid fa-rotate-right mr-1"></i> Ulangi
                                            </button>
                                            ` : ''}

                                            <button type="button" data-admin-action="open-review" data-order-id="${escapeHtml(o.id)}" class="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100 transition" title="Lihat rincian lengkap">
                                                <i class="fa-solid fa-file-invoice text-xs"></i>
                                            </button>

                                            <button type="button" data-admin-action="open-wa" data-order-id="${escapeHtml(o.id)}" class="p-1 text-slate-400 hover:text-emerald-600 rounded hover:bg-emerald-50 transition" title="Kirim WhatsApp">
                                                <i class="fa-brands fa-whatsapp text-xs"></i>
                                            </button>

                                            <button type="button" data-admin-action="force-redeploy" data-order-id="${escapeHtml(o.id)}" class="p-1 text-slate-400 hover:text-brand-600 rounded hover:bg-slate-100 transition" title="Force Re-Deploy">
                                                <i class="fa-solid fa-arrows-rotate text-xs"></i>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>

                <!-- Pagination Footer -->
                <div class="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                    <span class="text-slate-500">
                        Menampilkan <strong class="text-slate-800">${start + 1}–${Math.min(start + STATE.pageSize, total)}</strong> dari <strong class="text-slate-800">${total}</strong> data
                    </span>
                    <div class="flex items-center gap-1 font-medium">
                        <button type="button" data-admin-action="change-page" data-page="${STATE.page - 1}" ${STATE.page <= 1 ? 'disabled class="px-2 py-1 text-slate-300 cursor-not-allowed"' : 'class="px-2 py-1 text-slate-700 hover:bg-slate-100 rounded border border-slate-200 bg-white transition"'}>Prev</button>
                        <span class="px-2 py-1 text-slate-500 font-mono text-xs">Hal ${STATE.page} / ${totalPages}</span>
                        <button type="button" data-admin-action="change-page" data-page="${STATE.page + 1}" ${STATE.page >= totalPages ? 'disabled class="px-2 py-1 text-slate-300 cursor-not-allowed"' : 'class="px-2 py-1 text-slate-700 hover:bg-slate-100 rounded border border-slate-200 bg-white transition"'}>Next</button>
                    </div>
                </div>
            </div>

            <!-- Floating Sticky Bottom Bulk Action Bar (Zero Table CLS) -->
            ${STATE.selectedOrders.size > 0 ? `
            <div class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-slate-900/95 backdrop-blur-md text-white rounded-2xl shadow-2xl flex items-center gap-4 text-xs border border-slate-700/80 animate-in fade-in slide-in-from-bottom-3 duration-200">
                <div class="flex items-center gap-2 pl-1">
                    <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span class="font-semibold text-white whitespace-nowrap">${STATE.selectedOrders.size} pesanan terpilih</span>
                </div>
                <div class="h-4 w-px bg-slate-700"></div>
                <div class="flex items-center gap-1.5">
                    <button onclick="bulkUpdateStatus('paid')" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-medium transition shadow-xs">Set Lunas</button>
                    <button onclick="bulkUpdateStatus('in_progress')" class="px-3 py-1.5 bg-brand-600 hover:bg-brand-500 rounded-lg font-medium transition shadow-xs">Set Rakit VPS</button>
                    <button onclick="bulkUpdateStatus('live_active')" class="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition shadow-xs">Set LIVE</button>
                    <button onclick="clearSelectedOrders()" class="text-slate-400 hover:text-white px-2.5 py-1.5 font-medium transition">Batal</button>
                </div>
            </div>
            ` : ''}
        `;
    }

    function setFilterStatus(st) {
        STATE.filterStatus = st;
        STATE.page = 1;
        renderActiveTab();
    }

    function setFilterPaymentMethod(pm) {
        STATE.filterPaymentMethod = pm;
        STATE.page = 1;
        renderActiveTab();
    }

    function setFilterBusinessType(bt) {
        STATE.filterBusinessType = bt;
        STATE.page = 1;
        renderActiveTab();
    }

    function changePage(p) {
        STATE.page = p;
        renderActiveTab();
    }

    function toggleOrderSelection(id) {
        if (STATE.selectedOrders.has(id)) STATE.selectedOrders.delete(id);
        else STATE.selectedOrders.add(id);
        renderActiveTab();
    }

    function toggleSelectAll(checked) {
        let data = STATE.orders;
        if (STATE.filterStatus !== 'all') data = data.filter(o => o.status === STATE.filterStatus);
        if (STATE.filterPaymentMethod !== 'all') data = data.filter(o => o.paymentMethod === STATE.filterPaymentMethod);
        if (STATE.filterBusinessType !== 'all') data = data.filter(o => o.businessType === STATE.filterBusinessType);
        const start = (STATE.page - 1) * STATE.pageSize;
        const pageItems = data.slice(start, start + STATE.pageSize);

        pageItems.forEach(o => {
            if (checked) STATE.selectedOrders.add(o.id);
            else STATE.selectedOrders.delete(o.id);
        });
        renderActiveTab();
    }

    function clearSelectedOrders() {
        STATE.selectedOrders.clear();
        renderActiveTab();
    }

    // Order Actions & Real Cloud Updates (Hanya lewat Backend API - tanpa bypass direct Supabase update)
    async function updateOrderStatus(id, newStatus) {
        const order = STATE.orders.find(o => o.id === id);
        if (!order) return showToast('Pesanan tidak ditemukan.', 'error');

        // Jika Live, kirim sinyal 'approved_for_deploy' ke backend agar Deploy Agent terpicu
        const targetStatus = newStatus === 'live_active' ? 'approved_for_deploy' : newStatus;
        const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';

        if (order.supabaseId || order.fullDomain) {
            try {
                const headers = { 'Content-Type': 'application/json' };
                if (STATE.sessionToken) headers['Authorization'] = `Bearer ${STATE.sessionToken}`;

                let res;
                if (newStatus === 'paid' && order.supabaseId) {
                    res = await fetch(`${apiBaseUrl}/api/orders/${encodeURIComponent(order.supabaseId)}/confirm-transfer`, {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({})
                    });
                } else if (targetStatus === 'approved_for_deploy' && order.supabaseId) {
                    res = await fetch(`${apiBaseUrl}/api/orders/approve`, {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({ projectId: order.supabaseId, domain_name: order.fullDomain })
                    });
                } else {
                    res = await fetch(`${apiBaseUrl}/api/orders/update-status`, {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({ projectId: order.supabaseId, domain_name: order.fullDomain, status: targetStatus })
                    });
                }

                const json = await res.json().catch(() => ({}));
                if (!res.ok) {
                    return showToast(json.error || `Gagal memperbarui status pesanan (HTTP ${res.status}).`, 'error');
                }
                order.status = json.status || newStatus;
            } catch (err) {
                return showToast(`Koneksi ke Backend API gagal: ${err.message}`, 'error');
            }
        } else {
            order.status = newStatus;
        }

        AdminStore.setOrders(STATE.orders);
        AdminStore.addAuditLog('STATUS_CHANGE', `${order.id} (${order.fullDomain}) diubah ke: ${order.status}`);
        showToast(`Status ${order.fullDomain} berhasil diubah ke "${STATUS_MAP[order.status]?.label || order.status}".`, 'success');
        updateBadges();
        renderActiveTab();
    }

    async function bulkUpdateStatus(newStatus) {
        if (STATE.selectedOrders.size === 0) return;
        const count = STATE.selectedOrders.size;
        const ok = await confirmAction('Pembaruan Massal', `Terapkan status "${STATUS_MAP[newStatus]?.label || newStatus}" untuk ${count} pesanan terpilih?`);
        if (!ok) return;

        const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
        const targetStatus = newStatus === 'live_active' ? 'approved_for_deploy' : newStatus;
        let successCount = 0;

        for (const order of STATE.orders) {
            if (!STATE.selectedOrders.has(order.id)) continue;

            if (order.supabaseId || order.fullDomain) {
                try {
                    const headers = { 'Content-Type': 'application/json' };
                    if (STATE.sessionToken) headers['Authorization'] = `Bearer ${STATE.sessionToken}`;

                    let res;
                    if (newStatus === 'paid' && order.supabaseId) {
                        res = await fetch(`${apiBaseUrl}/api/orders/${encodeURIComponent(order.supabaseId)}/confirm-transfer`, {
                            method: 'POST',
                            headers,
                            body: JSON.stringify({})
                        });
                    } else if (targetStatus === 'approved_for_deploy' && order.supabaseId) {
                        res = await fetch(`${apiBaseUrl}/api/orders/approve`, {
                            method: 'POST',
                            headers,
                            body: JSON.stringify({ projectId: order.supabaseId, domain_name: order.fullDomain })
                        });
                    } else {
                        res = await fetch(`${apiBaseUrl}/api/orders/update-status`, {
                            method: 'POST',
                            headers,
                            body: JSON.stringify({ projectId: order.supabaseId, domain_name: order.fullDomain, status: targetStatus })
                        });
                    }

                    const json = await res.json().catch(() => ({}));
                    if (res.ok) {
                        order.status = json.status || newStatus;
                        successCount++;
                    }
                } catch (_) {}
            } else {
                order.status = newStatus;
                successCount++;
            }
        }

        AdminStore.setOrders(STATE.orders);
        AdminStore.addAuditLog('BULK_STATUS_UPDATE', `Mengubah ${successCount}/${count} pesanan ke ${newStatus}`);
        showToast(`${successCount} dari ${count} pesanan berhasil diperbarui.`, successCount > 0 ? 'success' : 'error');
        STATE.selectedOrders.clear();
        updateBadges();
        renderActiveTab();
    }

    // Force Re-Deploy (lewat Backend API tervalidasi)
    window._redeployCooldowns = window._redeployCooldowns || {};
    async function triggerForceReDeploy(id, domain, btnEl) {
        const order = STATE.orders.find(o => o.id === id);
        const targetDomain = domain || order?.fullDomain;
        if (!targetDomain) return showToast('Domain pesanan tidak ditemukan.', 'error');

        if (window._redeployCooldowns[id] > Date.now()) {
            const left = Math.ceil((window._redeployCooldowns[id] - Date.now()) / 1000);
            return showToast(`Mohon tunggu ${left} detik (Cooldown aktif).`, 'warning');
        }

        const ok = await confirmAction('Konfirmasi Force Re-Deploy', `Perintah ini akan menyetrika ulang (force re-build) website di server VPS (${targetDomain}). Lanjutkan?`);
        if (!ok) return;

        window._redeployCooldowns[id] = Date.now() + 60000;
        if (btnEl) btnEl.style.opacity = '0.5';

        const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
        try {
            const headers = { 'Content-Type': 'application/json' };
            if (STATE.sessionToken) headers['Authorization'] = `Bearer ${STATE.sessionToken}`;
            const res = await fetch(`${apiBaseUrl}/api/orders/update-status`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ projectId: order?.supabaseId, domain_name: targetDomain, status: 'approved_for_deploy' })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                return showToast(json.error || `Gagal mengirim perintah re-deploy (${res.status}).`, 'error');
            }
        } catch (err) {
            return showToast(`Gagal menghubungi Backend API: ${err.message}`, 'error');
        }

        AdminStore.addAuditLog('FORCE_REDEPLOY', `Force re-deploy domain ${targetDomain}`);
        showToast(`Perintah re-deploy untuk ${targetDomain} terkirim ke agen VPS!`, 'success');
    }

    // Invite Customer
    async function inviteCustomer(projectId) {
        try {
            const order = STATE.orders.find(o => o.id === projectId);
            if (!order) return showToast('Proyek tidak ditemukan.', 'error');

            if (!window.supabaseClient) {
                order.activation_status = 'invited';
                showToast(`[Demo Mode] Undangan aktivasi terkirim ke ${order.email}.`, 'success');
                renderActiveTab();
                return;
            }

            const { data: { session }, error: sessErr } = await window.supabaseClient.auth.getSession();
            if (sessErr || !session) return showToast('Sesi tidak valid, harap relogin.', 'error');

            const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
            const res = await fetch(`${apiBaseUrl}/api/auth/invite`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${session.access_token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ project_id: order.supabaseId || projectId })
            });

            const data = await res.json();
            if (res.ok) {
                showToast(data.message || 'Tautan aktivasi berhasil dikirim.', 'success');
                order.activation_status = 'invited';
                AdminStore.addAuditLog('INVITE_CUSTOMER', `Mengirim undangan aktivasi ke ${order.email}`);
                renderActiveTab();
            } else {
                showToast(data.error || 'Gagal mengirim undangan.', 'error');
            }
        } catch (err) {
            showToast('Gagal memanggil API: ' + err.message, 'error');
        }
    }

    // Side-by-Side Review Modal
    function openReviewModal(id) {
        const order = STATE.orders.find(o => o.id === id);
        if (!order) return;
        STATE.activeReviewOrder = order;

        document.getElementById('pr-title').innerText = `Rincian Transaksi: ${order.customerName}`;
        document.getElementById('pr-subtitle').innerText = `${order.id} • ${order.packageName || 'Paket Website'}`;

        const content = document.getElementById('pr-content');
        const actions = document.getElementById('pr-actions');
        const payMeta = PAYMENT_METHOD_MAP[order.paymentMethod] || PAYMENT_METHOD_MAP['manual_bank'];

        let leftColHtml = '';
        const isLocalDevEnv = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        if (order.paymentMethod === 'manual_bank') {
            leftColHtml = `
                <div class="space-y-2">
                    <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Bukti Transfer Fisik (Terisolasi & Terenkode Ulang)</span>
                    <div id="pr-proof-container" class="border border-slate-200 rounded-lg p-4 bg-slate-50 text-center text-slate-400 text-xs">
                        ${order.hasProof ? '<i class="fa-solid fa-circle-notch fa-spin mr-1"></i> Memuat pratinjau aman dari server...' : 'Klien memilih pembayaran kode unik otomatis tanpa mengunggah struk.'}
                    </div>
                    <div class="p-2.5 rounded-lg border border-sky-200 bg-sky-50/70 text-[11px] text-sky-900 space-y-1">
                        <div class="flex justify-between">
                            <span>Nominal Harus Diterima:</span>
                            <strong class="font-mono">${fmtIDR(order.expectedAmount || order.total)}</strong>
                        </div>
                        ${order.uniqueCode ? `<div class="flex justify-between text-sky-700"><span>Potongan Kode Unik:</span><span class="font-mono">-Rp ${order.uniqueCode.toLocaleString('id-ID')}</span></div>` : ''}
                        ${order.paidVia ? `<div class="flex justify-between text-emerald-700"><span>Sumber Pelunasan:</span><span class="font-mono">${escapeHtml(order.paidVia)}</span></div>` : ''}
                    </div>
                </div>
            `;
        } else {
            leftColHtml = `
                <div class="space-y-2">
                    <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Integrasi Gateway Otomatis</span>
                    <div class="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2 text-slate-600">
                        <div class="flex items-center gap-2 text-slate-900 font-semibold text-xs">
                            <i class="${payMeta.icon} text-slate-700"></i> Kanal ${payMeta.label}
                        </div>
                        <p class="text-[11px]">Pembayaran ditangani langsung oleh sistem gateway. Struk fisik tidak diperlukan karena tercatat via nomor referensi unik.</p>
                        <div class="pt-2 border-t border-slate-200 font-mono text-[11px] space-y-1">
                            <div>Gateway Ref: <strong class="text-slate-800">${escapeHtml(order.paymentRef || '-')}</strong></div>
                            <div>Akun VA/Toko: <strong class="text-slate-800">${escapeHtml(order.paymentDetail || '-')}</strong></div>
                        </div>

                        ${(isLocalDevEnv && order.status === 'payment_review') ? `
                        <div class="pt-3">
                            <button type="button" data-admin-action="sim-webhook" data-order-id="${escapeHtml(order.id)}" class="w-full py-1.5 px-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded font-medium text-xs transition shadow-xs">
                                <i class="fa-solid fa-bolt"></i> Simulasikan Webhook Settled (Local)
                            </button>
                        </div>
                        ` : ''}
                    </div>
                </div>
            `;
        }

        const rightColHtml = `
            <div class="space-y-3">
                <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Informasi Akun & Tagihan</span>
                <div class="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2 text-[11px]">
                    <div class="flex justify-between border-b border-slate-200 pb-1.5">
                        <span class="text-slate-500">Domain Pesanan:</span>
                        <a href="https://${escapeHtml(order.fullDomain)}" target="_blank" class="font-mono text-brand-600 font-semibold hover:underline">${escapeHtml(order.fullDomain)}</a>
                    </div>
                    <div class="flex justify-between border-b border-slate-200 pb-1.5">
                        <span class="text-slate-500">Kategori Bisnis:</span>
                        <span class="font-medium text-slate-800">${escapeHtml(order.businessType)}</span>
                    </div>
                    <div class="flex justify-between border-b border-slate-200 pb-1.5">
                        <span class="text-slate-500">Paket Layanan:</span>
                        <span class="font-medium text-slate-800">${escapeHtml(order.packageName || 'Paket Website')}</span>
                    </div>
                    <div class="flex justify-between border-b border-slate-200 pb-1.5">
                        <span class="text-slate-500">Nomor WhatsApp:</span>
                        <span class="font-mono text-emerald-700 font-medium">${escapeHtml(order.whatsapp)}</span>
                    </div>
                    <div class="flex justify-between items-baseline pt-1">
                        <span class="text-slate-500 font-medium">Total Tagihan:</span>
                        <span class="font-mono text-sm font-bold text-slate-900">${fmtIDR(order.total)}</span>
                    </div>
                </div>

                <div class="p-2.5 rounded-lg border border-slate-200 bg-white">
                    <span class="text-xs text-slate-500 uppercase tracking-wider block font-medium">Catatan Rekening Pengirim</span>
                    <div class="font-medium text-slate-700 mt-0.5">${escapeHtml(order.senderBank || 'Tidak ada catatan')}</div>
                </div>

                ${order.errorMessage ? `
                <div class="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs">
                    <div class="font-semibold flex items-center gap-1.5 mb-1">
                        <i class="fa-solid fa-triangle-exclamation text-rose-600"></i> Riwayat Error Deploy
                    </div>
                    <div class="font-mono text-[11px] bg-white p-2 rounded border border-rose-200 text-rose-700 break-all">${escapeHtml(order.errorMessage)}</div>
                </div>
                ` : ''}

                ${order.customHtml ? `
                <div>
                    <button type="button" data-admin-action="preview-html" data-order-id="${escapeHtml(order.id)}" class="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium rounded-lg text-xs transition flex items-center justify-center gap-1.5">
                        <i class="fa-solid fa-code text-brand-600"></i> Preview Desain HTML Website
                    </button>
                </div>
                ` : ''}
            </div>
        `;

        content.innerHTML = leftColHtml + rightColHtml;

        if (order.paymentMethod === 'manual_bank' && order.hasProof) {
            loadAdminProofPreview(order);
        }

        const isPendingManualOrReview = ['payment_review', 'awaiting_transfer', 'payment_expired'].includes(order.status);
        actions.innerHTML = `
            <div class="flex items-center gap-2">
                ${isPendingManualOrReview ? `
                <button type="button" data-admin-action="reject-payment" data-order-id="${escapeHtml(order.id)}" class="px-3 py-1.5 text-xs text-rose-600 border border-rose-200 hover:bg-rose-50 rounded-lg font-medium transition">
                    Tolak Pembayaran
                </button>
                <button type="button" data-admin-action="approve-payment" data-order-id="${escapeHtml(order.id)}" class="px-3.5 py-1.5 text-xs bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-medium transition shadow-xs">
                    Verifikasi Lunas & Provisioning
                </button>
                ` : order.status === 'deploy_failed' ? `
                <button type="button" data-admin-action="update-status" data-order-id="${escapeHtml(order.id)}" data-status="live_active" class="px-3.5 py-1.5 text-xs bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-medium transition shadow-xs">
                    <i class="fa-solid fa-rotate-right mr-1"></i> Coba Deploy Ulang
                </button>
                ` : `
                <span class="text-xs text-slate-500">Status: <strong class="text-slate-800">${STATUS_MAP[order.status]?.label || order.status}</strong></span>
                `}
            </div>
            <button type="button" onclick="closeModal('payment-review-modal')" class="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg font-medium">Tutup</button>
        `;

        document.getElementById('payment-review-modal').classList.remove('hidden');
    }

    async function loadAdminProofPreview(order) {
        const proofContainer = document.getElementById('pr-proof-container');
        if (!proofContainer) return;

        if (STATE.activeProofBlobUrl) {
            try { URL.revokeObjectURL(STATE.activeProofBlobUrl); } catch (_) {}
            STATE.activeProofBlobUrl = null;
        }

        if (order.supabaseId && (order.proofObjectKey || STATE.dataSource === 'cloud')) {
            try {
                const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
                const headers = {};
                if (STATE.sessionToken) headers['Authorization'] = `Bearer ${STATE.sessionToken}`;
                const res = await fetch(`${apiBaseUrl}/api/orders/admin/${encodeURIComponent(order.supabaseId)}/proof`, { headers });
                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }
                const blob = await res.blob();
                const blobUrl = URL.createObjectURL(blob);
                STATE.activeProofBlobUrl = blobUrl;

                const img = document.createElement('img');
                img.src = blobUrl;
                img.alt = 'Bukti Transfer Terverifikasi';
                img.className = 'max-h-64 mx-auto rounded object-contain cursor-pointer';
                img.addEventListener('click', () => window.open(blobUrl, '_blank', 'noopener,noreferrer'));

                const openBtn = document.createElement('button');
                openBtn.type = 'button';
                openBtn.className = 'text-[11px] text-brand-600 hover:underline block mx-auto mt-2 font-medium';
                openBtn.textContent = 'Buka Gambar Ukuran Penuh';
                openBtn.addEventListener('click', () => window.open(blobUrl, '_blank', 'noopener,noreferrer'));

                proofContainer.replaceChildren(img, openBtn);
                return;
            } catch (err) {
                proofContainer.textContent = 'Bukti transfer belum dapat dimuat dari storage aman (' + err.message + ').';
                return;
            }
        }

        if (order.proofImageUrl && /^https:\/\/images\.unsplash\.com\//i.test(order.proofImageUrl)) {
            const img = document.createElement('img');
            img.src = order.proofImageUrl;
            img.alt = 'Contoh Bukti Transfer Demo';
            img.className = 'max-h-64 mx-auto rounded object-contain cursor-pointer';
            img.addEventListener('click', () => window.open(order.proofImageUrl, '_blank', 'noopener,noreferrer'));
            proofContainer.replaceChildren(img);
            return;
        }

        proofContainer.textContent = 'Tidak ada file bukti pembayaran terlampir.';
    }

    async function approvePayment(id) {
        const order = STATE.orders.find(o => o.id === id);
        if (!order) return showToast('Pesanan tidak ditemukan.', 'error');

        if (!order.supabaseId) {
            await updateOrderStatus(id, 'paid');
            closeModal('payment-review-modal');
            return;
        }

        const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
        try {
            const headers = { 'Content-Type': 'application/json' };
            if (STATE.sessionToken) headers['Authorization'] = `Bearer ${STATE.sessionToken}`;
            const res = await fetch(`${apiBaseUrl}/api/orders/${encodeURIComponent(order.supabaseId)}/confirm-transfer`, {
                method: 'POST',
                headers,
                body: JSON.stringify({})
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                return showToast(json.error || `Gagal mengonfirmasi transfer (HTTP ${res.status}).`, 'error');
            }

            order.status = json.status || 'approved_for_deploy';
            AdminStore.setOrders(STATE.orders);
            AdminStore.addAuditLog('CONFIRM_TRANSFER', `${order.fullDomain} diverifikasi lunas -> ${order.status}`);
            showToast(json.message || `Pembayaran ${order.fullDomain} berhasil diverifikasi!`, 'success');
            closeModal('payment-review-modal');
            updateBadges();
            renderActiveTab();
        } catch (err) {
            showToast(`Gagal menghubungi Backend API: ${err.message}`, 'error');
        }
    }

    async function rejectPayment(id) {
        const ok = await confirmAction('Tolak Pembayaran', 'Tandai transaksi ini sebagai ditolak (bukti tidak valid atau mutasi bank tidak ditemukan)?');
        if (!ok) return;
        updateOrderStatus(id, 'payment_rejected');
        closeModal('payment-review-modal');
    }

    function triggerSimulatedWebhook(id) {
        const order = STATE.orders.find(o => o.id === id);
        if (!order) return;
        updateOrderStatus(id, 'paid');
        closeModal('payment-review-modal');
        showToast(`Webhook callback sukses. Status pesanan ${order.id} kini Lunas.`, 'success');
    }

    // HTML Preview Modal
    function previewHtmlDesign(id) {
        const order = STATE.orders.find(o => o.id === id);
        if (!order || !order.customHtml) return showToast('HTML belum siap untuk dipratinjau.', 'warning');

        document.getElementById('preview-html-title').innerText = `Preview Desain: ${order.customerName}`;
        document.getElementById('preview-html-domain').innerText = order.fullDomain;

        const frame = document.getElementById('preview-frame');
        frame.srcdoc = order.customHtml;

        document.getElementById('preview-html-modal').classList.remove('hidden');
    }

    // WhatsApp Dispatcher Modal
    function openWAModal(id) {
        const order = STATE.orders.find(o => o.id === id);
        if (!order) return;

        let phone = (order.whatsapp || '').replace(/[^0-9]/g, '');
        if (phone.startsWith('0')) phone = '62' + phone.substring(1);
        if (!phone) phone = '6281234567890';

        const totalFmt = fmtIDR(order.total);
        const pkgName = order.packageName || 'Paket Website';

        const tpls = {
            1: `Halo Bpk/Ibu ${order.customerName},\n\nPembayaran sebesar ${totalFmt} untuk *${pkgName}* (${order.fullDomain}) telah kami terima dan diverifikasi.\n\nSaat ini server VPS sedang memproses konfigurasi dan penerbitan SSL Let's Encrypt. Kami akan mengabari Anda kembali saat website sudah online.\n\nSalam,\n*HatiTiga Web Solutions*`,
            2: `Halo Bpk/Ibu ${order.customerName},\n\nKabar baik, website resmi bisnis Anda di *https://${order.fullDomain}* kini sudah RESMI LIVE!\n\nInformasi Akses:\nDomain: https://${order.fullDomain}\nEmail Pemilik: ${order.email}\n\nTerima kasih atas kepercayaannya,\n*HatiTiga Web Solutions*`,
            3: `Halo Bpk/Ibu ${order.customerName},\n\nMasa aktif domain dan server untuk *${order.fullDomain}* (${pkgName}) akan berakhir dalam 30 hari ke depan. Mohon lakukan perpanjangan tahunan ${totalFmt} agar layanan website tidak terputus.\n\nSalam,\n*HatiTiga Web Solutions*`
        };

        const modal = document.getElementById('wa-modal');
        const sel = document.getElementById('wa-select-template');
        const txt = document.getElementById('wa-body-text');
        const btn = document.getElementById('btn-submit-wa');

        txt.value = tpls[1];
        sel.onchange = () => { txt.value = tpls[sel.value]; };

        btn.onclick = () => {
            const encoded = encodeURIComponent(txt.value);
            window.open(`https://wa.me/${phone}?text=${encoded}`, '_blank');
            modal.classList.add('hidden');
            AdminStore.addAuditLog('WA_DISPATCH', `Mengirim pesan WhatsApp ke ${order.whatsapp} (${order.fullDomain})`);
        };

        modal.classList.remove('hidden');
    }

    // ==========================================
    // 2. PENDING UPDATES VIEW
    // ==========================================
    function renderPendingUpdatesView(container) {
        let pending = STATE.orders.filter(o => o.status === 'paid' || o.status === 'in_progress' || o.status === 'approved_for_deploy');

        if (STATE.searchQuery) {
            const q = STATE.searchQuery.toLowerCase();
            pending = pending.filter(p => 
                (p.customerName && p.customerName.toLowerCase().includes(q)) ||
                (p.fullDomain && p.fullDomain.toLowerCase().includes(q)) ||
                (p.whatsapp && p.whatsapp.includes(q)) ||
                (p.id && p.id.toLowerCase().includes(q))
            );
        }

        if (pending.length === 0) {
            container.innerHTML = `
                <div class="bg-white rounded-xl border border-slate-200 p-10 text-center max-w-md mx-auto fade-in shadow-2xs">
                    <i class="fa-solid fa-circle-check text-2xl text-emerald-500 mb-2 block"></i>
                    <h3 class="font-semibold text-sm text-slate-900">${STATE.searchQuery ? 'Tidak Ada Hasil' : 'Antrean Bersih'}</h3>
                    <p class="text-xs text-slate-500 mt-1">${STATE.searchQuery ? `Tidak ada antrean yang cocok dengan pencarian "${escapeHtml(STATE.searchQuery)}".` : 'Tidak ada situs yang menunggu perakitan VPS saat ini.'}</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="bg-white rounded-xl border border-slate-200 overflow-hidden fade-in shadow-2xs">
                <div class="p-4 border-b border-slate-200">
                    <h3 class="font-semibold text-sm text-slate-900">Antrean Perakitan VPS & Deployment (${pending.length})</h3>
                    <p class="text-xs text-slate-500">Kelola provisioning server aaPanel dan verifikasi domain sebelum diluncurkan.</p>
                </div>
                <div class="divide-y divide-slate-100 text-xs">
                    ${pending.map(p => `
                    <div class="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div>
                            <div class="flex items-center gap-2 mb-1">
                                <span class="font-mono text-slate-500 font-semibold">${p.id}</span>
                                <span class="px-2 py-0.5 rounded text-xs font-medium border ${STATUS_MAP[p.status]?.badge}">
                                    ${STATUS_MAP[p.status]?.label}
                                </span>
                                <span class="text-xs text-slate-500 font-mono">${escapeHtml(p.packageName || 'Paket Website')}</span>
                            </div>
                            <div class="font-medium text-slate-900 text-sm">${escapeHtml(p.customerName)} — <span class="font-mono text-brand-600">${escapeHtml(p.fullDomain)}</span></div>
                            <div class="text-xs text-slate-500 mt-0.5">WhatsApp: ${escapeHtml(p.whatsapp)} &bull; Nilai: ${fmtIDR(p.total)}</div>
                        </div>
                        <div class="flex items-center gap-2">
                            ${p.customHtml ? `
                            <button type="button" data-admin-action="preview-html" data-order-id="${escapeHtml(p.id)}" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium text-xs transition">
                                <i class="fa-solid fa-code text-brand-600 mr-1"></i> Preview HTML
                            </button>
                            ` : ''}
                            <button type="button" data-admin-action="update-status" data-order-id="${escapeHtml(p.id)}" data-status="live_active" class="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-medium text-xs transition shadow-xs">
                                Selesai & Terbitkan (LIVE)
                            </button>
                        </div>
                    </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    // ==========================================
    // 3. RADAR EXPIRE VIEW
    // ==========================================
    function renderRadarView(container) {
        const now = new Date();
        let radarList = STATE.orders.map(o => {
            let expDate = o.expiresAt ? new Date(o.expiresAt) : null;
            if (!expDate || Number.isNaN(expDate.getTime())) {
                expDate = new Date(o.createdAt || Date.now());
                expDate.setFullYear(expDate.getFullYear() + (o.durationYears || 1));
            }
            let daysLeft = Math.ceil((expDate - now) / (1000 * 60 * 60 * 24));
            return { ...o, expDate, daysLeft };
        }).sort((a,b) => a.daysLeft - b.daysLeft);

        if (STATE.searchQuery) {
            const q = STATE.searchQuery.toLowerCase();
            radarList = radarList.filter(o => 
                (o.customerName && o.customerName.toLowerCase().includes(q)) ||
                (o.fullDomain && o.fullDomain.toLowerCase().includes(q)) ||
                (o.packageName && o.packageName.toLowerCase().includes(q))
            );
        }

        const expiringSoon = radarList.filter(o => o.daysLeft <= 30);

        container.innerHTML = `
            <div class="bg-white rounded-xl border border-slate-200 overflow-hidden fade-in shadow-2xs">
                <div class="p-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                        <h3 class="font-semibold text-sm text-slate-900">Radar Kedaluwarsa Domain & Server (H-30)</h3>
                        <p class="text-xs text-slate-500">Terdapat <strong>${expiringSoon.length}</strong> domain yang memerlukan notifikasi retensi tahunan.</p>
                    </div>
                </div>
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                                <th class="p-3">Domain</th>
                                <th class="p-3">Klien</th>
                                <th class="p-3">Paket</th>
                                <th class="p-3">Tanggal Expire</th>
                                <th class="p-3 text-center">Sisa Waktu</th>
                                <th class="p-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            ${radarList.length === 0 ? `
                            <tr>
                                <td colspan="6" class="p-8 text-center text-slate-400">
                                    Tidak ada domain yang cocok dengan pencarian.
                                </td>
                            </tr>
                            ` : radarList.slice(0, 15).map(o => `
                            <tr class="hover:bg-slate-50/70 transition ${o.daysLeft <= 30 ? 'bg-rose-50/20' : ''}">
                                <td class="p-3 font-mono font-medium text-brand-600">${escapeHtml(o.fullDomain)}</td>
                                <td class="p-3 font-medium text-slate-900">${escapeHtml(o.customerName)}</td>
                                <td class="p-3 text-slate-600 font-mono">${escapeHtml(o.packageName || 'Paket Website')}</td>
                                <td class="p-3 text-slate-600 font-mono">${fmtDateID(o.expDate)}</td>
                                <td class="p-3 text-center">
                                    <span class="px-2 py-0.5 rounded text-xs font-mono font-semibold ${o.daysLeft <= 30 ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'}">
                                        ${o.daysLeft <= 0 ? 'EXPIRED' : o.daysLeft + ' Hari'}
                                    </span>
                                </td>
                                <td class="p-3 text-right">
                                    <button type="button" data-admin-action="open-wa" data-order-id="${escapeHtml(o.id)}" class="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition">
                                        <i class="fa-brands fa-whatsapp"></i> Ingatkan
                                    </button>
                                </td>
                            </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ==========================================
    // 4. TEMPLATES VIEW
    // ==========================================
    function renderTemplatesView(container) {
        let templates = [
            { id: 'agriorganic', name: 'AgriOrganic Supply', cat: 'F&B & Komoditas', desc: 'Template landing page organik dan komoditas pertanian siap ekspor.', file: 'agriorganic/v1.html' },
            { id: 'brew_haven', name: 'Brew Haven Coffee', cat: 'Cafe & F&B', desc: 'Desain elegan kafe modern, rosteri kopi, dan reservasi meja WhatsApp.', file: 'brewhaven/v1.html' },
            { id: 'corptrust', name: 'CorpTrust Partner', cat: 'Jasa & Konsultan', desc: 'Profil perusahaan kredibel untuk kantor hukum, notaris, dan konsultan.', file: 'corptrust/v1.html' },
            { id: 'lokalonlineshop', name: 'Lokal Online Shop', cat: 'UMKM Retail', desc: 'Katalog etalase produk UMKM cepat saji dengan checkout WhatsApp.', file: 'lokalonlineshop/v1.html' },
            { id: 'globaltrade', name: 'GlobalTrade Export', cat: 'Ekspor & Logistik', desc: 'Company profile multibahasa dengan form inquiry kontainer internasional.', file: 'globaltrade/v1.html' }
        ];

        if (STATE.searchQuery) {
            const q = STATE.searchQuery.toLowerCase();
            templates = templates.filter(t => 
                t.name.toLowerCase().includes(q) ||
                t.cat.toLowerCase().includes(q) ||
                t.desc.toLowerCase().includes(q)
            );
        }

        if (templates.length === 0) {
            container.innerHTML = `
                <div class="bg-white rounded-xl border border-slate-200 p-10 text-center max-w-md mx-auto fade-in shadow-2xs">
                    <i class="fa-solid fa-shapes text-2xl text-slate-400 mb-2 block"></i>
                    <h3 class="font-semibold text-sm text-slate-900">Template Tidak Ditemukan</h3>
                    <p class="text-xs text-slate-500 mt-1">Tidak ada master template yang cocok dengan pencarian "${escapeHtml(STATE.searchQuery)}".</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 fade-in">
                ${templates.map(t => `
                <div class="p-4 bg-white rounded-xl border border-slate-200 space-y-2 shadow-2xs">
                    <div class="flex justify-between items-start">
                        <h4 class="font-semibold text-xs text-slate-900">${t.name}</h4>
                        <span class="text-xs font-mono bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200">Aktif</span>
                    </div>
                    <p class="text-xs text-slate-500 leading-relaxed">${t.desc}</p>
                    <div class="text-xs font-mono text-slate-500 pt-2 border-t border-slate-100 flex items-center justify-between">
                        <span>Kategori: ${t.cat}</span>
                        <a href="templates/${t.file}" target="_blank" class="text-brand-600 hover:underline font-semibold">Preview <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i></a>
                    </div>
                </div>
                `).join('')}
            </div>
        `;
    }

    // ==========================================
    // 5. CUSTOMERS VIEW
    // ==========================================
    function renderCustomersView(container) {
        let list = [...STATE.orders];
        if (STATE.searchQuery) {
            const q = STATE.searchQuery.toLowerCase();
            list = list.filter(o => 
                (o.customerName && o.customerName.toLowerCase().includes(q)) ||
                (o.fullDomain && o.fullDomain.toLowerCase().includes(q)) ||
                (o.email && o.email.toLowerCase().includes(q)) ||
                (o.whatsapp && o.whatsapp.includes(q)) ||
                (o.businessType && o.businessType.toLowerCase().includes(q))
            );
        }

        container.innerHTML = `
            <div class="bg-white rounded-xl border border-slate-200 overflow-hidden fade-in shadow-2xs">
                <div class="p-4 border-b border-slate-200 flex justify-between items-center">
                    <div>
                        <h3 class="font-semibold text-sm text-slate-900">Direktori Klien & Aset Usaha (${list.length})</h3>
                        <p class="text-xs text-slate-500">Database identitas pemilik domain dan informasi bisnis.</p>
                    </div>
                </div>
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                                <th class="p-3">Nama Klien</th>
                                <th class="p-3">Domain Resmi</th>
                                <th class="p-3">Email Akun</th>
                                <th class="p-3">WhatsApp</th>
                                <th class="p-3">Kategori Usaha</th>
                                <th class="p-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            ${list.length === 0 ? `
                            <tr>
                                <td colspan="6" class="p-8 text-center text-slate-400">
                                    Tidak ada klien yang cocok dengan kriteria pencarian.
                                </td>
                            </tr>
                            ` : list.map(c => `
                            <tr class="hover:bg-slate-50/70 transition">
                                <td class="p-3 font-medium text-slate-900">${escapeHtml(c.customerName)}</td>
                                <td class="p-3 font-mono text-brand-600 font-semibold">${escapeHtml(c.fullDomain)}</td>
                                <td class="p-3 text-slate-600">${escapeHtml(c.email)}</td>
                                <td class="p-3 font-mono text-slate-700">${escapeHtml(c.whatsapp)}</td>
                                <td class="p-3 text-slate-500">${escapeHtml(c.businessType)}</td>
                                <td class="p-3 text-right">
                                    <button type="button" data-admin-action="open-wa" data-order-id="${escapeHtml(c.id)}" class="p-1 text-slate-400 hover:text-emerald-600 rounded transition" title="Hubungi Klien">
                                        <i class="fa-brands fa-whatsapp text-sm"></i>
                                    </button>
                                </td>
                            </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ==========================================
    // 5b. BANK MUTATIONS RECONCILIATION VIEW
    // ==========================================
    async function syncBankMutationsFromServer() {
        if (!STATE.sessionToken || STATE.dataSource !== 'cloud') return;
        try {
            const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
            const res = await fetch(`${apiBaseUrl}/api/orders/admin/bank-mutations?status=open`, {
                headers: { 'Authorization': `Bearer ${STATE.sessionToken}` }
            });
            if (!res.ok) return;
            const json = await res.json();
            STATE.bankMutations = Array.isArray(json.data) ? json.data : [];
            STATE.mutationCandidates = Array.isArray(json.candidates) ? json.candidates : [];
            STATE.mutationsLoaded = true;
            updateBadges();
            if (STATE.currentTab === 'bank_mutations') {
                const area = document.getElementById('content-area');
                if (area) renderBankMutationsView(area);
            }
        } catch (err) {
            console.warn('[Bank Mutations Sync Error]:', err.message);
        }
    }

    async function matchBankMutation(mutationId, projectId) {
        if (!mutationId || !projectId) {
            return showToast('Pilih pesanan tujuan terlebih dahulu.', 'warning');
        }
        const ok = await confirmAction('Cocokkan Mutasi Bank', 'Tandai mutasi bank ini cocok dengan pesanan terpilih dan jalankan provisioning otomatis?');
        if (!ok) return;

        const apiBaseUrl = typeof window.getBackendApiUrl === 'function' ? window.getBackendApiUrl() : 'http://localhost:5000';
        try {
            const res = await fetch(`${apiBaseUrl}/api/orders/admin/bank-mutations/${encodeURIComponent(mutationId)}/match`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${STATE.sessionToken}`
                },
                body: JSON.stringify({ projectId })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                return showToast(json.error || 'Gagal mencocokkan mutasi.', 'error');
            }
            showToast(json.message || 'Mutasi berhasil dicocokkan dan pesanan aktif!', 'success');
            await syncBankMutationsFromServer();
            const fresh = await syncCloudOrders();
            if (Array.isArray(fresh)) STATE.orders = fresh;
            updateBadges();
            renderActiveTab();
        } catch (err) {
            showToast('Koneksi Backend API gagal: ' + err.message, 'error');
        }
    }

    function renderBankMutationsView(container) {
        if (!STATE.mutationsLoaded && STATE.sessionToken && STATE.dataSource === 'cloud') {
            syncBankMutationsFromServer();
        }

        let rows = Array.isArray(STATE.bankMutations) ? [...STATE.bankMutations] : [];
        if (STATE.searchQuery) {
            const q = STATE.searchQuery.toLowerCase();
            rows = rows.filter(m =>
                (m.description && m.description.toLowerCase().includes(q)) ||
                (m.provider_mutation_id && m.provider_mutation_id.toLowerCase().includes(q)) ||
                String(m.amount || '').includes(q)
            );
        }

        const candidates = Array.isArray(STATE.mutationCandidates) && STATE.mutationCandidates.length > 0
            ? STATE.mutationCandidates
            : STATE.orders.filter(o => ['awaiting_transfer', 'payment_review', 'payment_expired'].includes(o.status)).map(o => ({
                id: o.supabaseId || o.id,
                domain_name: o.fullDomain,
                expected_amount: o.expectedAmount || o.total,
                status: o.status
            }));

        const root = document.createElement('div');
        root.className = 'bg-white rounded-xl border border-slate-200 overflow-hidden fade-in shadow-2xs';

        const header = document.createElement('div');
        header.className = 'p-4 border-b border-slate-200 flex items-center justify-between';
        const headerText = document.createElement('div');
        const h3 = document.createElement('h3');
        h3.className = 'font-semibold text-sm text-slate-900';
        h3.textContent = `Antrean Mutasi Belum Cocok / Ambigu (${rows.length})`;
        const pSub = document.createElement('p');
        pSub.className = 'text-xs text-slate-500';
        pSub.textContent = 'Pembayaran transfer bank dari Moota yang nominalnya dibulatkan pembeli atau cocok lebih dari 1 pesanan.';
        headerText.append(h3, pSub);

        const refreshBtn = document.createElement('button');
        refreshBtn.type = 'button';
        refreshBtn.className = 'px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition';
        refreshBtn.textContent = 'Segarkan Mutasi';
        refreshBtn.addEventListener('click', syncBankMutationsFromServer);
        header.append(headerText, refreshBtn);
        root.appendChild(header);

        if (rows.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'p-10 text-center text-xs text-slate-500';
            empty.textContent = 'Semua mutasi masuk sudah cocok otomatis. Tidak ada antrean pengecualian saat ini.';
            root.appendChild(empty);
            container.replaceChildren(root);
            return;
        }

        const tableWrap = document.createElement('div');
        tableWrap.className = 'overflow-x-auto';
        const table = document.createElement('table');
        table.className = 'w-full text-left border-collapse text-xs';

        const thead = document.createElement('thead');
        const headTr = document.createElement('tr');
        headTr.className = 'bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase';
        ['Tanggal / ID', 'Nominal Masuk', 'Berita / Deskripsi Bank', 'Status', 'Cocokkan ke Pesanan'].forEach((label) => {
            const th = document.createElement('th');
            th.className = 'p-3';
            th.textContent = label;
            headTr.appendChild(th);
        });
        thead.appendChild(headTr);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        tbody.className = 'divide-y divide-slate-100';

        rows.forEach((m) => {
            const tr = document.createElement('tr');
            tr.className = 'hover:bg-slate-50/70 transition';

            const tdDate = document.createElement('td');
            tdDate.className = 'p-3 whitespace-nowrap font-mono text-slate-600';
            tdDate.textContent = `${fmtDateID(m.mutation_at || m.created_at)} • ${m.provider_mutation_id || '-'}`;

            const tdAmt = document.createElement('td');
            tdAmt.className = 'p-3 whitespace-nowrap font-mono font-bold text-slate-900';
            tdAmt.textContent = fmtIDR(m.amount);

            const tdDesc = document.createElement('td');
            tdDesc.className = 'p-3 text-slate-700 max-w-xs break-words';
            tdDesc.textContent = m.description || '-';

            const tdStatus = document.createElement('td');
            tdStatus.className = 'p-3 whitespace-nowrap';
            const badge = document.createElement('span');
            badge.className = m.match_status === 'ambiguous'
                ? 'px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 font-semibold'
                : 'px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold';
            badge.textContent = m.match_status;
            tdStatus.appendChild(badge);

            const tdAction = document.createElement('td');
            tdAction.className = 'p-3 whitespace-nowrap';
            const wrap = document.createElement('div');
            wrap.className = 'flex items-center gap-2';

            const sel = document.createElement('select');
            sel.className = 'px-2 py-1 bg-white border border-slate-200 rounded text-xs text-slate-800 max-w-[220px]';
            const defOpt = document.createElement('option');
            defOpt.value = '';
            defOpt.textContent = '-- Pilih Pesanan --';
            sel.appendChild(defOpt);
            candidates.forEach((cand) => {
                const opt = document.createElement('option');
                opt.value = cand.id;
                const candAmt = Number(cand.expected_amount || cand.live_content?.expectedAmount || 0);
                opt.textContent = `${cand.domain_name} (${fmtIDR(candAmt)})`;
                sel.appendChild(opt);
            });

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'px-3 py-1 bg-brand-600 hover:bg-brand-700 text-white rounded font-medium text-xs transition';
            btn.textContent = 'Cocokkan';
            btn.addEventListener('click', () => matchBankMutation(m.id, sel.value));

            wrap.append(sel, btn);
            tdAction.appendChild(wrap);
            tr.append(tdDate, tdAmt, tdDesc, tdStatus, tdAction);
            tbody.appendChild(tr);
        });

        table.appendChild(tbody);
        tableWrap.appendChild(table);
        root.appendChild(tableWrap);
        container.replaceChildren(root);
    }

    // ==========================================
    // 6. AUDIT TRAIL LOG VIEW (APPEND-ONLY)
    // ==========================================
    function renderAuditLogView(container) {
        if (!STATE.auditLogsLoaded && STATE.sessionToken) {
            syncAuditLogsFromServer();
        }
        let logs = AdminStore.getAuditTrail();
        if (STATE.searchQuery) {
            const q = STATE.searchQuery.toLowerCase();
            logs = logs.filter(l => 
                (l.action && l.action.toLowerCase().includes(q)) ||
                (l.detail && l.detail.toLowerCase().includes(q))
            );
        }

        container.innerHTML = `
            <div class="bg-white rounded-xl border border-slate-200 overflow-hidden fade-in shadow-2xs">
                <div class="p-4 border-b border-slate-200 flex justify-between items-center">
                    <div>
                        <h3 class="font-semibold text-sm text-slate-900">Rekam Jejak Operasional Admin (Append-Only)</h3>
                        <p class="text-xs text-slate-500">Audit trail permanen verifikasi pembayaran, deploy, dan perubahan status layanan.</p>
                    </div>
                    <button onclick="syncAuditLogsFromServer()" class="text-xs text-brand-600 hover:underline font-medium flex items-center gap-1">
                        <i class="fa-solid fa-rotate-right text-[10px]"></i> Segarkan Log
                    </button>
                </div>
                <div class="divide-y divide-slate-100 text-xs font-mono">
                    ${logs.length === 0 ? `
                    <div class="p-8 text-center text-slate-400">
                        ${STATE.searchQuery ? `Tidak ada aktivitas audit trail yang cocok dengan pencarian "${escapeHtml(STATE.searchQuery)}".` : 'Belum ada aktivitas tercatat.'}
                    </div>
                    ` : logs.map(l => `
                    <div class="p-3 flex items-center justify-between hover:bg-slate-50/60 transition">
                        <div class="space-y-0.5">
                            <span class="font-semibold text-slate-800 text-xs">${escapeHtml(l.action)}</span>
                            <div class="text-slate-500 text-xs font-sans">${escapeHtml(l.detail)}${l.actorEmail ? ` <span class="text-slate-400">(${escapeHtml(l.actorEmail)})</span>` : ''}</div>
                        </div>
                        <span class="text-xs text-slate-400 whitespace-nowrap ml-4">${new Date(l.timestamp).toLocaleString('id-ID')}</span>
                    </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    // Export CSV
    function exportCSV() {
        const orders = STATE.orders;
        if (orders.length === 0) return showToast('Tidak ada data untuk diekspor.', 'warning');

        let csv = 'ID,Nama Klien,Email,WhatsApp,Domain,Kategori,Paket,Metode Bayar,Ref ID,Total,Status,Tanggal\n';
        orders.forEach(o => {
            csv += `"${o.id}","${(o.customerName || '').replace(/"/g, '""')}","${o.email || ''}","${o.whatsapp || ''}","${o.fullDomain || ''}","${o.businessType || ''}","${o.packageName || ''}","${o.paymentMethod || ''}","${o.paymentRef || ''}",${o.total},"${o.status}","${o.createdAt}"\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `HatiTiga_Orders_${Date.now()}.csv`;
        link.click();
        showToast('Berkas CSV berhasil diunduh.', 'success');
    }

    function resetToDefaultData() {
        confirmAction('Reset Data Demo', 'Kembalikan data lokal ke dataset awal?').then(ok => {
            if (!ok) return;
            localStorage.removeItem('htws_orders_v1');
            localStorage.removeItem('htws_admin_audit_trail');
            showToast('Data demo lokal di-reset.', 'success');
            setDataSource('demo');
        });
    }

    function handleLogout() {
        if (window.supabaseClient) {
            window.supabaseClient.auth.signOut().then(() => {
                window.location.href = 'login.html';
            });
        } else {
            window.location.href = 'index.html';
        }
    }

    const handleGlobalSearch = debounce((query) => {
        STATE.searchQuery = query;
        STATE.page = 1;
        renderActiveTab();
    }, 150);

    document.addEventListener('keydown', (e) => {
        if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
            e.preventDefault();
            const search = document.getElementById('global-search-input');
            if (search) search.focus();
        }
        if (e.key === 'Escape') {
            closeModal('sop-modal');
            closeModal('payment-review-modal');
            closeModal('confirm-modal');
            closeModal('prompt-modal');
            closeModal('wa-modal');
            closeModal('font-settings-modal');
            closeModal('preview-html-modal');
        }
    });

    // =========================================================================
    // INITIALIZATION & SUPABASE AUTH VERIFICATION
    // =========================================================================
    window.addEventListener('DOMContentLoaded', async () => {
        initFontPreference();

        // 0. Setup Backdrop Click-to-Close pada semua modal
        const modalIds = ['confirm-modal', 'prompt-modal', 'sop-modal', 'payment-review-modal', 'wa-modal', 'font-settings-modal', 'preview-html-modal'];
        modalIds.forEach(id => {
            const modalEl = document.getElementById(id);
            if (modalEl) {
                modalEl.addEventListener('click', (e) => {
                    if (e.target === modalEl) {
                        closeModal(id);
                    }
                });
            }
        });

        // 1. Auth Guard (Strict Supabase JWT RBAC)
        if (window.supabaseClient) {
            try {
                const { data: { session }, error: sessionError } = await window.supabaseClient.auth.getSession();

                if (!session || sessionError) {
                    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
                    const urlParams = new URLSearchParams(window.location.search);
                    if (!isLocalhost || urlParams.get('dev') !== 'true') {
                        console.warn('[Auth] Tidak ada sesi admin aktif. Mengalihkan ke login...');
                        window.location.href = 'login.html';
                        return;
                    }
                } else {
                    const { data: { user } } = await window.supabaseClient.auth.getUser();
                    const isAdmin = user && user.app_metadata && user.app_metadata.role === 'admin';

                    if (!isAdmin) {
                        showToast('Akses Ditolak: Akun Anda bukan Administrator.', 'error');
                        setTimeout(() => { window.location.href = 'login.html'; }, 1000);
                        return;
                    }

                    STATE.sessionToken = session.access_token;
                    STATE.user = user;

                    const emailEl = document.getElementById('admin-user-email');
                    if (emailEl) emailEl.innerText = user.email || 'Admin';
                }
            } catch (authErr) {
                console.warn('[Auth] Auth guard check error:', authErr);
                window.location.href = 'login.html';
                return;
            }

            // Setup Realtime WebSocket Listener (Aktif realtime mendengarkan perubahan tabel projects)
            try {
                window.supabaseClient
                    .channel('admin-orders-channel')
                    .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, async (payload) => {
                        console.log('[Supabase Realtime Event]:', payload);
                        if (STATE.dataSource === 'cloud') {
                            const fresh = await syncCloudOrders();
                            if (fresh.length > 0) {
                                STATE.orders = fresh;
                                updateBadges();
                                renderActiveTab();
                                showToast('Data disinkronkan secara real-time via Supabase WebSocket.', 'info');
                            }
                        }
                    })
                    .subscribe();
            } catch (rtErr) {
                console.warn('[Realtime] Subscription error:', rtErr);
            }
        }

        // 2. Load Initial Data
        await setDataSource('cloud');
        syncBankMutationsFromServer();
        checkAgentHeartbeat();
    });

    // Delegated Action Dispatcher (mencegah inline onclick XSS pada atribut DOM dinamis)
    document.addEventListener('click', (e) => {
        const el = e.target.closest('[data-admin-action]');
        if (!el) return;
        const action = el.getAttribute('data-admin-action');
        const orderId = el.getAttribute('data-order-id');

        if (action === 'apply-font') {
            applyFont(el.getAttribute('data-font-id'), true);
        } else if (action === 'open-review') {
            openReviewModal(orderId);
        } else if (action === 'approve-payment') {
            approvePayment(orderId);
        } else if (action === 'reject-payment') {
            rejectPayment(orderId);
        } else if (action === 'update-status') {
            updateOrderStatus(orderId, el.getAttribute('data-status'));
        } else if (action === 'invite-customer') {
            inviteCustomer(orderId);
        } else if (action === 'open-wa') {
            openWAModal(orderId);
        } else if (action === 'force-redeploy') {
            const ord = STATE.orders.find(o => o.id === orderId);
            triggerForceReDeploy(orderId, ord?.fullDomain || '', el);
        } else if (action === 'preview-html') {
            previewHtmlDesign(orderId);
        } else if (action === 'sim-webhook') {
            triggerSimulatedWebhook(orderId);
        } else if (action === 'change-page') {
            const p = parseInt(el.getAttribute('data-page'), 10);
            if (!Number.isNaN(p) && p >= 1) changePage(p);
        }
    });

    document.addEventListener('change', (e) => {
        const el = e.target.closest('[data-admin-change]');
        if (!el) return;
        if (el.getAttribute('data-admin-change') === 'toggle-order') {
            toggleOrderSelection(el.getAttribute('data-order-id'));
        }
    });

// Explicit window bindings for inline HTML event handlers
if (typeof window !== 'undefined') {
    window.STATE = STATE;
    window.FONT_PRESETS = FONT_PRESETS;
    window.showToast = showToast;
    window.confirmAction = confirmAction;
    window.promptAction = promptAction;
    window.closeModal = closeModal;
    window.toggleSidebar = toggleSidebar;
    window.switchTab = switchTab;
    window.changePage = changePage;
    window.setFilterStatus = setFilterStatus;
    window.setFilterBusinessType = setFilterBusinessType;
    window.setFilterPaymentMethod = setFilterPaymentMethod;
    window.handleGlobalSearch = handleGlobalSearch;
    window.toggleSelectAll = toggleSelectAll;
    window.toggleOrderSelection = toggleOrderSelection;
    window.clearSelectedOrders = clearSelectedOrders;
    window.bulkUpdateStatus = bulkUpdateStatus;
    window.updateOrderStatus = updateOrderStatus;
    window.triggerForceReDeploy = triggerForceReDeploy;
    window.triggerSimulatedWebhook = triggerSimulatedWebhook;
    window.openReviewModal = openReviewModal;
    window.approvePayment = approvePayment;
    window.rejectPayment = rejectPayment;
    window.previewHtmlDesign = previewHtmlDesign;
    window.openWAModal = openWAModal;
    window.openSOPModal = openSOPModal;
    window.openFontSettingsModal = openFontSettingsModal;
    window.applyFont = applyFont;
    window.resetFontToDefault = resetFontToDefault;
    window.inviteCustomer = inviteCustomer;
    window.exportCSV = exportCSV;
    window.setDataSource = setDataSource;
    window.resetToDefaultData = resetToDefaultData;
    window.syncAuditLogsFromServer = syncAuditLogsFromServer;
    window.handleLogout = handleLogout;
}
