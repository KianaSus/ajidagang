// =========================================================================
// 🧪 MOCK PAYMENT PROVIDER (LOCAL SANDBOX SIMULATOR)
// Digunakan saat development / sebelum kredensial gateway live dikonfigurasi.
// Menghasilkan QR code interaktif nyata dan mendukung simulasi bayar instan.
// =========================================================================

const BasePaymentProvider = require('./BasePaymentProvider');

// In-memory status store for mock simulation
const mockTransactionStore = new Map();

class MockPaymentProvider extends BasePaymentProvider {
    constructor() {
        super('mock_sandbox');
    }

    async createDynamicQris({ orderId, amount, customer = {}, items = [], expiryMinutes = 15 }) {
        const expDate = new Date(Date.now() + expiryMinutes * 60 * 1000);
        
        // Buat EMVCo mock standard QRIS string
        const mockQrString = `00020101021226540014ID.LINKAJA.WWW011893600911002100806102152008101416041000303UMI51440014ID.GO-PAY.WWW02152008101416041000303UMI5204581253033605407${Math.round(amount)}5802ID5916HATITIGA WEBDAGANG6007JAKARTA61051234062070703A016304${orderId.slice(-4)}`;
        
        // URL QR code visual yang dapat dipindai
        const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(mockQrString)}`;

        const transactionData = {
            orderId,
            transactionId: 'mock_tx_' + Date.now(),
            amount: Math.round(amount),
            currency: 'IDR',
            status: 'PENDING',
            qrImageUrl,
            qrString: mockQrString,
            expiresAt: expDate.toISOString(),
            createdAt: new Date().toISOString(),
            paidAt: null
        };

        mockTransactionStore.set(orderId, transactionData);

        return {
            success: true,
            orderId,
            transactionId: transactionData.transactionId,
            amount: transactionData.amount,
            currency: 'IDR',
            qrImageUrl,
            qrString: mockQrString,
            expiresAt: transactionData.expiresAt,
            provider: 'mock_sandbox',
            status: 'pending',
            isMock: true,
            raw: transactionData
        };
    }

    verifyWebhookSignature() {
        return true; // Mock accepts all in dev
    }

    parseWebhookPayload(payload) {
        const txStatus = (payload.transaction_status || payload.status || 'settlement').toLowerCase();
        let normalizedStatus = 'PAID';
        if (txStatus === 'refund' || txStatus === 'partial_refund' || txStatus === 'chargeback' || txStatus === 'refunded') {
            normalizedStatus = 'REFUNDED';
        } else if (txStatus === 'expire' || txStatus === 'expired') {
            normalizedStatus = 'EXPIRED';
        } else if (txStatus === 'cancel' || txStatus === 'deny' || txStatus === 'failed') {
            normalizedStatus = 'FAILED';
        } else if (txStatus === 'pending') {
            normalizedStatus = 'PENDING';
        }
        return {
            orderId: payload.order_id || payload.orderId,
            transactionId: payload.transaction_id || 'mock_tx_' + Date.now(),
            amount: parseFloat(payload.gross_amount || payload.amount || 0),
            currency: 'IDR',
            status: normalizedStatus,
            rawStatus: payload.transaction_status || 'settlement',
            paidAt: new Date().toISOString(),
            fraudStatus: 'accept',
            paymentType: 'qris'
        };
    }

    async checkTransactionStatus(orderId) {
        const tx = mockTransactionStore.get(orderId);
        if (!tx) {
            return {
                orderId,
                transactionId: 'mock_unknown',
                amount: 0,
                status: 'PENDING',
                rawStatus: 'pending',
                paidAt: null
            };
        }

        return {
            orderId: tx.orderId,
            transactionId: tx.transactionId,
            amount: tx.amount,
            status: tx.status,
            rawStatus: tx.status.toLowerCase(),
            paidAt: tx.paidAt,
            raw: tx
        };
    }

    /**
     * Memungkinkan simulasi bayar langsung dari dashboard developer/tester
     */
    simulateSuccess(orderId) {
        const tx = mockTransactionStore.get(orderId);
        if (tx) {
            tx.status = 'PAID';
            tx.paidAt = new Date().toISOString();
            mockTransactionStore.set(orderId, tx);
            return true;
        }
        return false;
    }
}

module.exports = MockPaymentProvider;
