// =========================================================================
// 🌐 PAYMENT SERVICE (PROVIDER-AGNOSTIC MANAGER)
// Mengelola pemilihan gateway (Midtrans, Xendit, atau Mock Sandbox) secara dinamis.
// =========================================================================

const MidtransPaymentProvider = require('./MidtransPaymentProvider');
const XenditPaymentProvider = require('./XenditPaymentProvider');
const MockPaymentProvider = require('./MockPaymentProvider');

class PaymentService {
    constructor() {
        this.mockProvider = new MockPaymentProvider();
        this.initProvider();
    }

    initProvider() {
        const providerName = (process.env.PAYMENT_PROVIDER || 'midtrans').toLowerCase();
        const midtransKey = process.env.MIDTRANS_SERVER_KEY || '';
        const xenditKey = process.env.XENDIT_SECRET_KEY || '';

        const isMidtransKeyPlaceholder = !midtransKey || 
            midtransKey.includes('YOUR_SANDBOX_KEY') || 
            midtransKey === 'SB-Mid-server-YOUR_SANDBOX_KEY';
        const allowDemoMock = process.env.ALLOW_DEMO_PAYMENT === 'true' && process.env.MIDTRANS_IS_PRODUCTION !== 'true';

        if (providerName === 'mock' && (process.env.NODE_ENV !== 'production' || allowDemoMock)) {
            console.warn('⚠️ [PAYMENT SERVICE] Mode Mock Sandbox Simulator aktif (Demo/Dev).');
            this.activeProvider = this.mockProvider;
            return;
        }

        if (providerName === 'xendit') {
            if (!xenditKey && (process.env.NODE_ENV !== 'production' || allowDemoMock)) {
                console.warn('⚠️ [PAYMENT SERVICE] XENDIT_SECRET_KEY belum diisi. Menggunakan Mock Sandbox Provider untuk dev/demo.');
                this.activeProvider = this.mockProvider;
            } else {
                console.log('✅ [PAYMENT SERVICE] Mengaktifkan Xendit Payment Gateway Provider.');
                this.activeProvider = new XenditPaymentProvider();
            }
        } else {
            // Default: Midtrans
            if (isMidtransKeyPlaceholder && (process.env.NODE_ENV !== 'production' || allowDemoMock)) {
                console.warn('⚠️ [PAYMENT SERVICE] MIDTRANS_SERVER_KEY masih placeholder/kosong. Menggunakan Mock Sandbox Simulator untuk dev/demo.');
                this.activeProvider = this.mockProvider;
            } else {
                console.log(`✅ [PAYMENT SERVICE] Mengaktifkan Midtrans Gateway Provider (${process.env.MIDTRANS_IS_PRODUCTION === 'true' ? 'PRODUCTION' : 'SANDBOX'}).`);
                this.activeProvider = new MidtransPaymentProvider();
            }
        }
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

    async createDynamicQris(params) {
        return await this.getProvider().createDynamicQris(params);
    }

    verifyWebhookSignature(payload, headers) {
        return this.getProvider().verifyWebhookSignature(payload, headers);
    }

    parseWebhookPayload(payload, headers) {
        return this.getProvider().parseWebhookPayload(payload, headers);
    }

    async checkTransactionStatus(orderId) {
        return await this.getProvider().checkTransactionStatus(orderId);
    }

    simulateSandboxSuccess(orderId) {
        if (this.activeProvider instanceof MockPaymentProvider) {
            return this.activeProvider.simulateSuccess(orderId);
        }
        return false;
    }
}

// Export singleton instance
module.exports = new PaymentService();
