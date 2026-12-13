// =========================================================================
// 🌐 BASE DOMAIN PROVIDER (ABSTRACT CLASS)
// =========================================================================
// Kontrak standar untuk seluruh adapter registrar domain (IDCloudHost, Digital Registra, Mock).
// Memastikan decoupling total antara logika bisnis Webdagang dan API spesifik registrar.
// =========================================================================

class BaseDomainProvider {
    /**
     * @param {string} name - Nama unik identifier provider (misal: 'idcloudhost', 'mock')
     */
    constructor(name) {
        if (!name) throw new Error('Nama provider wajib ditentukan');
        this.name = name;
    }

    /**
     * Memeriksa ketersediaan nama domain langsung ke registrar / registry
     * @param {string} domainName - Nama domain lengkap (misal: kedaikopi.com)
     * @returns {Promise<{ available: boolean, price: number, currency: string, reason?: string }>}
     */
    async checkAvailability(domainName) {
        throw new Error(`[${this.name}] checkAvailability() belum diimplementasikan`);
    }

    /**
     * Mendaftarkan nama domain baru atas nama kustomer (Legal Registrant)
     * @param {Object} params
     * @param {string} params.domainName - Nama domain
     * @param {number} params.durationYears - Durasi pendaftaran (tahun)
     * @param {Object} params.registrant - Data kustomer { name, email, phone, address, city, province, country, postalCode }
     * @param {string[]} [params.nameservers] - Daftar nameserver kustom (default: cloudflare/registrar DNS)
     * @param {string} params.idempotencyKey - Kunci pencegah pendaftaran ganda
     * @returns {Promise<{ success: boolean, orderId: string, status: string, expiresAt: string, raw?: any }>}
     */
    async registerDomain(params) {
        throw new Error(`[${this.name}] registerDomain() belum diimplementasikan`);
    }

    /**
     * Mengambil informasi status domain, nameserver, tanggal kadaluarsa, dan status lock
     * @param {string} domainName
     * @returns {Promise<{ domainName: string, status: string, nameservers: string[], expiresAt: string, isLocked: boolean }>}
     */
    async getDomainInfo(domainName) {
        throw new Error(`[${this.name}] getDomainInfo() belum diimplementasikan`);
    }

    /**
     * Meminta kode otorisasi transfer domain (EPP Code / Auth Code)
     * [SECURITY PRINCIPLE] Kode EPP TIDAK PERNAH DISIMPAN di database.
     * Kode ini diambil langsung via API saat kustomer meminta setelah re-autentikasi dan dikirim ke email terdaftar.
     * @param {string} domainName
     * @returns {Promise<{ success: boolean, eppCode: string, message: string }>}
     */
    async requestEppCode(domainName) {
        throw new Error(`[${this.name}] requestEppCode() belum diimplementasikan`);
    }

    /**
     * Mengatur entri DNS (A, CNAME, TXT, MX) pada zona DNS registrar terkelola
     * @param {string} domainName
     * @param {Array<{ type: string, name: string, content: string, ttl?: number }>} records
     * @returns {Promise<{ success: boolean, records: Array }>}
     */
    async setDnsRecords(domainName, records) {
        throw new Error(`[${this.name}] setDnsRecords() belum diimplementasikan`);
    }
}

module.exports = BaseDomainProvider;

