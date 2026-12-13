const { parentPort, workerData } = require('worker_threads');
const { buildMultiPageSiteSync } = require('../utils/multipage-builder');

try {
    const result = buildMultiPageSiteSync(workerData || {});
    parentPort.postMessage({
        ok: true,
        filesCount: result.filesCount,
        urlsCount: result.urlsCount,
        indexHtml: result.indexHtml,
        sitemapXml: result.sitemapXml,
        catalogIndexJson: result.catalogIndexJson,
        tarGzBuffer: result.tarGzBuffer
    });
} catch (err) {
    parentPort.postMessage({
        ok: false,
        error: err ? err.message : 'Unknown worker build error'
    });
}

