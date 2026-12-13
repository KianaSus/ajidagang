// =========================================================================
// 🧪 MOCK DOMAIN PROVIDER (SANDBOX & DEV SIMULATOR)
// =========================================================================
// Mensimulasikan perilaku API Registrar Wholesale (IDCloudHost / Digital Registra)
// tanpa memotong saldo deposit riil dan tanpa ketergantungan koneksi internet.
// =========================================================================

const BaseDomainProvider = require('./BaseDomainProvider');

class MockDomainProvider extends BaseDomainProvider {
    constructor() {
        super('mock');
        this.registeredDomains = new Map();
        this.idempotentOrders = new Map();

        // Seed domain yang disimulasikan sudah terpakai
        this.registeredDomains.set('google.com', { status: 'active', expiresAt: '2030-01-01T00:00:00.000Z' });
        this.registeredDomains.set('webdagang.id', { status: 'active', expiresAt: '2028-12-31T00:00:00.000Z' });
        this.registeredDomains.set('hatitiga.com', { status: 'active', expiresAt: '2028-12-31T00:00:00.000Z' });
    }

    /**
     * Cek ketersediaan nama domain
     */
    async checkAvailability(domainName) {
        const cleanDomain = (domainName || '').toLowerCase().trim();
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
        
        // Simulasi jika nama domain mengandung 'taken' atau sudah ada di seed
        const isTaken = cleanDomain.includes('taken') || this.registeredDomains.has(cleanDomain);
        
        const prices = {
            '.my.id': 50000,
            '.co.id': 300000,
            '.com': 150000,
            '.id': 250000
        };
        const ext = Object.keys(prices).sort((a, b) => b.length - a.length).find(e => cleanDomain.endsWith(e)) || '.com';

        return {
            domainName: cleanDomain,
            available: !isTaken,
            price: prices[ext] || 150000,
            currency: 'IDR',
            reason: isTaken ? 'Domain sudah terdaftar di registri (simulasi).' : 'Domain tersedia untuk didaftarkan.'
        };
    }

    /**
     * Mendaftarkan nama domain baru (simulasi instan)
     */
    async registerDomain({ domainName, durationYears = 1, registrant = {}, nameservers = [], idempotencyKey = null }) {
        const cleanDomain = (domainName || '').toLowerCase().trim();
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

        // Cek idempotency: jika request dengan kunci yang sama sudah pernah dieksekusi
        if (idempotencyKey && this.idempotentOrders.has(idempotencyKey)) {
            console.log(`[MOCK DOMAIN] ⚡ Idempotency hit untuk kunci: ${idempotencyKey}`);
            return this.idempotentOrders.get(idempotencyKey);
        }

        // Hitung tanggal kadaluarsa
        const expDate = new Date();
        expDate.setFullYear(expDate.getFullYear() + Math.max(parseInt(durationYears, 10) || 1, 1));
        const expiresAt = expDate.toISOString();

        const orderId = 'MOCK-REG-' + Math.random().toString(36).substring(2, 10).toUpperCase();

        const result = {
            success: true,
            orderId: orderId,
            domainName: cleanDomain,
            status: 'active',
            expiresAt: expiresAt,
            nameservers: nameservers.length > 0 ? nameservers : ['ns1.webdagang.id', 'ns2.webdagang.id'],
            registrant: {
                name: registrant.name || 'Pelanggan HatiTiga',
                email: registrant.email || 'customer@webdagang.id'
            },
            registeredAt: new Date().toISOString()
        };

        // Simpan ke memori simulasi
        this.registeredDomains.set(cleanDomain, {
            status: 'active',
            orderId: orderId,
            expiresAt: expiresAt,
            registrant: registrant,
            nameservers: result.nameservers
        });

        if (idempotencyKey) {
            this.idempotentOrders.set(idempotencyKey, result);
        }

        console.log(`[MOCK DOMAIN] ✅ Domain ${cleanDomain} berhasil didaftarkan (Order: ${orderId}, Exp: ${expiresAt})`);
        return result;
    }

    /**
     * Ambil informasi detail domain
     */
    async getDomainInfo(domainName) {
        const cleanDomain = (domainName || '').toLowerCase().trim();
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
        const record = this.registeredDomains.get(cleanDomain);

        if (!record) {
            return {
                domainName: cleanDomain,
                status: 'unregistered',
                isLocked: false,
                nameservers: [],
                expiresAt: null
            };
        }

        return {
            domainName: cleanDomain,
            status: record.status || 'active',
            orderId: record.orderId,
            isLocked: true,
            nameservers: record.nameservers || ['ns1.webdagang.id', 'ns2.webdagang.id'],
            expiresAt: record.expiresAt
        };
    }

    /**
     * Permintaan kode EPP (On-Demand)
     */
    async requestEppCode(domainName) {
        const cleanDomain = (domainName || '').toLowerCase().trim();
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
        const record = this.registeredDomains.get(cleanDomain);

        if (!record) {
            return {
                success: false,
                message: `Domain ${cleanDomain} tidak ditemukan di sistem registrar.`
            };
        }

        // Menghasilkan kode EPP dinamis sekali pakai untuk simulasi
        const mockEpp = 'EPP-' + Math.random().toString(36).substring(2, 8).toUpperCase() + '-H3';

        return {
            success: true,
            eppCode: mockEpp,
            message: `Kode EPP untuk ${cleanDomain} berhasil diterbitkan.`
        };
    }

    /**
     * Konfigurasi entri DNS
     */
    async setDnsRecords(domainName, records = []) {
        console.log(`[MOCK DOMAIN] ⚙️ Mengatur ${records.length} DNS record untuk ${domainName}:`, records);
        return {
            success: true,
            records: records
        };
    }
}

module.exports = MockDomainProvider;

