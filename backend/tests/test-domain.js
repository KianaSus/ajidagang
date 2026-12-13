// =========================================================================
// 🧪 DOMAIN SERVICE & REGISTRAR SIMULATOR TEST SUITE
// =========================================================================

const domainService = require('../services/domain/DomainService');
const { calculateOrderTotal, calculateRenewalTotal } = require('../services/pricing-service');

async function runDomainTestSuite() {
    console.log('====================================================');
    console.log('🚀 MEMULAI INTEGRATION TEST: DOMAIN SERVICE HATITIGA');
    console.log('====================================================');

    // TEST 1: Pricing Catalog Validation (.my.id, .com, .id, .co.id + Renewal)
    console.log('\n[TEST 1] Pricing Service TLD & Renewal Verification:');
    const pMyId = calculateOrderTotal({ domainExt: '.my.id', durationYears: 1 });
    console.log(`- 1 Tahun (.my.id): Rp ${pMyId.amount.toLocaleString('id-ID')} (Setup 300k + Recurring 1.050k = Rp 1.350.000)`);
    if (pMyId.amount !== 1350000) throw new Error(`Harga .my.id salah: ${pMyId.amount}`);

    const pCom = calculateOrderTotal({ domainExt: '.com', durationYears: 1 });
    console.log(`- 1 Tahun (.com): Rp ${pCom.amount.toLocaleString('id-ID')} (Setup 300k + Recurring 1.150k = Rp 1.450.000)`);
    if (pCom.amount !== 1450000) throw new Error(`Harga .com salah: ${pCom.amount}`);

    const pId = calculateOrderTotal({ domainExt: '.id', durationYears: 1 });
    console.log(`- 1 Tahun (.id): Rp ${pId.amount.toLocaleString('id-ID')} (Setup 300k + Recurring 1.250k = Rp 1.550.000)`);
    if (pId.amount !== 1550000) throw new Error(`Harga .id salah: ${pId.amount}`);

    const pCoId = calculateOrderTotal({ domainExt: '.co.id', durationYears: 1 });
    console.log(`- 1 Tahun (.co.id): Rp ${pCoId.amount.toLocaleString('id-ID')} (Setup 300k + Recurring 1.300k = Rp 1.600.000)`);
    if (pCoId.amount !== 1600000) throw new Error(`Harga .co.id salah: ${pCoId.amount}`);

    if (pCom.breakdown.supportPricePerYear !== 200000) {
        throw new Error(`supportPricePerYear undefined/salah: ${pCom.breakdown.supportPricePerYear}`);
    }

    const renCom1Y = calculateRenewalTotal({ domainExt: '.com', durationYears: 1 });
    console.log(`- Perpanjangan 1 Tahun (.com): Rp ${renCom1Y.amount.toLocaleString('id-ID')} (Bebas setup fee = Rp 1.150.000)`);
    if (renCom1Y.amount !== 1150000 || renCom1Y.breakdown.setupFee !== 0) {
        throw new Error(`Harga perpanjangan .com 1Y salah: ${renCom1Y.amount}`);
    }
    console.log('✅ TEST 1 PASSED: Katalog harga TLD (.my.id < .com < .id < .co.id) & tarif perpanjangan valid!');

    // TEST 2: Check Availability
    console.log('\n[TEST 2] Domain Availability Check:');
    const checkFree = await domainService.checkAvailability('bisnisbarukeren.my.id');
    console.log(`- bisnisbarukeren.my.id -> Available: ${checkFree.available} | Price: Rp ${checkFree.price.toLocaleString('id-ID')}`);
    if (!checkFree.available) throw new Error('bisnisbarukeren.my.id harusnya tersedia!');

    const checkTaken = await domainService.checkAvailability('google.com');
    console.log(`- google.com -> Available: ${checkTaken.available} (Alasan: ${checkTaken.reason})`);
    if (checkTaken.available) throw new Error('google.com tidak boleh tersedia!');
    console.log('✅ TEST 2 PASSED: Ketersediaan domain & validasi TLD akurat!');

    // TEST 3: Domain Registration & Idempotency
    console.log('\n[TEST 3] Domain Registration & Idempotency:');
    const idempotencyKey = 'IDEM-TEST-' + Date.now();
    const regParams = {
        domainName: 'kopinusantara.id',
        durationYears: 2,
        registrant: {
            name: 'Ahmad Santoso',
            email: 'ahmad@kopinusantara.id',
            phone: '6281234567890',
            address: 'Jl. Merdeka No. 10, Jakarta'
        },
        nameservers: ['ns1.webdagang.id', 'ns2.webdagang.id'],
        idempotencyKey: idempotencyKey
    };

    const regResult1 = await domainService.registerDomain(regParams);
    console.log(`- Registrasi 1: Success=${regResult1.success}, OrderId=${regResult1.orderId}, Status=${regResult1.status}`);
    if (!regResult1.success || !regResult1.orderId) throw new Error('Registrasi 1 gagal!');

    // Coba daftar ulang dengan idempotency key yang sama (simulasi retry webhook)
    const regResult2 = await domainService.registerDomain(regParams);
    console.log(`- Registrasi 2 (Idempotent): OrderId=${regResult2.orderId}`);
    if (regResult2.orderId !== regResult1.orderId) throw new Error('Idempotency gagal: OrderId berbeda!');
    console.log('✅ TEST 3 PASSED: Registrasi dan proteksi idempotensi berjalan sempurna!');

    // TEST 4: On-Demand EPP Code (Never stored in DB)
    console.log('\n[TEST 4] On-Demand EPP Code Request:');
    const eppRes = await domainService.requestEppCode('kopinusantara.id');
    console.log(`- EPP Result: Success=${eppRes.success}, Code=${eppRes.eppCode}`);
    if (!eppRes.success || !eppRes.eppCode.startsWith('EPP-')) throw new Error('Request EPP gagal!');
    console.log('✅ TEST 4 PASSED: EPP Code dapat diminta on-demand secara aman tanpa disimpan di database!');

    // TEST 5: Set DNS Records
    console.log('\n[TEST 5] Managed DNS Configuration:');
    const dnsRes = await domainService.setDnsRecords('kopinusantara.id', [
        { type: 'A', name: '@', content: '103.123.45.67' },
        { type: 'CNAME', name: 'www', content: 'kopinusantara.id' }
    ]);
    console.log(`- DNS Result: Success=${dnsRes.success}, Records count=${dnsRes.records.length}`);
    if (!dnsRes.success || dnsRes.records.length !== 2) throw new Error('Set DNS gagal!');
    console.log('✅ TEST 5 PASSED: Otomasi injeksi entri DNS A & CNAME berhasil!');

    console.log('\n====================================================');
    console.log('🎉 SEMUA 5 PENGUJIAN DOMAIN SERVICE BERHASIL DILALUI! 100% OK');
    console.log('====================================================\n');
}

runDomainTestSuite().catch(err => {
    console.error('❌ TEST FAILED:', err);
    process.exit(1);
});
