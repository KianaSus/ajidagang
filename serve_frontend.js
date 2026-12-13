const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const ROOT = __dirname;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf'
};

const server = http.createServer((req, res) => {
    // Reverse proxy /api/* and /uploads/* to backend on port 5000
    if (req.url.startsWith('/api/') || req.url.startsWith('/uploads/')) {
        const proxyReq = http.request({
            hostname: '127.0.0.1',
            port: 5000,
            path: req.url,
            method: req.method,
            headers: {
                ...req.headers,
                host: 'localhost:5000'
            }
        }, (proxyRes) => {
            res.writeHead(proxyRes.statusCode, proxyRes.headers);
            proxyRes.pipe(res);
        });

        proxyReq.on('error', (err) => {
            res.writeHead(502, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Backend server is starting or unavailable on port 5000' }));
        });

        req.pipe(proxyReq);
        return;
    }

    let reqUrl = req.url.split('?')[0];
    if (reqUrl === '/' || reqUrl === '') reqUrl = '/index.html';
    
    // Normalize and sanitize path
    const safePath = path.normalize(reqUrl).replace(/^(\.\.[\/\\])+/, '');
    const filePath = path.join(ROOT, safePath);

    function serveFile(targetPath) {
        const ext = path.extname(targetPath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        res.writeHead(200, {
            'Content-Type': contentType,
            'Access-Control-Allow-Origin': '*'
        });
        fs.createReadStream(targetPath).pipe(res);
    }

    fs.stat(filePath, (err, stats) => {
        if (!err && stats.isFile()) {
            return serveFile(filePath);
        }

        // Clean URL fallback: e.g. /login -> /login.html
        if (!path.extname(filePath)) {
            const htmlPath = filePath + '.html';
            fs.stat(htmlPath, (errHtml, statsHtml) => {
                if (!errHtml && statsHtml.isFile()) {
                    return serveFile(htmlPath);
                }
                res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end('<h1>404 Not Found</h1><p>Halaman tidak ditemukan.</p>', 'utf-8');
            });
            return;
        }

        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h1>404 Not Found</h1><p>Halaman tidak ditemukan.</p>', 'utf-8');
    });
});

server.listen(PORT, () => {
    console.log(`=================================================`);
    console.log(`🌐 HatiTiga Frontend is running at http://localhost:${PORT}`);
    console.log(`=================================================`);
});
