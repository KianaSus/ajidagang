const MockDomainProvider = require('./MockDomainProvider');
const RdapAndRegistrarProvider = require('./RdapAndRegistrarProvider');

class DomainService {
    constructor() {
        this.mockProvider = new MockDomainProvider();
        this.activeProvider = null;
        this.initProvider();
    }

    initProvider() {
        const providerName = (process.env.DOMAIN_PROVIDER || 'mock').toLowerCase().trim();
        const apiKey = process.env.REGISTRAR_API_KEY || '';
        const apiUrl = process.env.REGISTRAR_API_URL || '';
        const isProd = process.env.NODE_ENV === 'production';

        if (isProd) {
            const prodProviderName = (providerName === 'mock' || !providerName) ? 'rdap_registrar' : providerName;
            console.log(`✅ [DOMAIN SERVICE] Mode Produksi aktif: menggunakan RdapAndRegistrarProvider (${prodProviderName}).`);
            this.activeProvider = new RdapAndRegistrarProvider({
                providerName: prodProviderName,
                apiKey,
                apiUrl
            });
            return;
        }

        if (providerName === 'rdap') {
            console.log('✅ [DOMAIN SERVICE] Mengaktifkan RDAP Live Registry Provider.');
            this.activeProvider = new RdapAndRegistrarProvider({
                providerName: 'rdap',
                apiKey,
                apiUrl
            });
            return;
        }

        if (providerName === 'idcloudhost' || providerName === 'digitalregistra') {
            if (!apiKey || !apiUrl) {
                console.warn(`⚠️ [DOMAIN SERVICE] REGISTRAR_API_KEY / REGISTRAR_API_URL belum diisi untuk ${providerName} di non-production. Menggunakan Mock Domain Provider untuk dev.`);
                this.activeProvider = this.mockProvider;
            } else {
                console.log(`✅ [DOMAIN SERVICE] Mengaktifkan ${providerName} Wholesale Domain Provider.`);
                this.activeProvider = new RdapAndRegistrarProvider({
                    providerName,
                    apiKey,
                    apiUrl
                });
            }
            return;
        }

        console.log('✅ [DOMAIN SERVICE] Mengaktifkan Mock Domain Provider Simulator (Sandbox/Dev).');
        this.activeProvider = this.mockProvider;
    }

    getProvider() {
        if (!this.activeProvider) {
            this.initProvider();
        }
        return this.activeProvider;
    }

    getActiveProviderName() {
        return this.getProvider().name;
    }

    async checkAvailability(domainName) {
        return await this.getProvider().checkAvailability(domainName);
    }

    async registerDomain(params) {
        return await this.getProvider().registerDomain(params);
    }

    async getDomainInfo(domainName) {
        return await this.getProvider().getDomainInfo(domainName);
    }

    async requestEppCode(domainName) {
        return await this.getProvider().requestEppCode(domainName);
    }

    async setDnsRecords(domainName, records) {
        return await this.getProvider().setDnsRecords(domainName, records);
    }
}

const singleton = new DomainService();
singleton.DomainService = DomainService;
singleton.RdapAndRegistrarProvider = RdapAndRegistrarProvider;
module.exports = singleton;
