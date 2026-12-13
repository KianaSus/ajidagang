const { JSDOM } = require('jsdom');

// Validasi nilai warna CSS (HEX 3/6/8 digit, RGB, RGBA, HSL, HSLA)
const COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$|^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)$|^hsla?\(\s*\d+\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(?:,\s*[\d.]+\s*)?\)$/;

// Validasi nilai font-family CSS yang aman (tanpa titik koma, kurung kurawal, url, atau tag)
const FONT_FAMILY_REGEX = /^[a-zA-Z0-9\s,'"-]{1,80}$/;

// Validasi nama CSS variable (:root)
const VAR_NAME_REGEX = /^--[a-zA-Z0-9_-]+$/;

// Validasi ketat ID analitik & verifikasi pihak ketiga (mencegah injeksi skrip bebas)
const GA4_ID_REGEX = /^G-[A-Z0-9]{6,15}$/;
const GTM_ID_REGEX = /^GTM-[A-Z0-9]{5,12}$/;
const META_PIXEL_ID_REGEX = /^\d{10,20}$/;
const GSC_VERIFICATION_REGEX = /^[A-Za-z0-9_-]{10,120}$/;

function safeJsonForScript(data) {
    return JSON.stringify(data)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026');
}

/**
 * Validasi dan sanitasi URL untuk mencegah injeksi javascript:, data:, atau vbscript:
 */
function sanitizeUrl(rawUrl, allowedProtocols = ['https:', 'http:'], options = {}) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();

    if (options.allowHash && /^#[a-zA-Z0-9_-]{1,64}$/.test(trimmed)) {
        return trimmed;
    }

    // Izinkan path lokal relatif terpercaya (seperti /uploads/, /products/, atau ./assets/)
    if (trimmed.startsWith('/uploads/') || trimmed.startsWith('./') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
        if (/[\x00-\x1F\x7F"<>\\]/.test(trimmed)) return null;
        return trimmed;
    }

    try {
        const parsed = new URL(trimmed);
        if (allowedProtocols.includes(parsed.protocol.toLowerCase())) {
            return parsed.toString();
        }
    } catch {
        // URL absolut tidak valid
    }
    return null;
}

function injectValidatedIntegrations(doc, integrations = {}) {
    if (!doc.head || !integrations || typeof integrations !== 'object') return;

    const gscToken = String(integrations.google_site_verification || '').trim();
    if (GSC_VERIFICATION_REGEX.test(gscToken) && !doc.querySelector('meta[name="google-site-verification"]')) {
        const metaGsc = doc.createElement('meta');
        metaGsc.setAttribute('name', 'google-site-verification');
        metaGsc.setAttribute('content', gscToken);
        doc.head.appendChild(metaGsc);
    }

    const ga4Id = String(integrations.ga4_measurement_id || '').trim();
    if (GA4_ID_REGEX.test(ga4Id) && !doc.querySelector('#wd-ga4-loader')) {
        const gaLoader = doc.createElement('script');
        gaLoader.id = 'wd-ga4-loader';
        gaLoader.setAttribute('async', '');
        gaLoader.setAttribute('src', `https://www.googletagmanager.com/gtag/js?id=${ga4Id}`);
        doc.head.appendChild(gaLoader);

        const gaInit = doc.createElement('script');
        gaInit.id = 'wd-ga4-init';
        gaInit.textContent = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4Id}');`;
        doc.head.appendChild(gaInit);
    }

    const gtmId = String(integrations.gtm_container_id || '').trim();
    if (GTM_ID_REGEX.test(gtmId) && !doc.querySelector('#wd-gtm-init')) {
        const gtmScript = doc.createElement('script');
        gtmScript.id = 'wd-gtm-init';
        gtmScript.textContent = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`;
        doc.head.appendChild(gtmScript);
    }

    const pixelId = String(integrations.meta_pixel_id || '').trim();
    if (META_PIXEL_ID_REGEX.test(pixelId) && !doc.querySelector('#wd-meta-pixel')) {
        const fbScript = doc.createElement('script');
        fbScript.id = 'wd-meta-pixel';
        fbScript.textContent = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');`;
        doc.head.appendChild(fbScript);
    }
}

/**
 * Pure compiler: Merakit template master HTML + delta overrides menjadi HTML siap saji
 */
function compileSiteHtml(masterHtml, siteData = {}, projectMeta = {}) {
    if (!masterHtml || typeof masterHtml !== 'string') {
        throw new Error('Master HTML template wajib berupa string valid.');
    }

    const dom = new JSDOM(masterHtml);
    const doc = dom.window.document;
    const overrides = (siteData && typeof siteData.overrides === 'object' && siteData.overrides) ? siteData.overrides : {};
    const theme = (siteData && typeof siteData.theme === 'object' && siteData.theme) ? siteData.theme : {};
    const hiddenSections = Array.isArray(siteData.hidden_sections) ? siteData.hidden_sections : [];
    const keepEditorAttributes = Boolean(projectMeta && projectMeta.keepEditorAttributes);

    // 1. Sembunyikan/Hapus Bagian Opsional (Section Toggles)
    hiddenSections.forEach(secName => {
        if (!secName || typeof secName !== 'string') return;
        const cleanSec = secName.trim().toLowerCase();
        if (!/^[a-z0-9_-]{1,64}$/.test(cleanSec)) return;
        const targets = doc.querySelectorAll(`[data-section="${cleanSec}"]`);
        targets.forEach(el => el.remove());
    });

    // 2. Terapkan Variabel CSS Tema dengan Validasi Regex Ketat
    const validCssRules = [];
    for (const [varName, rawVal] of Object.entries(theme)) {
        if (!VAR_NAME_REGEX.test(varName) || typeof rawVal !== 'string') continue;
        const trimmedVal = rawVal.trim();
        if (varName.startsWith('--font-')) {
            if (FONT_FAMILY_REGEX.test(trimmedVal) && !/url\s*\(/i.test(trimmedVal)) {
                validCssRules.push(`${varName}: ${trimmedVal} !important;`);
            }
        } else if (COLOR_REGEX.test(trimmedVal)) {
            validCssRules.push(`${varName}: ${trimmedVal} !important;`);
        }
    }

    if (validCssRules.length > 0) {
        let styleTag = doc.querySelector('#webdagang-custom-theme');
        if (!styleTag) {
            styleTag = doc.createElement('style');
            styleTag.id = 'webdagang-custom-theme';
            if (doc.head) doc.head.appendChild(styleTag);
            else if (doc.body) doc.body.insertBefore(styleTag, doc.body.firstChild);
        }
        styleTag.textContent = `:root { ${validCssRules.join(' ')} }`;
    }

    // 3. Iterasi Berbasis Template (Template-driven allowlist)
    const editableElements = Array.from(doc.querySelectorAll('[data-edit]'));

    editableElements.forEach(el => {
        const key = el.getAttribute('data-edit');
        const type = (el.getAttribute('data-edit-type') || 'text').toLowerCase().trim();

        if (!keepEditorAttributes) {
            el.removeAttribute('data-edit');
            el.removeAttribute('data-edit-type');
        }

        const hasPrimary = Object.prototype.hasOwnProperty.call(overrides, key);
        const hasAuxHref = Object.prototype.hasOwnProperty.call(overrides, `${key}.href`);
        const hasAuxText = Object.prototype.hasOwnProperty.call(overrides, `${key}.text`);

        if (!hasPrimary && !hasAuxHref && !hasAuxText) {
            return;
        }

        const rawValue = hasPrimary ? overrides[key] : null;
        const val = (rawValue !== undefined && rawValue !== null) ? String(rawValue).trim() : null;
        const tagName = el.tagName.toUpperCase();

        switch (type) {
            case 'whatsapp': {
                if (val !== null) {
                    let cleanPhone = val.replace(/\D/g, '');
                    if (cleanPhone.startsWith('08')) {
                        cleanPhone = '628' + cleanPhone.slice(2);
                    }
                    if (cleanPhone.length >= 8 && cleanPhone.length <= 16) {
                        if (tagName === 'A') {
                            el.setAttribute('href', `https://wa.me/${cleanPhone}`);
                        } else {
                            el.textContent = `+${cleanPhone}`;
                        }
                    }
                }
                if (hasAuxText && tagName === 'A' && overrides[`${key}.text`] != null) {
                    el.textContent = String(overrides[`${key}.text`]).trim();
                }
                break;
            }

            case 'image': {
                if (val !== null) {
                    const safeImg = sanitizeUrl(val, ['https:', 'http:']);
                    if (safeImg) {
                        if (tagName === 'IMG') {
                            el.setAttribute('src', safeImg);
                        } else if (tagName === 'META') {
                            el.setAttribute('content', safeImg);
                        } else {
                            el.style.backgroundImage = `url('${safeImg}')`;
                        }
                    }
                }
                break;
            }

            case 'link': {
                if (val !== null && tagName === 'A') {
                    const safeLink = sanitizeUrl(val, ['https:', 'http:', 'mailto:', 'tel:'], { allowHash: true });
                    if (safeLink) {
                        el.setAttribute('href', safeLink);
                    }
                }
                if (hasAuxText && tagName === 'A' && overrides[`${key}.text`] != null) {
                    el.textContent = String(overrides[`${key}.text`]).trim();
                }
                break;
            }

            case 'email': {
                if (val !== null) {
                    const safeEmail = val.replace(/[^\w.@+-]/g, '');
                    if (safeEmail.includes('@') && safeEmail.includes('.')) {
                        if (tagName === 'A') {
                            el.setAttribute('href', `mailto:${safeEmail}`);
                        }
                        el.textContent = safeEmail;
                    }
                }
                break;
            }

            case 'phone': {
                if (val !== null) {
                    const cleanPhone = val.replace(/[^\d+ -]/g, '');
                    if (cleanPhone) {
                        if (tagName === 'A') {
                            el.setAttribute('href', `tel:${cleanPhone.replace(/\s+/g, '')}`);
                        }
                        el.textContent = cleanPhone;
                    }
                }
                break;
            }

            case 'text':
            default: {
                if (val !== null) {
                    if (tagName === 'META') {
                        el.setAttribute('content', val);
                    } else if (tagName === 'TITLE') {
                        el.textContent = val;
                    } else {
                        el.textContent = val;
                    }
                }
                if (hasAuxHref && tagName === 'A' && overrides[`${key}.href`] != null) {
                    const safeAuxHref = sanitizeUrl(String(overrides[`${key}.href`]), ['https:', 'http:', 'mailto:', 'tel:'], { allowHash: true });
                    if (safeAuxHref) {
                        el.setAttribute('href', safeAuxHref);
                    }
                }
                break;
            }
        }
    });

    // 4. Bersihkan Sisa Atribut & Skrip Pembangun Sementara
    const builderStyle = doc.getElementById('gemini-builder-style');
    if (builderStyle) builderStyle.remove();

    if (!keepEditorAttributes) {
        doc.querySelectorAll('[data-section]').forEach(el => el.removeAttribute('data-section'));
    }

    // 5. Injeksi Konteks Widget Tenant & Store Runtime Data (Aman via JSON ter-escape)
    if (doc.body && projectMeta) {
        if (projectMeta.id) {
            doc.body.setAttribute('data-project-id', String(projectMeta.id));
        }
        const configuredApiBase = sanitizeUrl(
            projectMeta.api_base_url || process.env.PUBLIC_API_BASE_URL || 'https://api.hatitiga.com',
            ['https:', 'http:']
        );
        if (configuredApiBase) {
            doc.body.setAttribute('data-api-base', configuredApiBase.replace(/\/+$/, ''));
        }
    }

    const storeSettings = siteData.store_settings || (projectMeta && projectMeta.store_settings) || null;
    const runtimeProducts = Array.isArray(projectMeta && projectMeta.products) ? projectMeta.products : null;
    if (doc.head && (storeSettings || runtimeProducts)) {
        let runtimeScript = doc.querySelector('#wd-tenant-runtime');
        if (!runtimeScript) {
            runtimeScript = doc.createElement('script');
            runtimeScript.id = 'wd-tenant-runtime';
            doc.head.insertBefore(runtimeScript, doc.head.firstChild);
        }
        const chunks = [];
        if (storeSettings && typeof storeSettings === 'object') {
            chunks.push(`window.__STORE_SETTINGS__=${safeJsonForScript(storeSettings)};`);
        }
        if (runtimeProducts) {
            chunks.push(`window.__PROJECT_PRODUCTS__=${safeJsonForScript(runtimeProducts)};`);
        }
        runtimeScript.textContent = chunks.join('');
    }

    // 6. Auto-SEO, Analytics Integrations & LocalBusiness JSON-LD Injection
    const integrations = siteData.integrations || siteData.analytics || (projectMeta && projectMeta.integrations) || null;
    if (integrations) {
        injectValidatedIntegrations(doc, integrations);
    }

    if (doc.head && projectMeta && projectMeta.domain_name) {
        const cleanDomain = String(projectMeta.domain_name).toLowerCase().trim();
        const rawCanonicalPath = String(projectMeta.canonical_path || '/').trim();
        const normPath = rawCanonicalPath.startsWith('/') ? rawCanonicalPath : `/${rawCanonicalPath}`;
        const canonicalUrl = `https://${cleanDomain}${normPath}`;

        if (projectMeta.id && !doc.querySelector('meta[name="webdagang-project-id"]')) {
            const pidMeta = doc.createElement('meta');
            pidMeta.setAttribute('name', 'webdagang-project-id');
            pidMeta.setAttribute('content', String(projectMeta.id));
            doc.head.appendChild(pidMeta);
        }

        if (!doc.querySelector('link[rel="canonical"]')) {
            const linkCanonical = doc.createElement('link');
            linkCanonical.setAttribute('rel', 'canonical');
            linkCanonical.setAttribute('href', canonicalUrl);
            doc.head.appendChild(linkCanonical);
        }

        if (!doc.querySelector('meta[property="og:url"]')) {
            const ogUrl = doc.createElement('meta');
            ogUrl.setAttribute('property', 'og:url');
            ogUrl.setAttribute('content', canonicalUrl);
            doc.head.appendChild(ogUrl);
        }

        const pageTitle = (doc.title || projectMeta.business_name || cleanDomain).trim();
        if (!doc.querySelector('meta[property="og:title"]')) {
            const ogTitle = doc.createElement('meta');
            ogTitle.setAttribute('property', 'og:title');
            ogTitle.setAttribute('content', pageTitle);
            doc.head.appendChild(ogTitle);
        }

        if (!doc.querySelector('script[type="application/ld+json"]')) {
            const ldSchema = {
                '@context': 'https://schema.org',
                '@type': 'LocalBusiness',
                name: projectMeta.business_name || pageTitle,
                url: `https://${cleanDomain}/`
            };
            if (projectMeta.address) ldSchema.address = projectMeta.address;
            if (projectMeta.phone) ldSchema.telephone = projectMeta.phone;
            if (projectMeta.lat && projectMeta.lng) {
                ldSchema.geo = {
                    '@type': 'GeoCoordinates',
                    latitude: Number(projectMeta.lat),
                    longitude: Number(projectMeta.lng)
                };
            }
            const scriptLd = doc.createElement('script');
            scriptLd.setAttribute('type', 'application/ld+json');
            scriptLd.textContent = JSON.stringify(ldSchema);
            doc.head.appendChild(scriptLd);
        }
    }

    return dom.serialize();
}

module.exports = {
    compileSiteHtml,
    sanitizeUrl,
    safeJsonForScript,
    COLOR_REGEX,
    FONT_FAMILY_REGEX,
    VAR_NAME_REGEX,
    GA4_ID_REGEX,
    GTM_ID_REGEX,
    META_PIXEL_ID_REGEX,
    GSC_VERIFICATION_REGEX
};
