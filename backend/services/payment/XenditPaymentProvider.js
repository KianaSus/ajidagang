// =========================================================================
// 🟣 XENDIT PAYMENT PROVIDER
// Adapter untuk Xendit QR Codes / Invoices.
// =========================================================================

const axios = require('axios');
const BasePaymentProvider = require('./BasePaymentProvider');

class XenditPaymentProvider extends BasePaymentProvider {
    constructor(config = {}) {
        super('xendit');
        this.secretKey = config.secretKey || process.env.XENDIT_SECRET_KEY || '';
        this.webhookToken = config.webhookToken || process.env.XENDIT_WEBHOOK_TOKEN || '';
        this.baseUrl = 'https://api.xendit.co';
    }

    getAuthHeader() {
        if (!this.secretKey) {
            throw new Error('XENDIT_SECRET_KEY belum dikonfigurasi di file .env');
        }
        const auth = Buffer.from(this.secretKey + ':').toString('base64');
        return {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
        };
    }

    /**
     * Menerbitkan Dynamic QRIS via Xendit QR Code API atau Invoice
     */
    async createDynamicQris({ orderId, amount, customer = {}, items = [], expiryMinutes = 15 }) {
        try {
            // Xendit mendukung POST /qr_codes (Dynamic QR)
            const payload = {
                external_id: orderId,
                type: 'DYNAMIC',
                callback_url: process.env.PAYMENT_WEBHOOK_URL || '',
                amount: Math.round(amount),
                currency: 'IDR'
            };

            console.log(`[XENDIT] Mengirim request Dynamic QR Code untuk Order: ${orderId} (Rp ${amount})`);

            const response = await axios.post(`${this.baseUrl}/qr_codes`, payload, {
                headers: this.getAuthHeader(),
                timeout: 10000
            });

            const data = response.data;
            const expDate = new Date(Date.now() + expiryMinutes * 60 * 1000);

            // Xendit QR code string dapat digenerate sebagai QR image via API atau data string
            const qrString = data.qr_string || '';
            const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrString)}`;

            return {
                success: true,
                orderId: data.external_id,
                transactionId: data.id,
                amount: data.amount,
                currency: data.currency || 'IDR',
                qrImageUrl: qrImageUrl,
                qrString: qrString,
                expiresAt: expDate.toISOString(),
                provider: 'xendit',
                status: (data.status || 'ACTIVE').toLowerCase(),
                raw: data
            };
        } catch (error) {
            const errData = error.response ? error.response.data : error.message;
            console.error('[XENDIT] Gagal membuat Dynamic QR Code:', errData);
            throw new Error(`Xendit Error: ${errData.message || JSON.stringify(errData)}`);
        }
    }

    verifyWebhookSignature(payload, headers = {}) {
        const incomingToken = headers['x-callback-token'] || headers['X-Callback-Token'];
        if (!this.webhookToken || !incomingToken) {
            console.warn('[XENDIT SECURITY] Webhook token tidak tersedia untuk verifikasi');
            return false;
        }
        return incomingToken === this.webhookToken;
    }

    parseWebhookPayload(payload) {
        const rawStatus = (payload.status || '').toUpperCase();
        let normalizedStatus = 'PENDING';

        if (rawStatus === 'COMPLETED' || rawStatus === 'PAID' || rawStatus === 'SETTLED') {
            normalizedStatus = 'PAID';
        } else if (rawStatus === 'EXPIRED') {
            normalizedStatus = 'EXPIRED';
        } else if (rawStatus === 'FAILED') {
            normalizedStatus = 'FAILED';
        }

        return {
            orderId: payload.external_id,
            transactionId: payload.id,
            amount: parseFloat(payload.amount),
            currency: payload.currency || 'IDR',
            status: normalizedStatus,
            rawStatus: rawStatus,
            paidAt: normalizedStatus === 'PAID' ? (payload.paid_at || new Date().toISOString()) : null,
            fraudStatus: 'accept',
            paymentType: 'qris'
        };
    }

    async checkTransactionStatus(orderId) {
        try {
            // Cek status via Xendit QR API
            const response = await axios.get(`${this.baseUrl}/qr_codes/${encodeURIComponent(orderId)}`, {
                headers: this.getAuthHeader(),
                timeout: 8000
            });

            const data = response.data;
            const parsed = this.parseWebhookPayload(data);

            return {
                orderId: data.external_id,
                transactionId: data.id,
                amount: parseFloat(data.amount),
                status: parsed.status,
                rawStatus: data.status,
                paidAt: parsed.paidAt,
                raw: data
            };
        } catch (error) {
            const errData = error.response ? error.response.data : error.message;
            throw new Error(`Xendit Status Check Error: ${errData.message || error.message}`);
        }
    }
}

module.exports = XenditPaymentProvider;
