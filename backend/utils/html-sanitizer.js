const { JSDOM } = require('jsdom');
const { sanitizeUrl } = require('./template-compiler');

const ALLOWED_TAGS = new Set([
    'p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li',
    'strong', 'b', 'em', 'i', 'blockquote',
    'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'br', 'hr'
]);

function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function sanitizeSlug(rawInput, fallbackPrefix = 'item') {
    const cleaned = String(rawInput || '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80);
    return cleaned || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

/**
 * Sanitasi HTML artikel secara ketat menggunakan allowlist tag & atribut pada DOM
 */
function sanitizeRichHtml(rawHtml) {
    if (!rawHtml || typeof rawHtml !== 'string') return '';
    const trimmed = rawHtml.slice(0, 150000);
    const dom = new JSDOM(`<!DOCTYPE html><body><div id="root">${trimmed}</div></body>`);
    const doc = dom.window.document;
    const root = doc.getElementById('root');

    function cleanNode(node) {
        const children = Array.from(node.childNodes);
        for (const child of children) {
            if (child.nodeType === 3) {
                // Text node aman
                continue;
            }
            if (child.nodeType !== 1) {
                // Hapus comment, processing instruction, CDATA
                child.remove();
                continue;
            }
            const tag = child.tagName.toLowerCase();
            if (['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'input', 'textarea', 'button', 'meta', 'link', 'base'].includes(tag)) {
                child.remove();
                continue;
            }
            if (!ALLOWED_TAGS.has(tag)) {
                // Unwrap elemen tidak dikenal namun tetap sanitasi anak-anaknya
                cleanNode(child);
                while (child.firstChild) {
                    node.insertBefore(child.firstChild, child);
                }
                child.remove();
                continue;
            }

            // Bersihkan seluruh atribut lalu terapkan allowlist per tag
            const attrs = Array.from(child.attributes);
            const rawHref = child.getAttribute('href');
            const rawSrc = child.getAttribute('src');
            const rawAlt = child.getAttribute('alt');

            for (const attr of attrs) {
                child.removeAttribute(attr.name);
            }

            if (tag === 'a') {
                const safeHref = sanitizeUrl(rawHref || '', ['https:', 'http:', 'mailto:', 'tel:'], { allowHash: true });
                if (safeHref) {
                    child.setAttribute('href', safeHref);
                    if (safeHref.startsWith('http')) {
                        child.setAttribute('rel', 'noopener noreferrer');
                        child.setAttribute('target', '_blank');
                    }
                } else {
                    child.setAttribute('href', '#');
                }
            } else if (tag === 'img') {
                const safeSrc = sanitizeUrl(rawSrc || '', ['https:', 'http:']);
                if (!safeSrc) {
                    child.remove();
                    continue;
                }
                child.setAttribute('src', safeSrc);
                child.setAttribute('alt', (rawAlt || '').slice(0, 160));
                child.setAttribute('loading', 'lazy');
            }

            cleanNode(child);
        }
    }

    cleanNode(root);
    return root.innerHTML.trim();
}

/**
 * Konversi Markdown ringan yang di-escape penuh ke HTML aman untuk deskripsi produk
 */
function renderSafeMarkdown(mdText) {
    if (!mdText || typeof mdText !== 'string') return '';
    const lines = mdText.replace(/\r\n/g, '\n').slice(0, 50000).split('\n');
    const out = [];
    let inList = false;

    const formatInline = (text) => {
        return escapeHtml(text)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>');
    };

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) {
            if (inList) {
                out.push('</ul>');
                inList = false;
            }
            continue;
        }
        if (line.startsWith('### ')) {
            if (inList) { out.push('</ul>'); inList = false; }
            out.push(`<h3>${formatInline(line.slice(4))}</h3>`);
        } else if (line.startsWith('## ')) {
            if (inList) { out.push('</ul>'); inList = false; }
            out.push(`<h2>${formatInline(line.slice(3))}</h2>`);
        } else if (line.startsWith('- ') || line.startsWith('* ')) {
            if (!inList) { out.push('<ul>'); inList = true; }
            out.push(`<li>${formatInline(line.slice(2))}</li>`);
        } else {
            if (inList) { out.push('</ul>'); inList = false; }
            out.push(`<p>${formatInline(line)}</p>`);
        }
    }
    if (inList) out.push('</ul>');
    return out.join('\n');
}

module.exports = {
    escapeHtml,
    sanitizeSlug,
    sanitizeRichHtml,
    renderSafeMarkdown
};

