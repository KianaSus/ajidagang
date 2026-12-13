const fs = require('fs');
const path = require('path');
const { Worker } = require('worker_threads');
const { JSDOM } = require('jsdom');
const {
    compileSiteHtml,
    sanitizeUrl,
    safeJsonForScript,
    COLOR_REGEX,
    GA4_ID_REGEX,
    GTM_ID_REGEX,
    META_PIXEL_ID_REGEX,
    GSC_VERIFICATION_REGEX
} = require('./template-compiler');
const { escapeHtml, sanitizeSlug, sanitizeRichHtml, renderSafeMarkdown } = require('./html-sanitizer');
const { createTarGzBuffer } = require('./tar-archive');

let cachedTemplateBaseCss = null;
function loadTemplateBaseCss() {
    if (cachedTemplateBaseCss !== null) return cachedTemplateBaseCss;
    const candidates = [
        path.join(process.cwd(), 'assets/template-base.css'),
        path.join(__dirname, '../../assets/template-base.css'),
        path.join('/app/assets/template-base.css')
    ];
    for (const c of candidates) {
        if (fs.existsSync(c)) {
            cachedTemplateBaseCss = fs.readFileSync(c, 'utf8');
            return cachedTemplateBaseCss;
        }
    }
    cachedTemplateBaseCss = '';
    return cachedTemplateBaseCss;
}

function formatIdr(val) {
    const n = Number(val) || 0;
    return 'Rp ' + n.toLocaleString('id-ID');
}

function buildAnalyticsHeadHtml(integrations = {}) {
    if (!integrations || typeof integrations !== 'object') return '';
    const parts = [];

    const gsc = String(integrations.google_site_verification || '').trim();
    if (GSC_VERIFICATION_REGEX.test(gsc)) {
        parts.push(`<meta name="google-site-verification" content="${escapeHtml(gsc)}">`);
    }

    const ga4 = String(integrations.ga4_measurement_id || '').trim();
    if (GA4_ID_REGEX.test(ga4)) {
        parts.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${ga4}"></script>`);
        parts.push(`<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4}');</script>`);
    }

    const gtm = String(integrations.gtm_container_id || '').trim();
    if (GTM_ID_REGEX.test(gtm)) {
        parts.push(`<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');</script>`);
    }

    const pixel = String(integrations.meta_pixel_id || '').trim();
    if (META_PIXEL_ID_REGEX.test(pixel)) {
        parts.push(`<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');</script>`);
    }

    return parts.join('\n');
}

function buildHreflangTags(domain, idPath, enPath, bilingualEnabled) {
    if (!bilingualEnabled) return '';
    return [
        `<link rel="alternate" hreflang="id" href="https://${domain}${idPath}">`,
        `<link rel="alternate" hreflang="en" href="https://${domain}${enPath}">`,
        `<link rel="alternate" hreflang="x-default" href="https://${domain}${idPath}">`
    ].join('\n');
}

function renderSubpageLayout(opts) {
    const {
        lang = 'id',
        domain,
        projectId,
        apiBase,
        brandName,
        primaryColor,
        whatsappClean,
        email,
        address,
        canonicalPath,
        altIdPath,
        altEnPath,
        bilingualEnabled,
        title,
        description,
        ogImage,
        jsonLdObj,
        analyticsHtml,
        bodyHtml
    } = opts;

    const canonicalUrl = `https://${domain}${canonicalPath}`;
    const homeHref = lang === 'en' ? '/en/' : '/';
    const productsHref = lang === 'en' ? '/en/products/' : '/products/';
    const blogHref = lang === 'en' ? '/en/blog/' : '/blog/';
    const aboutHref = lang === 'en' ? '/en/about/' : '/about/';
    const contactHref = lang === 'en' ? '/en/contact/' : '/contact/';

    const navLabels = lang === 'en'
        ? { home: 'Home', products: 'Catalog', blog: 'Articles', about: 'About', contact: 'Contact', cta: 'WhatsApp Us' }
        : { home: 'Beranda', products: 'Katalog', blog: 'Artikel', about: 'Tentang', contact: 'Kontak', cta: 'Chat WhatsApp' };

    const langSwitchHtml = bilingualEnabled
        ? `<div class="wd-lang-switch">
             <a href="${escapeHtml(altIdPath)}" style="${lang === 'id' ? 'color:var(--color-primary);text-decoration:underline' : 'color:#64748b'}">ID</a>
             <span>|</span>
             <a href="${escapeHtml(altEnPath)}" style="${lang === 'en' ? 'color:var(--color-primary);text-decoration:underline' : 'color:#64748b'}">EN</a>
           </div>`
        : '';

    const ldScript = jsonLdObj
        ? `<script type="application/ld+json">${safeJsonForScript(jsonLdObj)}</script>`
        : '';

    return `<!DOCTYPE html>
<html lang="${lang}" class="scroll-smooth">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="webdagang-project-id" content="${escapeHtml(projectId || '')}">
<link rel="canonical" href="${escapeHtml(canonicalUrl)}">
${buildHreflangTags(domain, altIdPath, altEnPath, bilingualEnabled)}
<meta property="og:type" content="website">
<meta property="og:url" content="${escapeHtml(canonicalUrl)}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
${ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}">` : ''}
<link rel="stylesheet" href="/assets/template-base.css">
<style>:root { --color-primary: ${primaryColor}; }</style>
${analyticsHtml}
${ldScript}
</head>
<body class="bg-slate-50 text-slate-800 antialiased" data-project-id="${escapeHtml(projectId || '')}" data-api-base="${escapeHtml(apiBase)}">
<header class="fixed w-full top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-slate-200 shadow-sm">
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
    <a href="${homeHref}" class="font-black text-xl tracking-tight text-slate-900">${escapeHtml(brandName)}</a>
    <nav class="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
      <a href="${homeHref}" class="hover:text-slate-900">${navLabels.home}</a>
      <a href="${productsHref}" class="hover:text-slate-900">${navLabels.products}</a>
      <a href="${blogHref}" class="hover:text-slate-900">${navLabels.blog}</a>
      <a href="${aboutHref}" class="hover:text-slate-900">${navLabels.about}</a>
      <a href="${contactHref}" class="hover:text-slate-900">${navLabels.contact}</a>
    </nav>
    <div class="flex items-center gap-3">
      ${langSwitchHtml}
      <a href="https://wa.me/${escapeHtml(whatsappClean)}" target="_blank" rel="noopener noreferrer" class="wd-theme-bg text-white px-4 py-2 rounded-full text-xs font-bold shadow-sm">${navLabels.cta}</a>
    </div>
  </div>
</header>
<main class="wd-subpage-shell">
${bodyHtml}
</main>
<footer class="bg-slate-900 text-gray-300 py-12 mt-16">
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between gap-6">
    <div>
      <div class="font-bold text-white text-lg mb-2">${escapeHtml(brandName)}</div>
      ${address ? `<p class="text-sm text-gray-400">${escapeHtml(address)}</p>` : ''}
      ${email ? `<p class="text-sm text-gray-400 mt-1">${escapeHtml(email)}</p>` : ''}
    </div>
    <div class="text-sm text-gray-400">
      &copy; ${new Date().getFullYear()} ${escapeHtml(brandName)}. All rights reserved.
    </div>
  </div>
</footer>
</body>
</html>`;
}

function enhanceIndexWithCatalogAndHreflang(compiledHtml, opts) {
    const { domain, products, articles, bilingualEnabled, lang = 'id' } = opts;
    const dom = new JSDOM(compiledHtml);
    const doc = dom.window.document;

    if (bilingualEnabled && doc.head) {
        doc.querySelectorAll('link[rel="alternate"][hreflang]').forEach(l => l.remove());
        const pairs = [
            ['id', `https://${domain}/`],
            ['en', `https://${domain}/en/`],
            ['x-default', `https://${domain}/`]
        ];
        for (const [hl, href] of pairs) {
            const link = doc.createElement('link');
            link.setAttribute('rel', 'alternate');
            link.setAttribute('hreflang', hl);
            link.setAttribute('href', href);
            doc.head.appendChild(link);
        }

        // Inject lightweight floating language switcher if not already present
        if (doc.body && !doc.getElementById('wd-floating-lang')) {
            const switcher = doc.createElement('div');
            switcher.id = 'wd-floating-lang';
            switcher.setAttribute('style', 'position:fixed;bottom:24px;left:24px;z-index:95;background:rgba(15,23,42,0.9);color:#fff;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;display:flex;gap:8px;box-shadow:0 8px 20px rgba(0,0,0,0.2)');
            switcher.innerHTML = `<a href="/" style="${lang === 'id' ? 'color:#5eead4;text-decoration:underline' : 'color:#cbd5e1'}">ID</a><span>|</span><a href="/en/" style="${lang === 'en' ? 'color:#5eead4;text-decoration:underline' : 'color:#cbd5e1'}">EN</a>`;
            doc.body.appendChild(switcher);
        }
    }

    // Jika produk relasional tersedia dan template memiliki #wd-dynamic-products, render kartu produk nyata!
    const dynGrid = doc.getElementById('wd-dynamic-products');
    if (dynGrid && Array.isArray(products) && products.length > 0) {
        const prefix = lang === 'en' ? '/en' : '';
        const topProducts = products.slice(0, 8);
        dynGrid.innerHTML = topProducts.map(p => {
            const pName = (lang === 'en' && p.name_en) ? p.name_en : p.name;
            const pDesc = (lang === 'en' && p.short_desc_en) ? p.short_desc_en : (p.short_desc || '');
            const imgs = Array.isArray(p.images_json) ? p.images_json : [];
            const imgUrl = sanitizeUrl(imgs[0] || '', ['https:', 'http:']) || 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=600&q=80';
            const priceLabel = p.fob_price_text
                ? escapeHtml(p.fob_price_text)
                : (Number(p.price_idr) > 0 ? formatIdr(p.price_idr) : '');
            const moqBadge = p.moq_text ? `<span class="text-xs font-semibold text-slate-500">MOQ: ${escapeHtml(p.moq_text)}</span>` : '';
            const btnLabel = lang === 'en' ? 'View Specification' : 'Lihat Detail';
            return `<div class="wd-card">
                <a href="${prefix}/products/${encodeURIComponent(p.slug)}/" class="wd-card-media">
                    <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(pName)}" loading="lazy">
                </a>
                <div class="wd-card-body">
                    <h4 class="font-bold text-lg text-slate-900"><a href="${prefix}/products/${encodeURIComponent(p.slug)}/">${escapeHtml(pName)}</a></h4>
                    <p class="text-sm text-slate-600 line-clamp-2">${escapeHtml(pDesc)}</p>
                    <div class="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
                        <span class="font-bold text-sm wd-theme-text">${priceLabel}</span>
                        ${moqBadge}
                    </div>
                    <a href="${prefix}/products/${encodeURIComponent(p.slug)}/" class="mt-3 block text-center py-2 px-4 rounded-xl wd-theme-bg text-white text-sm font-bold">${btnLabel}</a>
                </div>
            </div>`;
        }).join('\n');
    }

    // Jika ada artikel terpublikasi, arahkan link #blog ke /blog/
    if (Array.isArray(articles) && articles.length > 0) {
        const blogHref = lang === 'en' ? '/en/blog/' : '/blog/';
        doc.querySelectorAll('a[href="#blog"]').forEach(a => a.setAttribute('href', blogHref));
    }

    return dom.serialize();
}

/**
 * Membangun seluruh bundel multi-halaman statis secara sinkron (dipanggil dari Worker Thread atau fallback)
 */
function buildMultiPageSiteSync(payload = {}) {
    const project = payload.project || {};
    const siteData = payload.site_overrides || project.site_overrides || {};
    const overrides = (siteData && siteData.overrides) || {};
    const theme = (siteData && siteData.theme) || {};
    const integrations = (siteData && (siteData.integrations || siteData.analytics)) || {};
    const bilingualCfg = (siteData && siteData.bilingual) || {};
    const bilingualEnabled = Boolean(bilingualCfg.enabled);

    const cleanDomain = String(project.domain_name || 'umkm.webdagang.id').toLowerCase().trim();
    const apiBase = sanitizeUrl(project.api_base_url || process.env.PUBLIC_API_BASE_URL || 'https://api.hatitiga.com', ['https:', 'http:']) || 'https://api.hatitiga.com';

    const publishedProducts = (Array.isArray(payload.products) ? payload.products : [])
        .filter(p => p && p.is_published !== false)
        .slice(0, 200)
        .map((p, i) => ({
            ...p,
            slug: sanitizeSlug(p.slug || p.name, `produk-${i + 1}`)
        }));

    const publishedArticles = (Array.isArray(payload.articles) ? payload.articles : [])
        .filter(a => a && a.is_published !== false)
        .slice(0, 100)
        .map((a, i) => ({
            ...a,
            slug: sanitizeSlug(a.slug || a.title, `artikel-${i + 1}`),
            content_html_sanitized: a.content_html_sanitized || sanitizeRichHtml(a.content_html || ''),
            content_en_html_sanitized: a.content_en_html_sanitized || (a.content_en_html ? sanitizeRichHtml(a.content_en_html) : '')
        }));

    // 1. Kompilasi atau gunakan index.html utama
    let baseIndexHtml = payload.compiledIndexHtml || '';
    if (!baseIndexHtml && payload.masterHtml) {
        baseIndexHtml = compileSiteHtml(payload.masterHtml, siteData, {
            ...project,
            products: publishedProducts
        });
    }
    if (!baseIndexHtml) {
        baseIndexHtml = `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>${escapeHtml(project.business_name || cleanDomain)}</title></head><body><h1>${escapeHtml(project.business_name || cleanDomain)}</h1></body></html>`;
    }

    const finalIdIndex = enhanceIndexWithCatalogAndHreflang(baseIndexHtml, {
        domain: cleanDomain,
        products: publishedProducts,
        articles: publishedArticles,
        bilingualEnabled,
        lang: 'id'
    });

    const brandName = String(overrides['brand.name'] || project.business_name || cleanDomain).trim();
    const rawPrimary = String(theme['--color-primary'] || '#0f766e').trim();
    const primaryColor = COLOR_REGEX.test(rawPrimary) ? rawPrimary : '#0f766e';

    let rawWa = String(overrides['contact.whatsapp'] || overrides['hero.cta_wa'] || project.phone || '6281234567890').replace(/\D/g, '');
    if (rawWa.startsWith('08')) rawWa = '628' + rawWa.slice(2);
    if (rawWa.length < 8) rawWa = '6281234567890';

    const email = String(overrides['contact.email'] || project.owner_email || '').trim();
    const address = String(overrides['contact.address'] || project.address || '').trim();
    const brochurePdfUrl = sanitizeUrl(siteData.brochure_pdf_url || overrides['company.brochure_pdf'] || '', ['https:', 'http:']);
    const analyticsHtml = buildAnalyticsHeadHtml(integrations);

    const filesMap = {};
    const sitemapUrls = [];
    const nowIsoDate = new Date().toISOString().split('T')[0];

    const registerPage = (relFile, urlPath) => {
        sitemapUrls.push({ loc: `https://${cleanDomain}${urlPath}`, lastmod: nowIsoDate });
        return relFile;
    };

    filesMap[registerPage('index.html', '/')] = finalIdIndex;

    const baseCss = loadTemplateBaseCss();
    if (baseCss) {
        filesMap['assets/template-base.css'] = baseCss;
    }

    // Helper pembuat halaman per bahasa ('id' dan opsional 'en')
    const buildLanguagePages = (lang) => {
        const isEn = lang === 'en';
        const prefixPath = isEn ? '/en' : '';
        const prefixFile = isEn ? 'en/' : '';

        // /en/index.html jika dwibahasa aktif
        if (isEn) {
            let enIndexHtml = '';
            if (payload.masterHtml) {
                const mergedEnOverrides = Object.assign({}, overrides, siteData.overrides_en || {});
                enIndexHtml = compileSiteHtml(
                    payload.masterHtml,
                    {
                        ...siteData,
                        overrides: mergedEnOverrides
                    },
                    {
                        ...project,
                        canonical_path: '/en/',
                        products: publishedProducts
                    }
                );
            } else {
                enIndexHtml = baseIndexHtml;
            }
            filesMap[registerPage('en/index.html', '/en/')] = enhanceIndexWithCatalogAndHreflang(enIndexHtml, {
                domain: cleanDomain,
                products: publishedProducts,
                articles: publishedArticles,
                bilingualEnabled: true,
                lang: 'en'
            });
        }

        // A. Halaman Indeks Katalog (/products/index.html)
        const catTitle = isEn ? `Product Catalog | ${brandName}` : `Katalog Produk | ${brandName}`;
        const catDesc = isEn
            ? `Explore official products and export specifications from ${brandName}.`
            : `Telusuri daftar lengkap produk unggulan dan spesifikasi resmi dari ${brandName}.`;

        const productCardsHtml = publishedProducts.length === 0
            ? `<div class="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500">${isEn ? 'Product catalog is being updated. Contact us via WhatsApp for our latest price list.' : 'Katalog produk sedang diperbarui. Hubungi kami melalui WhatsApp untuk daftar harga terbaru.'}</div>`
            : `<div class="wd-card-grid">${publishedProducts.map(p => {
                const name = (isEn && p.name_en) ? p.name_en : p.name;
                const desc = (isEn && p.short_desc_en) ? p.short_desc_en : (p.short_desc || '');
                const imgs = Array.isArray(p.images_json) ? p.images_json : [];
                const img = sanitizeUrl(imgs[0] || '', ['https:', 'http:']) || 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=600&q=80';
                const priceStr = p.fob_price_text
                    ? escapeHtml(p.fob_price_text)
                    : (Number(p.price_idr) > 0 ? formatIdr(p.price_idr) : (isEn ? 'Ask Quote' : 'Hubungi Kami'));
                return `<article class="wd-card">
                    <a href="${prefixPath}/products/${encodeURIComponent(p.slug)}/" class="wd-card-media">
                        <img src="${escapeHtml(img)}" alt="${escapeHtml(name)}" loading="lazy">
                    </a>
                    <div class="wd-card-body">
                        <span class="text-xs font-bold uppercase tracking-wider text-slate-400">${escapeHtml(p.category || 'Produk')}</span>
                        <h2 class="font-bold text-lg text-slate-900"><a href="${prefixPath}/products/${encodeURIComponent(p.slug)}/">${escapeHtml(name)}</a></h2>
                        <p class="text-sm text-slate-600 line-clamp-2">${escapeHtml(desc)}</p>
                        <div class="mt-auto pt-3 flex items-center justify-between">
                            <span class="font-bold wd-theme-text">${priceStr}</span>
                            ${p.moq_text ? `<span class="text-xs text-slate-500">MOQ: ${escapeHtml(p.moq_text)}</span>` : ''}
                        </div>
                    </div>
                </article>`;
            }).join('')}</div>`;

        const brochureBanner = brochurePdfUrl
            ? `<div class="mb-8 p-5 bg-white border border-slate-200 rounded-2xl flex flex-wrap items-center justify-between gap-4">
                 <div>
                   <h3 class="font-bold text-slate-900">${isEn ? 'Official Company Profile & Catalog (PDF)' : 'Katalog Lengkap & Company Profile (PDF)'}</h3>
                   <p class="text-sm text-slate-500">${isEn ? 'Download our complete product specifications document.' : 'Unduh dokumen spesifikasi lengkap produk kami dalam format PDF.'}</p>
                 </div>
                 <a href="${escapeHtml(brochurePdfUrl)}" target="_blank" rel="noopener noreferrer" class="wd-theme-bg text-white px-5 py-2.5 rounded-xl text-sm font-bold">${isEn ? 'Download PDF' : 'Unduh Katalog PDF'}</a>
               </div>`
            : '';

        filesMap[registerPage(`${prefixFile}products/index.html`, `${prefixPath}/products/`)] = renderSubpageLayout({
            lang,
            domain: cleanDomain,
            projectId: project.id,
            apiBase,
            brandName,
            primaryColor,
            whatsappClean: rawWa,
            email,
            address,
            canonicalPath: `${prefixPath}/products/`,
            altIdPath: '/products/',
            altEnPath: '/en/products/',
            bilingualEnabled,
            title: catTitle,
            description: catDesc,
            ogImage: sanitizeUrl(overrides['seo.og_image'] || '', ['https:', 'http:']),
            jsonLdObj: null,
            analyticsHtml,
            bodyHtml: `
              <nav class="wd-breadcrumb"><a href="${prefixPath || '/'}">${isEn ? 'Home' : 'Beranda'}</a><span>/</span><span>${isEn ? 'Catalog' : 'Katalog'}</span></nav>
              <h1 class="text-3xl md:text-4xl font-black text-slate-900 mb-3">${isEn ? 'Product Catalog' : 'Katalog Produk'}</h1>
              <p class="text-slate-600 mb-8 max-w-2xl">${escapeHtml(catDesc)}</p>
              ${brochureBanner}
              ${productCardsHtml}
            `
        });

        // B. Halaman Detail Setiap Produk (/products/{slug}/index.html)
        for (const p of publishedProducts) {
            const pName = (isEn && p.name_en) ? p.name_en : p.name;
            const pShort = (isEn && p.short_desc_en) ? p.short_desc_en : (p.short_desc || pName);
            const pFullMd = (isEn && p.full_description_en_md) ? p.full_description_en_md : (p.full_description_md || pShort);
            const imgs = (Array.isArray(p.images_json) ? p.images_json : [])
                .map(u => sanitizeUrl(u, ['https:', 'http:']))
                .filter(Boolean);
            const mainImg = imgs[0] || 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80';
            const specs = Array.isArray(p.specs_json) ? p.specs_json : [];
            const specsTableHtml = specs.length > 0
                ? `<div class="mt-6"><h3 class="font-bold text-slate-900 mb-3">${isEn ? 'Technical Specifications' : 'Spesifikasi Produk'}</h3>
                   <table class="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
                     <tbody>${specs.map(s => `<tr class="border-b border-slate-200"><th class="bg-slate-50 px-4 py-2.5 text-left font-semibold w-1/2">${escapeHtml(s.label || s.key || '')}</th><td class="px-4 py-2.5">${escapeHtml(s.value || '')}</td></tr>`).join('')}</tbody>
                   </table></div>`
                : '';

            const availabilityUrl = p.stock_status === 'out_of_stock'
                ? 'https://schema.org/OutOfStock'
                : (p.stock_status === 'preorder' ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock');

            const productJsonLd = {
                '@context': 'https://schema.org',
                '@type': 'Product',
                name: pName,
                description: pShort,
                image: imgs.length > 0 ? imgs : [mainImg],
                brand: { '@type': 'Brand', name: brandName },
                offers: {
                    '@type': 'Offer',
                    url: `https://${cleanDomain}${prefixPath}/products/${p.slug}/`,
                    priceCurrency: 'IDR',
                    price: Number(p.price_idr) || 0,
                    availability: availabilityUrl
                }
            };

            const waInquiryText = isEn
                ? `Hello ${brandName}, I am interested in ordering / requesting a quote for: ${pName}`
                : `Halo ${brandName}, saya tertarik memesan / meminta penawaran produk: ${pName}`;

            const priceDisplay = p.fob_price_text
                ? escapeHtml(p.fob_price_text)
                : (Number(p.price_idr) > 0 ? formatIdr(p.price_idr) : (isEn ? 'Contact for Quotation' : 'Hubungi untuk Penawaran'));

            filesMap[registerPage(`${prefixFile}products/${p.slug}/index.html`, `${prefixPath}/products/${p.slug}/`)] = renderSubpageLayout({
                lang,
                domain: cleanDomain,
                projectId: project.id,
                apiBase,
                brandName,
                primaryColor,
                whatsappClean: rawWa,
                email,
                address,
                canonicalPath: `${prefixPath}/products/${p.slug}/`,
                altIdPath: `/products/${p.slug}/`,
                altEnPath: `/en/products/${p.slug}/`,
                bilingualEnabled,
                title: `${pName} | ${brandName}`,
                description: pShort.slice(0, 160),
                ogImage: mainImg,
                jsonLdObj: productJsonLd,
                analyticsHtml,
                bodyHtml: `
                  <nav class="wd-breadcrumb">
                    <a href="${prefixPath || '/'}">${isEn ? 'Home' : 'Beranda'}</a><span>/</span>
                    <a href="${prefixPath}/products/">${isEn ? 'Catalog' : 'Katalog'}</a><span>/</span>
                    <span>${escapeHtml(pName)}</span>
                  </nav>
                  <div class="grid grid-cols-1 lg:grid-cols-2 gap-10 bg-white p-6 md:p-10 rounded-3xl border border-slate-200 shadow-sm">
                    <div>
                      <div class="rounded-2xl overflow-hidden bg-slate-100 aspect-square">
                        <img src="${escapeHtml(mainImg)}" alt="${escapeHtml(pName)}" class="w-full h-full object-cover">
                      </div>
                    </div>
                    <div class="flex flex-col">
                      <span class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">${escapeHtml(p.category || 'Produk')}</span>
                      <h1 class="text-3xl md:text-4xl font-black text-slate-900 mb-3">${escapeHtml(pName)}</h1>
                      <div class="text-2xl font-black wd-theme-text mb-4">${priceDisplay}</div>
                      <div class="flex flex-wrap gap-3 text-xs font-semibold text-slate-600 mb-6">
                        ${p.weight_grams ? `<span class="px-3 py-1.5 rounded-full bg-slate-100">${isEn ? 'Weight' : 'Berat'}: ${Number(p.weight_grams)} gr</span>` : ''}
                        ${p.moq_text ? `<span class="px-3 py-1.5 rounded-full bg-slate-100">MOQ: ${escapeHtml(p.moq_text)}</span>` : ''}
                        ${p.hs_code ? `<span class="px-3 py-1.5 rounded-full bg-slate-100">HS Code: ${escapeHtml(p.hs_code)}</span>` : ''}
                      </div>
                      <div class="wd-prose text-sm mb-6">${renderSafeMarkdown(pFullMd)}</div>
                      ${specsTableHtml}
                      <div class="mt-auto pt-6 flex flex-wrap gap-3">
                        <a href="https://wa.me/${escapeHtml(rawWa)}?text=${encodeURIComponent(waInquiryText)}" target="_blank" rel="noopener noreferrer" class="wd-theme-bg text-white px-6 py-3.5 rounded-xl font-bold text-sm shadow-md">${isEn ? 'Inquire / Order via WhatsApp' : 'Pesan / Tanya via WhatsApp'}</a>
                        ${brochurePdfUrl ? `<a href="${escapeHtml(brochurePdfUrl)}" target="_blank" rel="noopener noreferrer" class="border border-slate-300 text-slate-700 px-5 py-3.5 rounded-xl font-bold text-sm">${isEn ? 'Download Spec PDF' : 'Unduh Brosur PDF'}</a>` : ''}
                      </div>
                    </div>
                  </div>
                `
            });
        }

        // C. Halaman Indeks Blog (/blog/index.html)
        const blogTitle = isEn ? `Articles & Insights | ${brandName}` : `Artikel & Wawasan | ${brandName}`;
        const blogDesc = isEn ? `Latest updates, industry insights, and news from ${brandName}.` : `Artikel terbaru, panduan produk, dan kabar terkini dari ${brandName}.`;

        const articleCardsHtml = publishedArticles.length === 0
            ? `<div class="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500">${isEn ? 'No articles published yet.' : 'Belum ada artikel yang dipublikasikan.'}</div>`
            : `<div class="wd-card-grid">${publishedArticles.map(a => {
                const aTitle = (isEn && a.title_en) ? a.title_en : a.title;
                const aEx = (isEn && a.excerpt_en) ? a.excerpt_en : (a.excerpt || '');
                const cover = sanitizeUrl(a.cover_image_url || '', ['https:', 'http:']) || 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80';
                return `<article class="wd-card">
                    <a href="${prefixPath}/blog/${encodeURIComponent(a.slug)}/" class="wd-card-media">
                        <img src="${escapeHtml(cover)}" alt="${escapeHtml(aTitle)}" loading="lazy">
                    </a>
                    <div class="wd-card-body">
                        <h2 class="font-bold text-lg text-slate-900"><a href="${prefixPath}/blog/${encodeURIComponent(a.slug)}/">${escapeHtml(aTitle)}</a></h2>
                        <p class="text-sm text-slate-600 line-clamp-3">${escapeHtml(aEx)}</p>
                        <a href="${prefixPath}/blog/${encodeURIComponent(a.slug)}/" class="mt-auto pt-3 text-sm font-bold wd-theme-text">${isEn ? 'Read More' : 'Baca Selengkapnya'} &rarr;</a>
                    </div>
                </article>`;
            }).join('')}</div>`;

        filesMap[registerPage(`${prefixFile}blog/index.html`, `${prefixPath}/blog/`)] = renderSubpageLayout({
            lang,
            domain: cleanDomain,
            projectId: project.id,
            apiBase,
            brandName,
            primaryColor,
            whatsappClean: rawWa,
            email,
            address,
            canonicalPath: `${prefixPath}/blog/`,
            altIdPath: '/blog/',
            altEnPath: '/en/blog/',
            bilingualEnabled,
            title: blogTitle,
            description: blogDesc,
            ogImage: sanitizeUrl(overrides['seo.og_image'] || '', ['https:', 'http:']),
            jsonLdObj: null,
            analyticsHtml,
            bodyHtml: `
              <nav class="wd-breadcrumb"><a href="${prefixPath || '/'}">${isEn ? 'Home' : 'Beranda'}</a><span>/</span><span>${isEn ? 'Articles' : 'Artikel'}</span></nav>
              <h1 class="text-3xl md:text-4xl font-black text-slate-900 mb-3">${isEn ? 'Latest Articles' : 'Artikel & Berita'}</h1>
              <p class="text-slate-600 mb-8 max-w-2xl">${escapeHtml(blogDesc)}</p>
              ${articleCardsHtml}
            `
        });

        // D. Halaman Detail Artikel (/blog/{slug}/index.html)
        for (const a of publishedArticles) {
            const aTitle = (isEn && a.title_en) ? a.title_en : a.title;
            const aDesc = a.seo_description || ((isEn && a.excerpt_en) ? a.excerpt_en : (a.excerpt || aTitle));
            const aBody = (isEn && a.content_en_html_sanitized) ? a.content_en_html_sanitized : a.content_html_sanitized;
            const cover = sanitizeUrl(a.cover_image_url || '', ['https:', 'http:']);
            const pubIso = a.published_at || new Date().toISOString();

            const articleJsonLd = {
                '@context': 'https://schema.org',
                '@type': 'Article',
                headline: aTitle,
                description: String(aDesc).slice(0, 160),
                datePublished: pubIso,
                dateModified: a.updated_at || pubIso,
                author: { '@type': 'Organization', name: brandName },
                ...(cover ? { image: [cover] } : {})
            };

            filesMap[registerPage(`${prefixFile}blog/${a.slug}/index.html`, `${prefixPath}/blog/${a.slug}/`)] = renderSubpageLayout({
                lang,
                domain: cleanDomain,
                projectId: project.id,
                apiBase,
                brandName,
                primaryColor,
                whatsappClean: rawWa,
                email,
                address,
                canonicalPath: `${prefixPath}/blog/${a.slug}/`,
                altIdPath: `/blog/${a.slug}/`,
                altEnPath: `/en/blog/${a.slug}/`,
                bilingualEnabled,
                title: `${a.seo_title || aTitle} | ${brandName}`,
                description: String(aDesc).slice(0, 160),
                ogImage: cover,
                jsonLdObj: articleJsonLd,
                analyticsHtml,
                bodyHtml: `
                  <nav class="wd-breadcrumb">
                    <a href="${prefixPath || '/'}">${isEn ? 'Home' : 'Beranda'}</a><span>/</span>
                    <a href="${prefixPath}/blog/">${isEn ? 'Articles' : 'Artikel'}</a><span>/</span>
                    <span>${escapeHtml(aTitle)}</span>
                  </nav>
                  <article class="bg-white p-6 md:p-12 rounded-3xl border border-slate-200 shadow-sm max-w-4xl">
                    <h1 class="text-3xl md:text-4xl font-black text-slate-900 mb-4">${escapeHtml(aTitle)}</h1>
                    <div class="text-xs text-slate-400 font-semibold mb-6">${escapeHtml(String(pubIso).split('T')[0])} &middot; ${escapeHtml(brandName)}</div>
                    ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(aTitle)}" class="w-full rounded-2xl mb-8 object-cover max-h-96">` : ''}
                    <div class="wd-prose">${aBody}</div>
                  </article>
                `
            });
        }

        // E. Halaman Tentang (/about/index.html) & Kontak (/contact/index.html)
        const aboutDescText = String(
            (isEn && (siteData.overrides_en || {})['about.description_1'])
            || overrides['about.description_1']
            || overrides['about.description']
            || overrides['story.description']
            || overrides['seo.description']
            || `${brandName} hadir melayani pelanggan dengan standar mutu terpercaya.`
        );

        filesMap[registerPage(`${prefixFile}about/index.html`, `${prefixPath}/about/`)] = renderSubpageLayout({
            lang,
            domain: cleanDomain,
            projectId: project.id,
            apiBase,
            brandName,
            primaryColor,
            whatsappClean: rawWa,
            email,
            address,
            canonicalPath: `${prefixPath}/about/`,
            altIdPath: '/about/',
            altEnPath: '/en/about/',
            bilingualEnabled,
            title: `${isEn ? 'About Us' : 'Tentang Kami'} | ${brandName}`,
            description: aboutDescText.slice(0, 160),
            ogImage: sanitizeUrl(overrides['seo.og_image'] || '', ['https:', 'http:']),
            jsonLdObj: null,
            analyticsHtml,
            bodyHtml: `
              <nav class="wd-breadcrumb"><a href="${prefixPath || '/'}">${isEn ? 'Home' : 'Beranda'}</a><span>/</span><span>${isEn ? 'About' : 'Tentang Kami'}</span></nav>
              <div class="bg-white p-8 md:p-12 rounded-3xl border border-slate-200 shadow-sm max-w-4xl">
                <h1 class="text-3xl md:text-4xl font-black text-slate-900 mb-6">${escapeHtml(brandName)}</h1>
                <div class="wd-prose"><p>${escapeHtml(aboutDescText)}</p></div>
                ${brochurePdfUrl ? `<div class="mt-8"><a href="${escapeHtml(brochurePdfUrl)}" target="_blank" rel="noopener noreferrer" class="wd-theme-bg text-white px-6 py-3 rounded-xl font-bold text-sm inline-block">${isEn ? 'Download Company Profile (PDF)' : 'Unduh Company Profile (PDF)'}</a></div>` : ''}
              </div>
            `
        });

        filesMap[registerPage(`${prefixFile}contact/index.html`, `${prefixPath}/contact/`)] = renderSubpageLayout({
            lang,
            domain: cleanDomain,
            projectId: project.id,
            apiBase,
            brandName,
            primaryColor,
            whatsappClean: rawWa,
            email,
            address,
            canonicalPath: `${prefixPath}/contact/`,
            altIdPath: '/contact/',
            altEnPath: '/en/contact/',
            bilingualEnabled,
            title: `${isEn ? 'Contact & Inquiry' : 'Hubungi Kami'} | ${brandName}`,
            description: `${isEn ? 'Contact' : 'Hubungi'} ${brandName} ${address ? '- ' + address : ''}`.slice(0, 160),
            ogImage: sanitizeUrl(overrides['seo.og_image'] || '', ['https:', 'http:']),
            jsonLdObj: null,
            analyticsHtml,
            bodyHtml: `
              <nav class="wd-breadcrumb"><a href="${prefixPath || '/'}">${isEn ? 'Home' : 'Beranda'}</a><span>/</span><span>${isEn ? 'Contact' : 'Kontak'}</span></nav>
              <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 bg-white p-8 md:p-12 rounded-3xl border border-slate-200 shadow-sm">
                <div>
                  <h1 class="text-3xl font-black text-slate-900 mb-4">${isEn ? 'Get in Touch' : 'Hubungi Kami'}</h1>
                  <p class="text-slate-600 mb-6">${isEn ? 'Send us your inquiry and our team will respond promptly.' : 'Kirimkan pertanyaan atau permintaan penawaran Anda kepada tim kami.'}</p>
                  <div class="space-y-3 text-sm text-slate-700">
                    <p><strong>WhatsApp:</strong> +${escapeHtml(rawWa)}</p>
                    ${email ? `<p><strong>Email:</strong> ${escapeHtml(email)}</p>` : ''}
                    ${address ? `<p><strong>${isEn ? 'Address' : 'Alamat'}:</strong> ${escapeHtml(address)}</p>` : ''}
                  </div>
                </div>
                <form id="wd-subpage-lead-form" class="space-y-4">
                  <input id="wd-lead-name" type="text" required placeholder="${isEn ? 'Full Name *' : 'Nama Lengkap *'}" class="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm">
                  <input id="wd-lead-contact" type="text" required placeholder="${isEn ? 'Business Email or WhatsApp *' : 'Email atau Nomor WhatsApp *'}" class="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm">
                  <input id="wd-lead-company" type="text" placeholder="${isEn ? 'Company Name' : 'Nama Perusahaan (Opsional)'}" class="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm">
                  <textarea id="wd-lead-msg" rows="4" required placeholder="${isEn ? 'Your inquiry details...' : 'Tulis kebutuhan atau pesan Anda...'}" class="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"></textarea>
                  <button type="submit" class="w-full wd-theme-bg text-white py-3.5 rounded-xl font-bold text-sm">${isEn ? 'Submit Inquiry' : 'Kirim Pesan'}</button>
                  <p id="wd-lead-status" class="text-xs font-semibold text-emerald-600 hidden"></p>
                </form>
              </div>
              <script>
              document.getElementById('wd-subpage-lead-form')?.addEventListener('submit', function(e) {
                e.preventDefault();
                var pid = document.body.getAttribute('data-project-id');
                var api = (document.body.getAttribute('data-api-base') || 'https://api.hatitiga.com').replace(/\\/+$/, '');
                var name = document.getElementById('wd-lead-name').value.trim();
                var contact = document.getElementById('wd-lead-contact').value.trim();
                var company = document.getElementById('wd-lead-company').value.trim();
                var msg = document.getElementById('wd-lead-msg').value.trim();
                var isEmail = contact.indexOf('@') !== -1;
                if (pid) {
                  fetch(api + '/api/projects/' + encodeURIComponent(pid) + '/leads', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      sender_name: name,
                      sender_email: isEmail ? contact : '',
                      sender_phone: !isEmail ? contact : '',
                      sender_company: company,
                      message: msg
                    })
                  }).catch(function(){});
                }
                var st = document.getElementById('wd-lead-status');
                if (st) {
                  st.textContent = ${isEn ? "'Inquiry sent! Redirecting to WhatsApp...'" : "'Pesan tercatat! Mengarahkan ke WhatsApp...'"};
                  st.classList.remove('hidden');
                }
                window.open('https://wa.me/${escapeHtml(rawWa)}?text=' + encodeURIComponent(name + ' (' + contact + '): ' + msg), '_blank');
              });
              </script>
            `
        });
    };

    buildLanguagePages('id');
    if (bilingualEnabled) {
        buildLanguagePages('en');
    }

    // 2. catalog-index.json (Indeks ringan untuk pencarian klien instan)
    const catalogIndexObj = {
        generated_at: new Date().toISOString(),
        domain: cleanDomain,
        bilingual: bilingualEnabled,
        products: publishedProducts.map(p => ({
            slug: p.slug,
            name: p.name,
            name_en: p.name_en || null,
            category: p.category || 'umum',
            price_idr: Number(p.price_idr) || 0,
            weight_grams: Number(p.weight_grams) || 350,
            moq_text: p.moq_text || null,
            fob_price_text: p.fob_price_text || null,
            stock_status: p.stock_status || 'in_stock',
            image: (Array.isArray(p.images_json) && p.images_json[0]) || null
        })),
        articles: publishedArticles.map(a => ({
            slug: a.slug,
            title: a.title,
            title_en: a.title_en || null,
            excerpt: a.excerpt || '',
            published_at: a.published_at || null
        }))
    };
    const catalogIndexJson = JSON.stringify(catalogIndexObj);
    filesMap['catalog-index.json'] = catalogIndexJson;

    // 3. sitemap.xml & robots.txt
    const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map(u => `  <url><loc>${escapeHtml(u.loc)}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('\n')}
</urlset>`;
    filesMap['sitemap.xml'] = sitemapXml;

    filesMap['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: https://${cleanDomain}/sitemap.xml\n`;

    const tarGzBuffer = createTarGzBuffer(filesMap);

    return {
        filesCount: Object.keys(filesMap).length,
        urlsCount: sitemapUrls.length,
        indexHtml: finalIdIndex,
        sitemapXml,
        catalogIndexJson,
        tarGzBuffer
    };
}

/**
 * Menjalankan pembangunan bundel multi-halaman di dalam Worker Thread (Non-Blocking Event Loop)
 */
async function buildMultiPageSiteBundle(options = {}) {
    const isServerlessRuntime = Boolean(
        process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
    );
    if (options.useWorker === false || isServerlessRuntime) {
        return buildMultiPageSiteSync(options);
    }

    const workerScript = path.join(__dirname, '../workers/site-build-worker.js');
    return new Promise((resolve, reject) => {
        let settled = false;
        const worker = new Worker(workerScript, {
            workerData: {
                project: options.project || {},
                masterHtml: options.masterHtml || '',
                site_overrides: options.site_overrides || (options.project && options.project.site_overrides) || {},
                compiledIndexHtml: options.compiledIndexHtml || '',
                products: options.products || [],
                articles: options.articles || []
            }
        });

        const timer = setTimeout(() => {
            if (!settled) {
                settled = true;
                worker.terminate().catch(() => {});
                reject(new Error('Site build worker timeout (15s).'));
            }
        }, 15000);

        worker.on('message', (msg) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (msg && msg.ok) {
                resolve({
                    filesCount: msg.filesCount,
                    urlsCount: msg.urlsCount,
                    indexHtml: msg.indexHtml,
                    sitemapXml: msg.sitemapXml,
                    catalogIndexJson: msg.catalogIndexJson,
                    tarGzBuffer: Buffer.from(msg.tarGzBuffer)
                });
            } else {
                reject(new Error((msg && msg.error) || 'Worker build gagal.'));
            }
        });

        worker.on('error', (err) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(err);
        });

        worker.on('exit', (code) => {
            if (!settled && code !== 0) {
                settled = true;
                clearTimeout(timer);
                reject(new Error(`Site build worker berhenti dengan kode ${code}`));
            }
        });
    });
}

module.exports = {
    buildMultiPageSiteBundle,
    buildMultiPageSiteSync
};

