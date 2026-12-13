const zlib = require('zlib');

function validateSafeArchivePath(rawPath) {
    if (!rawPath || typeof rawPath !== 'string') {
        throw new Error('Archive entry path wajib berupa string non-kosong.');
    }
    const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
    if (!normalized || normalized.includes('\0') || normalized.includes(':')) {
        throw new Error(`Archive entry path tidak valid: "${rawPath}"`);
    }
    const segments = normalized.split('/');
    for (const seg of segments) {
        if (!seg || seg === '.' || seg === '..') {
            throw new Error(`Archive entry path mengandung segmen terlarang: "${rawPath}"`);
        }
    }
    if (Buffer.byteLength(normalized, 'utf8') > 240) {
        throw new Error(`Archive entry path terlalu panjang: "${normalized}"`);
    }
    return normalized;
}

function writeOctal(buf, offset, length, value) {
    const str = Math.max(0, Math.floor(value)).toString(8).padStart(length - 1, '0') + '\0';
    buf.write(str, offset, length, 'ascii');
}

function createUstarHeader(entryPath, byteLength, mtimeSec) {
    const header = Buffer.alloc(512, 0);
    const pathBuf = Buffer.from(entryPath, 'utf8');

    if (pathBuf.length <= 100) {
        pathBuf.copy(header, 0);
    } else {
        const slashIdx = entryPath.lastIndexOf('/');
        if (slashIdx <= 0) {
            throw new Error(`Nama file tunggal melebihi 100 byte: ${entryPath}`);
        }
        const prefix = entryPath.slice(0, slashIdx);
        const baseName = entryPath.slice(slashIdx + 1);
        const prefixBuf = Buffer.from(prefix, 'utf8');
        const baseBuf = Buffer.from(baseName, 'utf8');
        if (prefixBuf.length > 155 || baseBuf.length > 100) {
            throw new Error(`Path ustar melebihi kapasitas header: ${entryPath}`);
        }
        baseBuf.copy(header, 0);
        prefixBuf.copy(header, 345);
    }

    writeOctal(header, 100, 8, 0o644);
    writeOctal(header, 108, 8, 0);
    writeOctal(header, 116, 8, 0);
    writeOctal(header, 124, 12, byteLength);
    writeOctal(header, 136, 12, mtimeSec);

    // Isi checksum sementara dengan 8 spasi ASCII
    header.fill(0x20, 148, 156);
    header[156] = 0x30; // '0' regular file

    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');

    let sum = 0;
    for (let i = 0; i < 512; i++) {
        sum += header[i];
    }
    const chkStr = sum.toString(8).padStart(6, '0') + '\0 ';
    header.write(chkStr, 148, 8, 'ascii');

    return header;
}

/**
 * Mengemas map { [relativePath]: string | Buffer } menjadi Buffer .tar.gz POSIX ustar
 */
function createTarGzBuffer(filesMap, options = {}) {
    const chunks = [];
    const mtimeSec = options.mtimeSec || Math.floor(Date.now() / 1000);
    const entries = Object.entries(filesMap || {}).sort(([a], [b]) => a.localeCompare(b));

    for (const [rawPath, content] of entries) {
        const cleanPath = validateSafeArchivePath(rawPath);
        const dataBuf = Buffer.isBuffer(content) ? content : Buffer.from(String(content), 'utf8');
        const header = createUstarHeader(cleanPath, dataBuf.length, mtimeSec);
        chunks.push(header);
        chunks.push(dataBuf);

        const remainder = dataBuf.length % 512;
        if (remainder > 0) {
            chunks.push(Buffer.alloc(512 - remainder, 0));
        }
    }

    // End-of-archive: dua blok 512-byte bernilai nol
    chunks.push(Buffer.alloc(1024, 0));

    const tarBuffer = Buffer.concat(chunks);
    return zlib.gzipSync(tarBuffer, { level: options.gzipLevel || 6 });
}

module.exports = {
    createTarGzBuffer,
    validateSafeArchivePath
};

