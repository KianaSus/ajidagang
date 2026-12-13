// =========================================================================
// ☁️ WEBDAGANG.ID — OFFSITE BACKUP UPLOADER TO BACKBLAZE B2 (S3 COMPATIBLE)
// =========================================================================
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../backend/.env') });
require('dotenv').config();

async function uploadArchiveToB2() {
    const filePath = process.argv[2];
    if (!filePath || !fs.existsSync(filePath)) {
        console.error('[OFFSITE BACKUP] File arsip tidak ditemukan:', filePath);
        process.exit(0);
    }

    const endpoint = process.env.B2_ENDPOINT;
    const region = process.env.B2_REGION || 'us-west-004';
    const keyId = process.env.B2_KEY_ID;
    const appKey = process.env.B2_APP_KEY;
    const bucket = process.env.B2_BACKUP_BUCKET || process.env.B2_BUCKET_NAME;

    if (!endpoint || !keyId || !appKey || !bucket || keyId.includes('placeholder')) {
        console.warn('[OFFSITE BACKUP] Kredensial Backblaze B2 belum dikonfigurasi, melewati unggahan offsite.');
        process.exit(0);
    }

    try {
        const { S3Client, PutObjectCommand } = require(path.join(__dirname, '../../backend/node_modules/@aws-sdk/client-s3'));
        const s3 = new S3Client({
            endpoint: endpoint.startsWith('http') ? endpoint : `https://${endpoint}`,
            region,
            credentials: { accessKeyId: keyId, secretAccessKey: appKey }
        });

        const fileName = path.basename(filePath);
        const objectKey = `vps-wwwroot-backups/${fileName}`;
        const fileStream = fs.createReadStream(filePath);

        await s3.send(new PutObjectCommand({
            Bucket: bucket,
            Key: objectKey,
            Body: fileStream,
            ContentType: 'application/gzip'
        }));

        console.log(`[OFFSITE BACKUP] ✅ Arsip berhasil diunggah ke Backblaze B2: s3://${bucket}/${objectKey}`);
    } catch (err) {
        console.error('[OFFSITE BACKUP] ⚠️ Gagal mengunggah arsip ke Backblaze B2:', err.message);
    }
}

uploadArchiveToB2();

