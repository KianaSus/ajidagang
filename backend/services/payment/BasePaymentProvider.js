// =========================================================================
// 💳 BASE PAYMENT PROVIDER (INTERFACE / ABSTRACT CLASS)
// Mendefinisikan kontrak standar untuk semua penyedia payment gateway.
// =========================================================================

class BasePaymentProvider {
    constructor(name) {
        this.name = name;
    }

    /**
     * Menerbitkan transaksi Dynamic QRIS
     * @param {Object} params
     * @param {string} params.orderId - Unique order id (misal: HTW-20261016-8921)
     * @param {number} params.amount - Nominal terverifikasi (IDR)
     * @param {Object} params.customer - { name, email, phone }
     * @param {Array} params.items - Daftar item tagihan
     * @param {number} [params.expiryMinutes=15] - Masa berlaku QRIS
     * @returns {Promise<{
     *   success: boolean,
     *   orderId: string,
     *   transactionId: string,
     *   amount: number,
     *   qrImageUrl: string,
     *   qrString: string,
     *   expiresAt: string,
     *   provider: string,
     *   raw: any
     * }>}
     */
    async createDynamicQris(params) {
        throw new Error(`Method createDynamicQris() not implemented in ${this.name}`);
    }

    /**
     * Memverifikasi tanda tangan kriptografis dari callback webhook
     * @param {Object} payload - Body request webhook
     * @param {Object} headers - HTTP headers
     * @returns {boolean}
     */
    verifyWebhookSignature(payload, headers) {
        throw new Error(`Method verifyWebhookSignature() not implemented in ${this.name}`);
    }

    /**
     * Menafsirkan payload webhook menjadi status standar HatiTiga
     * @param {Object} payload
     * @param {Object} headers
     * @returns {{
     *   orderId: string,
     *   transactionId: string,
     *   amount: number,
     *   status: 'PAID' | 'PENDING' | 'EXPIRED' | 'FAILED',
     *   rawStatus: string,
     *   paidAt: string|null,
     *   fraudStatus: string
     * }}
     */
    parseWebhookPayload(payload, headers) {
        throw new Error(`Method parseWebhookPayload() not implemented in ${this.name}`);
    }

    /**
     * Memeriksa status transaksi terkini langsung ke server gateway
     * @param {string} orderId
     * @returns {Promise<{
     *   orderId: string,
     *   status: 'PAID' | 'PENDING' | 'EXPIRED' | 'FAILED',
     *   raw: any
     * }>}
     */
    async checkTransactionStatus(orderId) {
        throw new Error(`Method checkTransactionStatus() not implemented in ${this.name}`);
    }
}

module.exports = BasePaymentProvider;
