// =========================================================================
// 🟢 MIDTRANS PAYMENT PROVIDER (DYNAMIC QRIS)
// Implementasi resmi Midtrans Core API QRIS dengan validasi SHA512 signature.
// =========================================================================

const axios = require('axios');
const crypto = require('crypto');
const BasePaymentProvider = require('./BasePaymentProvider');

class MidtransPaymentProvider extends BasePaymentProvider {
    constructor(config = {}) {
        super('midtrans');
        this.serverKey = config.serverKey || process.env.MIDTRANS_SERVER_KEY || '';
        this.clientKey = config.clientKey || process.env.MIDTRANS_CLIENT_KEY || '';
        this.isProduction = config.isProduction !== undefined 
            ? config.isProduction 
            : (process.env.MIDTRANS_IS_PRODUCTION === 'true');
        
        this.baseUrl = this.isProduction 
            ? 'https://api.midtrans.com/v2' 
            : 'https://api.sandbox.midtrans.com/v2';
    }

    /**
     * Helper Auth Header Midtrans
     */
    getAuthHeader() {
        if (!this.serverKey) {
            throw new Error('MIDTRANS_SERVER_KEY belum dikonfigurasi di file .env');
        }
        const authString = Buffer.from(this.serverKey + ':').toString('base64');
        return {
            'Authorization': `Basic ${authString}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
    }

    /**
     * Menerbitkan Dynamic QRIS via Midtrans Core API
     */
    async createDynamicQris({ orderId, amount, customer = {}, items = [], expiryMinutes = 15 }) {
        try {
            const payload = {
                payment_type: 'qris',
                transaction_details: {
                    order_id: orderId,
                    gross_amount: Math.round(amount)
                },
                qris: {
                    acquirer: 'gopay' // Midtrans default universal QRIS acquirer
                },
                customer_details: {
                    first_name: customer.name || 'Pelanggan HatiTiga',
                    email: customer.email || 'customer@hatitiga.com',
                    phone: customer.phone || '081200000000'
                },
                custom_expiry: {
                    expiry_duration: expiryMinutes,
                    unit: 'minute'
                }
            };

            if (items && items.length > 0) {
                payload.item_details = items.map(item => ({
                    id: String(item.id || 'item-1').substring(0, 50),
                    price: Math.round(item.price || amount),
                    quantity: parseInt(item.quantity, 10) || 1,
                    name: String(item.name || 'Layanan Website HatiTiga').substring(0, 50)
                }));
            } else {
                payload.item_details = [{
                    id: 'HTW-WEB-SVC',
                    price: Math.round(amount),
                    quantity: 1,
                    name: 'Paket Website HatiTiga webdagang.id'
                }];
            }

            console.log(`[MIDTRANS] Mengirim request QRIS Charge untuk Order: ${orderId} (Rp ${amount}) ke ${this.baseUrl}/charge`);

            const response = await axios.post(`${this.baseUrl}/charge`, payload, {
                headers: this.getAuthHeader(),
                timeout: 10000
            });

            const data = response.data;

            // Cari URL action generate-qr-code
            const qrAction = (data.actions || []).find(a => a.name === 'generate-qr-code');
            const qrImageUrl = qrAction ? qrAction.url : null;
            const qrString = data.qr_string || '';

            // Hitung estimasi waktu kedaluwarsa jika tidak dikembalikan oleh API
            let expiresAt = data.expiry_time;
            if (!expiresAt) {
                const expDate = new Date(Date.now() + expiryMinutes * 60 * 1000);
                expiresAt = expDate.toISOString();
            }

            return {
                success: true,
                orderId: data.order_id,
                transactionId: data.transaction_id,
                amount: parseFloat(data.gross_amount),
                currency: data.currency || 'IDR',
                qrImageUrl: qrImageUrl,
                qrString: qrString,
                expiresAt: expiresAt,
                provider: 'midtrans',
                status: data.transaction_status || 'pending',
                raw: data
            };
        } catch (error) {
            const errData = error.response ? error.response.data : error.message;
            console.error('[MIDTRANS] Gagal menerbitkan QRIS Charge:', errData);
            throw new Error(`Midtrans QRIS Error: ${errData.status_message || (typeof errData === 'string' ? errData : JSON.stringify(errData))}`);
        }
    }

    /**
     * Verifikasi Tanda Tangan Notifikasi Webhook Midtrans (SHA512)
     * Format: SHA512(order_id + status_code + gross_amount + serverKey) === signature_key
     */
    verifyWebhookSignature(payload) {
        if (!payload || !payload.signature_key) {
            console.warn('[MIDTRANS SECURITY] Payload notifikasi tidak memiliki signature_key');
            return false;
        }

        const rawString = `${payload.order_id}${payload.status_code}${payload.gross_amount}${this.serverKey}`;
        const calculatedSignature = crypto.createHash('sha512').update(rawString).digest('hex');

        const isValid = calculatedSignature.toLowerCase() === payload.signature_key.toLowerCase();
        if (!isValid) {
            console.warn(`[MIDTRANS SECURITY] Signature tidak cocok!\nDihitung: ${calculatedSignature}\nDiterima: ${payload.signature_key}`);
        }
        return isValid;
    }

    /**
     * Menafsirkan status notifikasi Midtrans ke format standar HatiTiga
     */
    parseWebhookPayload(payload) {
        const transactionStatus = payload.transaction_status;
        const fraudStatus = payload.fraud_status || 'accept';
        
        let normalizedStatus = 'PENDING';

        if (transactionStatus === 'capture') {
            if (fraudStatus === 'accept') {
                normalizedStatus = 'PAID';
            } else {
                normalizedStatus = 'FAILED';
            }
        } else if (transactionStatus === 'settlement') {
            normalizedStatus = 'PAID';
        } else if (transactionStatus === 'cancel' || transactionStatus === 'deny') {
            normalizedStatus = 'FAILED';
        } else if (transactionStatus === 'expire') {
            normalizedStatus = 'EXPIRED';
        } else if (transactionStatus === 'pending') {
            normalizedStatus = 'PENDING';
        } else if (transactionStatus === 'refund' || transactionStatus === 'partial_refund' || transactionStatus === 'chargeback') {
            normalizedStatus = 'REFUNDED';
        }

        return {
            orderId: payload.order_id,
            transactionId: payload.transaction_id,
            amount: parseFloat(payload.gross_amount),
            currency: payload.currency || 'IDR',
            status: normalizedStatus,
            rawStatus: transactionStatus,
            paidAt: normalizedStatus === 'PAID' ? (payload.settlement_time || new Date().toISOString()) : null,
            fraudStatus: fraudStatus,
            paymentType: payload.payment_type
        };
    }

    /**
     * Pengecekan status transaksi aktif ke endpoint Midtrans Status API
     * GET /v2/{order_id}/status
     */
    async checkTransactionStatus(orderId) {
        try {
            const response = await axios.get(`${this.baseUrl}/${encodeURIComponent(orderId)}/status`, {
                headers: this.getAuthHeader(),
                timeout: 8000
            });

            const data = response.data;
            const parsed = this.parseWebhookPayload(data);

            return {
                orderId: data.order_id,
                transactionId: data.transaction_id,
                amount: parseFloat(data.gross_amount),
                status: parsed.status,
                rawStatus: data.transaction_status,
                paidAt: parsed.paidAt,
                raw: data
            };
        } catch (error) {
            const errData = error.response ? error.response.data : error.message;
            console.error(`[MIDTRANS] Gagal cek status untuk order ${orderId}:`, errData);
            throw new Error(`Midtrans Status Check Error: ${errData.status_message || error.message}`);
        }
    }
}

module.exports = MidtransPaymentProvider;
