const express = require('express');
const router = express.Router();
const multer = require('multer');
const { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');
const supabaseAdmin = require('../utils/supabase');
const { isAdmin } = require('../utils/roles');
const { authenticateToken } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const uploadLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak unggahan file. Silakan tunggu beberapa menit.' }
});

const proofLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Batas unggahan bukti pembayaran tercapai (maksimal 5 kali per 15 menit).' }
});

function safeUnlink(targetPath) {
    try {
        if (targetPath && fs.existsSync(targetPath)) {
            fs.unlinkSync(targetPath);
        }
    } catch (_) {}
}

// Inspect leading file bytes so polyglot HTML/SVG/scripts disguised as images or PDFs are rejected
function detectMagicFileType(filePath) {
    const fd = fs.openSync(filePath, 'r');
    try {
        const header = Buffer.alloc(16);
        const bytesRead = fs.readSync(fd, header, 0, 16, 0);
        if (bytesRead < 4) return null;

        if (header[0] === 0xFF && header[1] === 0xD8 && header[2] === 0xFF) {
            return 'image/jpeg';
        }
        if (
            bytesRead >= 8 &&
            header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4E && header[3] === 0x47 &&
            header[4] === 0x0D && header[5] === 0x0A && header[6] === 0x1A && header[7] === 0x0A
        ) {
            return 'image/png';
        }
        if (
            bytesRead >= 12 &&
            header.subarray(0, 4).toString('ascii') === 'RIFF' &&
            header.subarray(8, 12).toString('ascii') === 'WEBP'
        ) {
            return 'image/webp';
        }
        if (bytesRead >= 5 && header.subarray(0, 5).toString('ascii') === '%PDF-') {
            return 'application/pdf';
        }
        if (bytesRead >= 8 && header.subarray(4, 8).toString('ascii') === 'ftyp') {
            return 'video/mp4';
        }
        return null;
    } finally {
        fs.closeSync(fd);
    }
}

const isServerlessRuntime = Boolean(
    process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
);

function getTempUploadDir() {
    return isServerlessRuntime
        ? path.join(os.tmpdir(), 'hatitiga-tmp')
        : path.join(__dirname, '../tmp');
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const tmpDir = getTempUploadDir();
        if (!fs.existsSync(tmpDir)) {
            fs.mkdirSync(tmpDir, { recursive: true });
        }
        cb(null, tmpDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        cb(null, `raw-${crypto.randomUUID()}${ext}`);
    }
});

const authenticatedUpload = multer({
    storage,
    limits: { fileSize: 30 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'application/pdf'];
        const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.pdf'];
        const ext = path.extname(file.originalname || '').toLowerCase();

        if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Tipe file tidak diizinkan. Hanya menerima JPG, PNG, WEBP, PDF, dan MP4.'), false);
        }
    }
});

const proofUpload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
        const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
        const ext = path.extname(file.originalname || '').toLowerCase();

        if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Bukti pembayaran hanya menerima format gambar JPG, PNG, atau WEBP (maksimal 5MB).'), false);
        }
    }
});

function buildS3Config() {
    const accessKey = process.env.B2_KEY_ID || '';
    const secretKey = process.env.B2_APP_KEY || '';
    const isLocalMock = !accessKey || accessKey === 'dummy_key' || accessKey.includes('placeholder') ||
        !secretKey || secretKey === 'dummy_secret' || secretKey.includes('placeholder');
    const endpoint = process.env.B2_ENDPOINT || 'https://s3.us-east-005.backblazeb2.com';
    const endpointRegionMatch = endpoint.match(/s3\.([a-z0-9-]+)\.backblazeb2\.com/i);
    const region = process.env.B2_REGION || (endpointRegionMatch ? endpointRegionMatch[1] : 'us-east-005');
    const bucketName = process.env.B2_BUCKET || 'webdagang-client';
    const proofBucketName = process.env.B2_PROOF_BUCKET || bucketName;
    return { accessKey, secretKey, isLocalMock, endpoint, region, bucketName, proofBucketName };
}

function getProofSigningSecret() {
    return process.env.JWT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'wd-proof-signing-dev-fallback';
}

function signProofKey(objectKey) {
    if (!objectKey || typeof objectKey !== 'string') return null;
    const payloadB64 = Buffer.from(objectKey, 'utf8').toString('base64url');
    const sigHex = crypto.createHmac('sha256', getProofSigningSecret()).update(payloadB64).digest('hex');
    return `${payloadB64}.${sigHex}`;
}

function verifySignedProofKey(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, incomingSig] = parts;
    if (!payloadB64 || !incomingSig) return null;
    const expectedSig = crypto.createHmac('sha256', getProofSigningSecret()).update(payloadB64).digest('hex');
    const bufA = Buffer.from(incomingSig, 'utf8');
    const bufB = Buffer.from(expectedSig, 'utf8');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
        return null;
    }
    try {
        const objectKey = Buffer.from(payloadB64, 'base64url').toString('utf8');
        if (!/^payment-proofs\/[a-zA-Z0-9._-]+$/.test(objectKey) || objectKey.includes('..') || objectKey.includes('\\')) {
            return null;
        }
        return objectKey;
    } catch (_) {
        return null;
    }
}

async function persistUploadedFile({ req, filePath, keyPrefix, finalFilename, finalMimeType, cacheControl, contentDisposition, bucketOverride }) {
    const { accessKey, secretKey, isLocalMock, endpoint, region, bucketName } = buildS3Config();
    const targetBucket = bucketOverride || bucketName;
    const objectKey = keyPrefix ? `${keyPrefix.replace(/^\/+|\/+$/g, '')}/${finalFilename}` : finalFilename;

    if (isLocalMock) {
        if (process.env.NODE_ENV === 'production') {
            safeUnlink(filePath);
            throw Object.assign(new Error('Storage objek belum dikonfigurasi di mode produksi.'), {
                statusCode: 503,
                code: 'storage_unconfigured'
            });
        }
        const uploadRoot = path.resolve(__dirname, '../uploads');
        const localDest = path.resolve(uploadRoot, objectKey);
        if (!localDest.startsWith(uploadRoot + path.sep) && localDest !== uploadRoot) {
            throw new Error('Invalid upload target path');
        }
        fs.mkdirSync(path.dirname(localDest), { recursive: true });
        fs.copyFileSync(filePath, localDest);
        safeUnlink(filePath);

        const protocol = req.protocol;
        const host = req.get('host');
        return {
            url: `${protocol}://${host}/uploads/${objectKey.replace(/\\/g, '/')}`,
            cdn: false,
            localMock: true,
            key: objectKey
        };
    }

    const s3 = new S3Client({
        region,
        endpoint,
        credentials: { accessKeyId: accessKey, secretAccessKey: secretKey }
    });

    const uploadParams = {
        Bucket: targetBucket,
        Key: objectKey,
        Body: fs.createReadStream(filePath),
        ContentType: finalMimeType,
        CacheControl: cacheControl || 'public, max-age=31536000, immutable'
    };
    if (contentDisposition) {
        uploadParams.ContentDisposition = contentDisposition;
    }

    await s3.send(new PutObjectCommand(uploadParams));
    safeUnlink(filePath);

    let publicUrl;
    if (process.env.CDN_BASE_URL && !bucketOverride) {
        const cdnBase = process.env.CDN_BASE_URL.replace(/\/+$/, '');
        publicUrl = `${cdnBase}/${objectKey}`;
    } else {
        const cleanEndpoint = endpoint.replace(/\/+$/, '');
        publicUrl = `${cleanEndpoint}/${targetBucket}/${objectKey}`;
    }

    return {
        url: publicUrl,
        cdn: !!(process.env.CDN_BASE_URL && !bucketOverride),
        localMock: false,
        key: objectKey
    };
}

async function readProofObjectBuffer(objectKey) {
    if (!objectKey || typeof objectKey !== 'string' || !/^payment-proofs\/[a-zA-Z0-9._-]+$/.test(objectKey) || objectKey.includes('..') || objectKey.includes('\\')) {
        throw Object.assign(new Error('Kunci objek bukti pembayaran tidak valid.'), { statusCode: 400 });
    }
    const { accessKey, secretKey, isLocalMock, endpoint, region, proofBucketName } = buildS3Config();
    if (isLocalMock) {
        if (process.env.NODE_ENV === 'production') {
            throw Object.assign(new Error('Storage objek belum dikonfigurasi di mode produksi.'), { statusCode: 503 });
        }
        const uploadRoot = path.resolve(__dirname, '../uploads');
        const localSrc = path.resolve(uploadRoot, objectKey);
        if (!localSrc.startsWith(uploadRoot + path.sep) || !fs.existsSync(localSrc)) {
            throw Object.assign(new Error('File bukti pembayaran tidak ditemukan.'), { statusCode: 404 });
        }
        return fs.readFileSync(localSrc);
    }

    const s3 = new S3Client({
        region,
        endpoint,
        credentials: { accessKeyId: accessKey, secretAccessKey: secretKey }
    });
    const objRes = await s3.send(new GetObjectCommand({
        Bucket: proofBucketName,
        Key: objectKey
    }));
    if (!objRes || !objRes.Body) {
        throw Object.assign(new Error('File bukti pembayaran tidak ditemukan di storage.'), { statusCode: 404 });
    }
    if (typeof objRes.Body.transformToByteArray === 'function') {
        return Buffer.from(await objRes.Body.transformToByteArray());
    }
    const chunks = [];
    for await (const chunk of objRes.Body) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
}

// Validate optional project_id ownership so tenant uploads are isolated per project prefix
async function resolveAuthorizedProjectPrefix(req) {
    const rawProjectId = String((req.body && req.body.project_id) || (req.query && req.query.project_id) || '').trim();
    if (!rawProjectId) return '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawProjectId)) {
        throw Object.assign(new Error('Format ID proyek tidak valid.'), { statusCode: 400 });
    }

    const { data: project, error } = await supabaseAdmin
        .from('projects')
        .select('id, owner_email')
        .eq('id', rawProjectId)
        .single();

    if (error || !project) {
        throw Object.assign(new Error('Proyek tidak ditemukan.'), { statusCode: 404 });
    }

    const userEmail = String((req.user && req.user.email) || '').toLowerCase();
    const ownerEmail = String(project.owner_email || '').toLowerCase();
    if (!isAdmin(req.user) && userEmail !== ownerEmail) {
        throw Object.assign(new Error('Akses ditolak: Anda bukan pemilik proyek ini.'), { statusCode: 403 });
    }

    return `assets/${project.id}`;
}

// Authenticated upload for Visual Editor images, B2B PDF catalogs/company profiles, and videos
router.post('/upload', uploadLimiter, authenticateToken, (req, res) => {
    authenticatedUpload.single('file')(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ error: err.message });
        }
        if (!req.file) {
            return res.status(400).json({ error: 'Tidak ada file yang diunggah.' });
        }

        let filePath = req.file.path;
        try {
            const detectedMime = detectMagicFileType(filePath);
            if (!detectedMime) {
                safeUnlink(filePath);
                return res.status(400).json({ error: 'Header biner file tidak valid atau rusak.' });
            }

            if (detectedMime === 'application/pdf' && req.file.size > 10 * 1024 * 1024) {
                safeUnlink(filePath);
                return res.status(400).json({ error: 'Ukuran dokumen PDF maksimal 10MB.' });
            }

            const keyPrefix = await resolveAuthorizedProjectPrefix(req);
            const isImage = detectedMime.startsWith('image/');
            let finalFilename = `${crypto.randomUUID()}${path.extname(req.file.originalname || '').toLowerCase()}`;
            let finalMimeType = detectedMime;
            let contentDisposition = undefined;

            if (isImage) {
                const compressedFilename = `${crypto.randomUUID()}.webp`;
                const compressedPath = path.join(path.dirname(filePath), compressedFilename);
                try {
                    await sharp(filePath)
                        .rotate()
                        .resize({
                            width: 1920,
                            height: 1920,
                            fit: 'inside',
                            withoutEnlargement: true
                        })
                        .webp({ quality: 80, effort: 4 })
                        .toFile(compressedPath);

                    safeUnlink(filePath);
                    filePath = compressedPath;
                    finalFilename = compressedFilename;
                    finalMimeType = 'image/webp';
                } catch (sharpErr) {
                    console.warn('[SHARP] Fallback to original verified image:', sharpErr.message);
                }
            } else if (detectedMime === 'application/pdf') {
                finalFilename = `${crypto.randomUUID()}.pdf`;
                contentDisposition = 'inline';
            } else if (detectedMime === 'video/mp4') {
                finalFilename = `${crypto.randomUUID()}.mp4`;
            }

            const stored = await persistUploadedFile({
                req,
                filePath,
                keyPrefix,
                finalFilename,
                finalMimeType,
                cacheControl: 'public, max-age=31536000, immutable',
                contentDisposition
            });

            return res.json({
                url: stored.url,
                key: stored.key,
                originalName: req.file.originalname,
                mimeType: finalMimeType,
                message: stored.localMock ? 'Upload sukses (Local Mock Mode)' : 'Upload sukses',
                cdn: stored.cdn,
                compressed: isImage,
                format: finalMimeType === 'image/webp' ? 'webp' : (detectedMime === 'application/pdf' ? 'pdf' : 'mp4')
            });
        } catch (uploadError) {
            safeUnlink(filePath);
            const status = uploadError.statusCode || 500;
            return res.status(status).json({ error: uploadError.message || 'Gagal mengunggah file.' });
        }
    });
});

// Fail-closed pipeline for payment proof images: magic-bytes -> mandatory sharp WEBP re-encode -> isolated proof bucket
async function processAndStoreProofImage(req, rawFilePath) {
    let filePath = rawFilePath;
    let compressedPath = null;
    try {
        const detectedMime = detectMagicFileType(filePath);
        const allowedProofMimes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!detectedMime || !allowedProofMimes.includes(detectedMime)) {
            safeUnlink(filePath);
            throw Object.assign(
                new Error('Isi file tidak cocok dengan format gambar yang diizinkan (JPG, PNG, WEBP).'),
                { statusCode: 400 }
            );
        }

        const finalFilename = `proof-${crypto.randomUUID()}.webp`;
        compressedPath = path.join(path.dirname(filePath), finalFilename);
        try {
            await sharp(filePath)
                .rotate()
                .resize({
                    width: 1600,
                    height: 1600,
                    fit: 'inside',
                    withoutEnlargement: true
                })
                .webp({ quality: 80, effort: 4 })
                .toFile(compressedPath);
        } catch (sharpErr) {
            safeUnlink(filePath);
            safeUnlink(compressedPath);
            throw Object.assign(
                new Error('File gambar bukti pembayaran rusak atau tidak dapat diproses ulang.'),
                { statusCode: 400 }
            );
        }

        safeUnlink(filePath);
        filePath = compressedPath;

        const { proofBucketName } = buildS3Config();
        const stored = await persistUploadedFile({
            req,
            filePath,
            keyPrefix: 'payment-proofs',
            finalFilename,
            finalMimeType: 'image/webp',
            cacheControl: 'private, no-store',
            contentDisposition: 'attachment',
            bucketOverride: proofBucketName
        });

        return {
            proof_key: stored.key,
            proof_token: signProofKey(stored.key),
            mimeType: 'image/webp',
            format: 'webp',
            localMock: stored.localMock
        };
    } catch (err) {
        safeUnlink(filePath);
        safeUnlink(compressedPath);
        throw err;
    }
}

// Dedicated endpoint for manual transfer receipt uploads during checkout (strictly rate-limited & magic-byte verified)
router.post('/upload/proof', proofLimiter, (req, res) => {
    proofUpload.single('file')(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ error: err.message });
        }
        if (!req.file) {
            return res.status(400).json({ error: 'File bukti pembayaran wajib dilampirkan.' });
        }

        try {
            const result = await processAndStoreProofImage(req, req.file.path);
            return res.json({
                proof_key: result.proof_key,
                proof_token: result.proof_token,
                mimeType: result.mimeType,
                format: result.format,
                message: 'Bukti pembayaran berhasil diunggah.'
            });
        } catch (uploadError) {
            safeUnlink(req.file.path);
            const status = uploadError.statusCode || 500;
            return res.status(status).json({ error: uploadError.message || 'Gagal menyimpan bukti pembayaran.' });
        }
    });
});

// List uploaded media & PDF documents belonging to a specific project
router.get('/upload/assets/:projectId', authenticateToken, async (req, res) => {
    try {
        req.query.project_id = req.params.projectId;
        const prefix = await resolveAuthorizedProjectPrefix(req);
        const { accessKey, secretKey, isLocalMock, endpoint, region, bucketName } = buildS3Config();

        if (isLocalMock) {
            const localDir = path.resolve(__dirname, '../uploads', prefix);
            if (!fs.existsSync(localDir)) {
                return res.json({ assets: [] });
            }
            const protocol = req.protocol;
            const host = req.get('host');
            const files = fs.readdirSync(localDir)
                .filter((name) => !name.startsWith('.'))
                .map((name) => {
                    const full = path.join(localDir, name);
                    const stat = fs.statSync(full);
                    const ext = path.extname(name).toLowerCase();
                    return {
                        name,
                        key: `${prefix}/${name}`,
                        url: `${protocol}://${host}/uploads/${prefix}/${name}`,
                        size: stat.size,
                        type: ext === '.pdf' ? 'pdf' : (ext === '.mp4' ? 'video' : 'image'),
                        uploadedAt: stat.mtime.toISOString()
                    };
                })
                .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
            return res.json({ assets: files });
        }

        const s3 = new S3Client({
            region,
            endpoint,
            credentials: { accessKeyId: accessKey, secretAccessKey: secretKey }
        });
        const listRes = await s3.send(new ListObjectsV2Command({
            Bucket: bucketName,
            Prefix: `${prefix}/`,
            MaxKeys: 200
        }));

        const baseUrl = process.env.CDN_BASE_URL
            ? process.env.CDN_BASE_URL.replace(/\/+$/, '')
            : `${endpoint.replace(/\/+$/, '')}/${bucketName}`;

        const assets = (listRes.Contents || [])
            .filter((obj) => obj.Key && obj.Key !== `${prefix}/`)
            .map((obj) => {
                const name = path.basename(obj.Key);
                const ext = path.extname(name).toLowerCase();
                return {
                    name,
                    key: obj.Key,
                    url: `${baseUrl}/${obj.Key}`,
                    size: obj.Size || 0,
                    type: ext === '.pdf' ? 'pdf' : (ext === '.mp4' ? 'video' : 'image'),
                    uploadedAt: obj.LastModified ? new Date(obj.LastModified).toISOString() : new Date().toISOString()
                };
            })
            .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

        return res.json({ assets });
    } catch (err) {
        const status = err.statusCode || 500;
        return res.status(status).json({ error: err.message || 'Gagal memuat daftar media proyek.' });
    }
});

module.exports = router;
module.exports.detectMagicFileType = detectMagicFileType;
module.exports.proofLimiter = proofLimiter;
module.exports.proofUpload = proofUpload;
module.exports.processAndStoreProofImage = processAndStoreProofImage;
module.exports.readProofObjectBuffer = readProofObjectBuffer;
module.exports.signProofKey = signProofKey;
module.exports.verifySignedProofKey = verifySignedProofKey;
module.exports.safeUnlink = safeUnlink;
