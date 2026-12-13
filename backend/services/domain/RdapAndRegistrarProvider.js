const BaseDomainProvider = require('./BaseDomainProvider');

const FQDN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

const WHOLESALE_PRICES_IDR = {
    '.my.id': 50000,
    '.com': 150000,
    '.id': 250000,
    '.co.id': 300000
};

const MAX_STANDARD_DOMAIN_COST_IDR = 400000;

function extractKnownTld(cleanDomain) {
    const sortedTlds = Object.keys(WHOLESALE_PRICES_IDR).sort((a, b) => b.length - a.length);
    for (const tld of sortedTlds) {
        if (cleanDomain.endsWith(tld)) return tld;
    }
    return null;
}

function getRdapEndpoint(cleanDomain, tld) {
    if (tld === '.id' || tld === '.my.id' || tld === '.co.id') {
        return `https://rdap.pandi.id/rdap/domain/${encodeURIComponent(cleanDomain)}`;
    }
    if (tld === '.com') {
        return `https://rdap.verisign.com/com/v1/domain/${encodeURIComponent(cleanDomain)}`;
    }
    return null;
}

class RdapAndRegistrarProvider extends BaseDomainProvider {
    constructor(options = {}) {
        super(options.providerName || 'rdap_registrar');
        this.apiKey = options.apiKey !== undefined ? options.apiKey : (process.env.REGISTRAR_API_KEY || '');
        this.apiUrl = (options.apiUrl !== undefined ? options.apiUrl : (process.env.REGISTRAR_API_URL || '')).replace(/\/+$/, '');
        this.fetchImpl = options.fetchImpl || global.fetch;
        this.timeoutMs = Number(options.timeoutMs) || 4500;
        this.idempotentOrders = new Map();
    }

    async fetchWithTimeout(url, init = {}) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        try {
            return await this.fetchImpl(url, {
                ...init,
                signal: controller.signal
            });
        } finally {
            clearTimeout(timer);
        }
    }

    checkPremiumIdRule(cleanDomain) {
        const parts = cleanDomain.split('.');
        const sld = parts[0] || '';
        const isDirectDotId = parts.length === 2 && parts[1] === 'id';
        if (isDirectDotId && sld.length <= 4) {
            return {
                domainName: cleanDomain,
                available: false,
                isPremium: true,
                price: 15000000,
                currency: 'IDR',
                reason: 'Domain .id dengan 2-4 karakter adalah Domain Premium PANDI dan tidak termasuk dalam paket standar.'
            };
        }
        return null;
    }

    async checkAvailability(domainName) {
        const cleanDomain = String(domainName || '').toLowerCase().trim();
        if (!FQDN_REGEX.test(cleanDomain)) {
            return {
                domainName: cleanDomain,
                available: false,
                price: 0,
                currency: 'IDR',
                reason: 'Format nama domain tidak valid.'
            };
        }

        const premiumBlock = this.checkPremiumIdRule(cleanDomain);
        if (premiumBlock) return premiumBlock;

        const tld = extractKnownTld(cleanDomain);
        if (!tld) {
            return {
                domainName: cleanDomain,
                available: false,
                price: 0,
                currency: 'IDR',
                reason: 'Ekstensi domain belum didukung dalam paket standar.'
            };
        }

        const basePrice = WHOLESALE_PRICES_IDR[tld] || 150000;

        // Jalur 1: API Registrar Terakreditasi jika URL & API Key tersedia
        if (this.apiUrl && this.apiKey) {
            try {
                const res = await this.fetchWithTimeout(
                    `${this.apiUrl}/domains/check?domain=${encodeURIComponent(cleanDomain)}`,
                    {
                        method: 'GET',
                        headers: {
                            'Authorization': `Bearer ${this.apiKey}`,
                            'Accept': 'application/json'
                        }
                    }
                );
                if (!res.ok) {
                    return {
                        domainName: cleanDomain,
                        available: false,
                        error: 'registrar_http_error',
                        price: basePrice,
                        currency: 'IDR',
                        reason: 'Layanan pengecekan registrar sedang sibuk. Silakan coba sesaat lagi.'
                    };
                }
                const payload = await res.json();
                const reportedPrice = Number(payload.price || basePrice);
                const isPremium = Boolean(payload.isPremium || payload.premium || reportedPrice > MAX_STANDARD_DOMAIN_COST_IDR);
                if (isPremium) {
                    return {
                        domainName: cleanDomain,
                        available: false,
                        isPremium: true,
                        price: reportedPrice,
                        currency: 'IDR',
                        reason: 'Domain berstatus Premium Registry dan berada di luar batas harga paket standar.'
                    };
                }
                const isAvailable = payload.available === true;
                return {
                    domainName: cleanDomain,
                    available: isAvailable,
                    isPremium: false,
                    price: reportedPrice,
                    currency: 'IDR',
                    source: this.name,
                    reason: isAvailable ? 'Domain tersedia untuk didaftarkan.' : 'Domain sudah terdaftar di registri.'
                };
            } catch (err) {
                return {
                    domainName: cleanDomain,
                    available: false,
                    error: 'registrar_lookup_failed',
                    price: basePrice,
                    currency: 'IDR',
                    reason: 'Koneksi ke registrar timeout. Demi keamanan pesanan, domain ditandai tidak tersedia sementara.'
                };
            }
        }

        // Jalur 2: Protokol RDAP Resmi PANDI (.id/.my.id/.co.id) & Verisign (.com) - Fail-Closed
        const rdapUrl = getRdapEndpoint(cleanDomain, tld);
        if (!rdapUrl) {
            return {
                domainName: cleanDomain,
                available: false,
                price: basePrice,
                currency: 'IDR',
                reason: 'Endpoint RDAP untuk ekstensi ini belum tersedia.'
            };
        }

        try {
            const res = await this.fetchWithTimeout(rdapUrl, {
                method: 'GET',
                headers: { 'Accept': 'application/rdap+json, application/json' }
            });

            if (res.status === 404) {
                return {
                    domainName: cleanDomain,
                    available: true,
                    isPremium: false,
                    price: basePrice,
                    currency: 'IDR',
                    source: 'rdap',
                    reason: 'Domain tersedia untuk didaftarkan.'
                };
            }

            if (res.status === 200) {
                return {
                    domainName: cleanDomain,
                    available: false,
                    isPremium: false,
                    price: basePrice,
                    currency: 'IDR',
                    source: 'rdap',
                    reason: 'Domain sudah terdaftar di registri resmi.'
                };
            }

            return {
                domainName: cleanDomain,
                available: false,
                error: `rdap_status_${res.status}`,
                price: basePrice,
                currency: 'IDR',
                reason: 'Registri domain mengembalikan status tidak pasti. Silakan coba beberapa saat lagi.'
            };
        } catch (err) {
            return {
                domainName: cleanDomain,
                available: false,
                error: 'rdap_timeout_or_network_error',
                price: basePrice,
                currency: 'IDR',
                reason: 'Pengecekan registri domain timeout. Demi keamanan pesanan, domain ditandai tidak tersedia sementara.'
            };
        }
    }

    async registerDomain({ domainName, durationYears = 1, registrant = {}, nameservers = [], idempotencyKey = null }) {
        const cleanDomain = String(domainName || '').toLowerCase().trim();
        const premiumBlock = this.checkPremiumIdRule(cleanDomain);
        if (premiumBlock) {
            return {
                success: false,
                ...premiumBlock
            };
        }

        if (idempotencyKey && this.idempotentOrders.has(idempotencyKey)) {
            return this.idempotentOrders.get(idempotencyKey);
        }

        if (!this.apiUrl || !this.apiKey) {
            return {
                success: false,
                error: 'registrar_unconfigured',
                domainName: cleanDomain,
                status: 'manual_registrar_queue',
                message: 'Kredensial API Registrar belum dikonfigurasi. Pendaftaran otomatis ditahan agar tidak menulis catatan palsu.'
            };
        }

        const headers = {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
        if (idempotencyKey) {
            headers['Idempotency-Key'] = String(idempotencyKey);
        }

        const res = await this.fetchWithTimeout(`${this.apiUrl}/domains/register`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                domainName: cleanDomain,
                durationYears: Math.max(parseInt(durationYears, 10) || 1, 1),
                registrant,
                nameservers: nameservers.length > 0 ? nameservers : ['ns1.webdagang.id', 'ns2.webdagang.id']
            })
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok || payload.success === false) {
            return {
                success: false,
                error: payload.error || `registrar_http_${res.status}`,
                domainName: cleanDomain,
                status: 'registration_failed',
                message: payload.message || 'Registrasi domain ditolak oleh API registrar.'
            };
        }

        const expDate = new Date();
        expDate.setFullYear(expDate.getFullYear() + Math.max(parseInt(durationYears, 10) || 1, 1));

        const normalized = {
            success: true,
            orderId: payload.orderId || payload.order_id || `REG-${Date.now()}`,
            domainName: cleanDomain,
            status: payload.status || 'active',
            expiresAt: payload.expiresAt || payload.expires_at || expDate.toISOString(),
            nameservers: payload.nameservers || (nameservers.length > 0 ? nameservers : ['ns1.webdagang.id', 'ns2.webdagang.id'])
        };

        if (idempotencyKey) {
            this.idempotentOrders.set(idempotencyKey, normalized);
        }

        return normalized;
    }

    async getDomainInfo(domainName) {
        const cleanDomain = String(domainName || '').toLowerCase().trim();
        const premiumBlock = this.checkPremiumIdRule(cleanDomain);
        if (premiumBlock) return premiumBlock;

        if (!this.apiUrl || !this.apiKey) {
            return {
                domainName: cleanDomain,
                status: 'registrar_unconfigured',
                isLocked: true,
                nameservers: [],
                expiresAt: null
            };
        }

        const res = await this.fetchWithTimeout(`${this.apiUrl}/domains/${encodeURIComponent(cleanDomain)}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Accept': 'application/json'
            }
        });
        if (!res.ok) {
            return {
                domainName: cleanDomain,
                status: 'unknown',
                isLocked: true,
                nameservers: [],
                expiresAt: null
            };
        }
        return await res.json();
    }

    async requestEppCode(domainName) {
        const cleanDomain = String(domainName || '').toLowerCase().trim();
        const premiumBlock = this.checkPremiumIdRule(cleanDomain);
        if (premiumBlock) return { success: false, ...premiumBlock };

        if (!this.apiUrl || !this.apiKey) {
            return {
                success: false,
                error: 'registrar_unconfigured',
                message: 'API Registrar belum terhubung. Silakan hubungi tim support untuk penerbitan kode EPP manual.'
            };
        }

        const res = await this.fetchWithTimeout(`${this.apiUrl}/domains/${encodeURIComponent(cleanDomain)}/epp-code`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Accept': 'application/json'
            }
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok || !payload.eppCode) {
            return {
                success: false,
                message: payload.message || 'Gagal menerbitkan kode EPP dari registrar.'
            };
        }
        return {
            success: true,
            eppCode: payload.eppCode,
            message: payload.message || `Kode EPP untuk ${cleanDomain} berhasil diterbitkan.`
        };
    }

    async setDnsRecords(domainName, records = []) {
        const cleanDomain = String(domainName || '').toLowerCase().trim();
        if (!this.apiUrl || !this.apiKey) {
            return {
                success: false,
                error: 'registrar_unconfigured',
                records,
                message: 'API DNS Registrar belum dikonfigurasi. Simpan salinan record DNS ini atau terapkan melalui panel DNS registrar.'
            };
        }

        const res = await this.fetchWithTimeout(`${this.apiUrl}/domains/${encodeURIComponent(cleanDomain)}/dns`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({ records })
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok || payload.success === false) {
            return {
                success: false,
                error: payload.error || `dns_http_${res.status}`,
                message: payload.message || 'Gagal menerapkan konfigurasi DNS pada registrar.'
            };
        }
        return {
            success: true,
            records: payload.records || records
        };
    }
}

module.exports = RdapAndRegistrarProvider;

