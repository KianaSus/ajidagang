const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const { compileSiteHtml } = require('../utils/template-compiler');

const TEMPLATES_DIR = path.join(__dirname, '../../templates');
const TEMPLATE_SLUGS = ['agriorganic', 'brewhaven', 'corptrust', 'globaltrade', 'lokalonlineshop'];
const REQUIRED_SEO_KEYS = ['seo.title', 'seo.description', 'seo.og_title', 'seo.og_description', 'seo.og_image'];

// Mirror exact extraction logic of customer_dashboard.js extractSiteOverridesFromIframe
function simulateDashboardExtraction(html) {
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const overrides = {};
    const hidden_sections = [];

    doc.querySelectorAll('[data-edit]').forEach(el => {
        const key = el.getAttribute('data-edit');
        if (!key) return;
        const type = (el.getAttribute('data-edit-type') || 'text').toLowerCase().trim();
        const tag = el.tagName.toLowerCase();

        if (tag === 'meta') {
            const content = el.getAttribute('content');
            if (content !== null) overrides[key] = content.trim();
        } else if (tag === 'img') {
            const src = el.getAttribute('src');
            if (src) overrides[key] = src;
        } else if (tag === 'a') {
            const href = el.getAttribute('href');
            const text = el.textContent ? el.textContent.trim() : '';
            if (type === 'whatsapp') {
                overrides[key] = href || text;
                if (text) overrides[`${key}.text`] = text;
            } else if (type === 'link') {
                if (href) overrides[key] = href;
                if (text) overrides[`${key}.text`] = text;
            } else {
                overrides[key] = text;
                if (href && type === 'text') overrides[`${key}.href`] = href;
            }
        } else {
            overrides[key] = el.textContent ? el.textContent.trim() : '';
        }
    });

    doc.querySelectorAll('[data-section]').forEach(el => {
        const secName = el.getAttribute('data-section');
        if (secName && (el.style.display === 'none' || el.classList.contains('hidden'))) {
            if (!hidden_sections.includes(secName)) hidden_sections.push(secName);
        }
    });

    return { overrides, hidden_sections };
}

function runTemplateContractSuite() {
    console.log('====================================================');
    console.log('🎨 MEMULAI VERIFIKASI KONTRAK 5 MASTER TEMPLATE');
    console.log('====================================================\n');

    const baseCssPath = path.join(__dirname, '../../assets/template-base.css');
    assert.ok(fs.existsSync(baseCssPath), 'File assets/template-base.css wajib tersedia');
    const baseCssSize = fs.statSync(baseCssPath).size;
    assert.ok(baseCssSize > 10000, 'assets/template-base.css wajib berisi stylesheet precompiled lengkap');
    console.log(`  - Precompiled stylesheet assets/template-base.css terverifikasi (${baseCssSize} bytes)\n`);

    for (const slug of TEMPLATE_SLUGS) {
        const tplPath = path.join(TEMPLATES_DIR, slug, 'v1.html');
        assert.ok(fs.existsSync(tplPath), `Template ${slug}/v1.html tidak ditemukan`);
        const rawHtml = fs.readFileSync(tplPath, 'utf8');

        // 1. Bebas dari cdn.tailwindcss.com runtime JIT
        assert.ok(!rawHtml.includes('cdn.tailwindcss.com'), `[${slug}] Dilarang memuat cdn.tailwindcss.com di produksi`);

        const dom = new JSDOM(rawHtml);
        const doc = dom.window.document;

        // 2. Validasi sintaks JS inline di setiap <script>
        doc.querySelectorAll('script').forEach((scriptEl, idx) => {
            if (!scriptEl.getAttribute('src') && scriptEl.textContent.trim()) {
                try {
                    new Function(scriptEl.textContent);
                } catch (syntaxErr) {
                    throw new Error(`[${slug}] Script inline #${idx + 1} gagal kompilasi JS: ${syntaxErr.message}`);
                }
            }
        });

        // 3. Validasi keunikan [data-edit] & jumlah minimum >= 25 elemen di <body>
        const allEditEls = Array.from(doc.querySelectorAll('[data-edit]'));
        const bodyEditEls = Array.from(doc.body.querySelectorAll('[data-edit]'));
        const seenKeys = new Set();
        for (const el of allEditEls) {
            const k = el.getAttribute('data-edit');
            assert.ok(k && k.trim(), `[${slug}] Terdapat atribut data-edit kosong`);
            assert.ok(!seenKeys.has(k), `[${slug}] Duplikasi kunci data-edit terdeteksi: ${k}`);
            seenKeys.add(k);
        }
        assert.ok(bodyEditEls.length >= 25, `[${slug}] Jumlah [data-edit] pada body (${bodyEditEls.length}) kurang dari batas kontrak >= 25`);

        // 4. Validasi kontrak wajib SEO <head>
        for (const reqKey of REQUIRED_SEO_KEYS) {
            assert.ok(seenKeys.has(reqKey), `[${slug}] Tag SEO wajib "${reqKey}" belum tersedia di <head>`);
        }

        // 5. Validasi keberadaan [data-section]
        const sections = Array.from(doc.querySelectorAll('[data-section]')).map(s => s.getAttribute('data-section'));
        assert.ok(sections.length >= 5, `[${slug}] Jumlah [data-section] minimal 5 bagian`);

        // 6. Round-Trip Fidelity Test: Extract -> Modify -> Compile (keepEditorAttributes) -> Re-Extract
        const initialExtract = simulateDashboardExtraction(rawHtml);
        const mutatedOverrides = Object.assign({}, initialExtract.overrides, {
            'seo.title': `Situs Resmi ${slug.toUpperCase()} - Uji Kontrak`,
            'seo.description': `Deskripsi SEO teruji untuk ${slug} tanpa kehilangan atribut content.`,
            'seo.og_image': 'https://cdn.hatitiga.com/uploads/og-banner-test.webp',
            'brand.name': `Brand ${slug.toUpperCase()}`,
            'hero.title': `Judul Utama ${slug} Teruji`
        });

        const compiledEditorPreview = compileSiteHtml(
            rawHtml,
            {
                overrides: mutatedOverrides,
                theme: { '--color-primary': '#0f766e', '--font-heading': "'Inter', sans-serif" },
                hidden_sections: []
            },
            {
                id: '22222222-3333-4444-5555-666666666666',
                domain_name: `${slug}.my.id`,
                business_name: `Brand ${slug.toUpperCase()}`,
                keepEditorAttributes: true
            }
        );

        const secondExtract = simulateDashboardExtraction(compiledEditorPreview);
        assert.strictEqual(secondExtract.overrides['seo.title'], mutatedOverrides['seo.title'], `[${slug}] Round-trip seo.title meleset`);
        assert.strictEqual(secondExtract.overrides['seo.description'], mutatedOverrides['seo.description'], `[${slug}] Round-trip seo.description meleset`);
        assert.strictEqual(secondExtract.overrides['seo.og_image'], mutatedOverrides['seo.og_image'], `[${slug}] Round-trip seo.og_image meleset`);
        assert.strictEqual(secondExtract.overrides['brand.name'], mutatedOverrides['brand.name'], `[${slug}] Round-trip brand.name meleset`);
        assert.strictEqual(secondExtract.overrides['hero.title'], mutatedOverrides['hero.title'], `[${slug}] Round-trip hero.title meleset`);

        // Pastikan tombol <a> bertipe text tidak berubah teksnya menjadi nilai href (#anchor)
        for (const el of bodyEditEls) {
            if (el.tagName.toUpperCase() === 'A' && (el.getAttribute('data-edit-type') || 'text') === 'text') {
                const key = el.getAttribute('data-edit');
                const origHref = el.getAttribute('href');
                if (origHref && origHref.startsWith('#')) {
                    assert.notStrictEqual(
                        secondExtract.overrides[key],
                        origHref,
                        `[${slug}] Teks tombol <a data-edit="${key}"> tertimpa oleh href "${origHref}"`
                    );
                }
            }
        }

        // 7. Production Compile: Pastikan seluruh atribut [data-edit] & [data-section] dibersihkan untuk output publik
        const compiledProd = compileSiteHtml(
            rawHtml,
            {
                overrides: mutatedOverrides,
                theme: { '--color-primary': '#0f766e' },
                hidden_sections: [sections[sections.length - 1]],
                integrations: {
                    ga4_measurement_id: 'G-TEST123456',
                    google_site_verification: 'verifyTokenAbcDef1234567890Xyz'
                }
            },
            {
                id: '22222222-3333-4444-5555-666666666666',
                domain_name: `${slug}.my.id`,
                business_name: `Brand ${slug.toUpperCase()}`
            }
        );
        const prodDom = new JSDOM(compiledProd);
        assert.strictEqual(prodDom.window.document.querySelectorAll('[data-edit]').length, 0, `[${slug}] Output produksi masih menyisakan [data-edit]`);
        assert.strictEqual(prodDom.window.document.querySelectorAll('[data-section]').length, 0, `[${slug}] Output produksi masih menyisakan [data-section]`);
        assert.ok(prodDom.window.document.querySelector('#wd-ga4-loader'), `[${slug}] GA4 tervalidasi gagal disuntikkan`);
        assert.strictEqual(prodDom.window.document.body.getAttribute('data-project-id'), '22222222-3333-4444-5555-666666666666');

        console.log(`✅ [${slug}] LULUS: ${bodyEditEls.length} body [data-edit], ${sections.length} [data-section], JS valid, & round-trip identik!`);
    }

    console.log('\n====================================================');
    console.log('🎉 SELURUH 5 MASTER TEMPLATE LULUS UJI KONTRAK 100%!');
    console.log('====================================================');
}

try {
    runTemplateContractSuite();
    process.exit(0);
} catch (err) {
    console.error('❌ UJI KONTRAK TEMPLATE GAGAL:', err);
    process.exit(1);
}

