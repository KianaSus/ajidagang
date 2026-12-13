import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { addSite, verifyDomainDnsPointsToVps, applyLetsEncryptSsl } from './aapanel.js';

dotenv.config();

// Kredensial Supabase (Baca dari .env demi keamanan)
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://fawppqhuqihcafgszmje.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_KEY) {
    console.error('❌ FATAL ERROR: SUPABASE_KEY tidak ditemukan di file .env!');
    console.error('Silakan cek konfigurasi .env Anda. Agent dihentikan.');
    process.exit(1);
}

// Konfigurasi letak website di Linux Mint (aaPanel)
// Standarnya aaPanel meletakkan folder web di /www/wwwroot/
const AAPANEL_WWWROOT = process.env.AAPANEL_WWWROOT || '/www/wwwroot';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

console.log('=============================================');
console.log(' HatiTiga Deploy Agent (VPS) Sedang Berjalan');
console.log('=============================================');
console.log(` Menunggu perintah deploy dari Supabase (Rocketadmin)...`);
console.log(` Target Direktori: ${AAPANEL_WWWROOT}\n`);

// In-flight concurrency lock untuk mencegah race condition deploy ganda
const activeDeploys = new Set();

/**
 * Catat kegagalan deploy ke database Supabase (status & error_message)
 */
async function recordDeployError(project, status, errorMessage) {
    try {
        const payload = {
            status: status,
            error_message: errorMessage,
            updated_at: new Date().toISOString()
        };
        const { error } = await supabase.from('projects').update(payload).eq('id', project.id);
        if (error && error.code === '42703') {
            // Fallback jika kolom error_message belum dibuat: simpan ke live_content
            await supabase.from('projects').update({
                status: status,
                live_content: { ...(project.live_content || {}), error_message: errorMessage },
                updated_at: new Date().toISOString()
            }).eq('id', project.id);
        }
    } catch (e) {
        console.error('❌ Gagal mencatat status error ke Supabase:', e.message);
    }
}

/**
 * Catat keberhasilan deploy ke database Supabase (live_active & bersihkan error_message)
 */
async function recordDeploySuccess(project) {
    try {
        const payload = {
            status: 'live_active',
            error_message: null,
            updated_at: new Date().toISOString()
        };
        const { error } = await supabase.from('projects').update(payload).eq('id', project.id);
        if (error && error.code === '42703') {
            await supabase.from('projects').update({
                status: 'live_active',
                updated_at: new Date().toISOString()
            }).eq('id', project.id);
        }
    } catch (e) {
        console.error('❌ Gagal mencatat status live_active ke Supabase:', e.message);
    }
}

async function deployProject(project) {
    if (!project || !project.id || !project.domain_name) return;

    // Concurrency guard: jika domain sedang dalam proses deploy, skip
    if (activeDeploys.has(project.id)) {
        console.log(`⏳ Project ${project.domain_name} (${project.id}) sedang dalam antrian deploy, skipping duplicate...`);
        return;
    }

    activeDeploys.add(project.id);

    try {
        console.log(`\n⏳ [${new Date().toLocaleTimeString()}] Memulai deploy untuk domain: ${project.domain_name}`);

        let htmlContent = project.custom_html;

        // [FASE 3.1] Jika tersedia storage_artifact_path, unduh HTML dari Supabase Storage (client-site-artifacts)
        if (project.storage_artifact_path) {
            try {
                console.log(`📦 Mengunduh HTML dari Supabase Storage (${project.storage_artifact_path})...`);
                const { data: fileData, error: downloadError } = await supabase
                    .storage
                    .from('client-site-artifacts')
                    .download(project.storage_artifact_path);

                if (!downloadError && fileData) {
                    htmlContent = await fileData.text();
                    console.log(`✅ Arsip HTML sukses diunduh dari Storage (${htmlContent.length} bytes).`);
                } else if (downloadError) {
                    console.warn(`⚠️ Gagal unduh dari Storage (${downloadError.message}), fallback ke custom_html...`);
                }
            } catch (storageErr) {
                console.warn(`⚠️ Exception saat unduh Storage:`, storageErr.message);
            }
        }

        if (!htmlContent) {
            const errStr = 'Konten HTML kosong atau berkas arsip belum tersedia di Storage.';
            console.error(`❌ GAGAL DEPLOY: ${errStr} (Project: ${project.domain_name})`);
            await recordDeployError(project, 'deploy_failed', errStr);
            return;
        }

        // [SECURITY FIX] Validasi domain_name untuk mencegah serangan Path Traversal
        const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
        const cleanDomain = (project.domain_name || '').trim().toLowerCase();
        const protectedSet = new Set(['webdagang.id', 'www.webdagang.id', 'api.webdagang.id', 'preview.webdagang.id', 'webdagang.my.id', 'www.webdagang.my.id', 'api.webdagang.my.id', 'default', 'phpmyadmin', 'localhost', '127.0.0.1']);
        const resolvedFolder = path.resolve(AAPANEL_WWWROOT, cleanDomain);
        const resolvedRoot = path.resolve(AAPANEL_WWWROOT);
        const isSafeDomain = domainRegex.test(cleanDomain) && !protectedSet.has(cleanDomain) && resolvedFolder.startsWith(resolvedRoot + path.sep);
        if (!isSafeDomain) {
            const errStr = `Domain terindikasi Path Traversal atau karakter berbahaya: ${project.domain_name}`;
            console.error(`❌ [SECURITY ALERT] GAGAL: ${errStr}`);
            await recordDeployError(project, 'error_invalid_domain', errStr);
            return;
        }

        // 0. Panggil API aaPanel untuk membuat website (Add Site)
        const isSiteAdded = await addSite(project.domain_name);
        if (!isSiteAdded) {
            console.warn(`⚠️ Peringatan: Gagal membuat site otomatis di aaPanel, tapi proses akan tetap dilanjutkan...`);
        }

        // 1. Buat folder domain di aaPanel
        const domainFolder = path.join(AAPANEL_WWWROOT, project.domain_name);
        if (!fs.existsSync(domainFolder)) {
            console.log(`📁 Membuat direktori baru di VPS (Fallback): ${domainFolder}`);
            fs.mkdirSync(domainFolder, { recursive: true });
        }

        // 2. Tulis file index.html ke dalam folder tersebut
        const indexPath = path.join(domainFolder, 'index.html');
        fs.writeFileSync(indexPath, htmlContent, 'utf-8');
        try {
            const siteUrl = `https://${cleanDomain}`;
            const robotsTxt = `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`;
            const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${siteUrl}/</loc>\n    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`;
            fs.writeFileSync(path.join(domainFolder, 'robots.txt'), robotsTxt, 'utf-8');
            fs.writeFileSync(path.join(domainFolder, 'sitemap.xml'), sitemapXml, 'utf-8');
        } catch (seoErr) {
            console.warn(`⚠️ Gagal menulis robots.txt/sitemap.xml untuk ${cleanDomain}:`, seoErr.message);
        }
        console.log(`✅ File ditulis sukses ke: ${indexPath}`);

        // 3. Update status di database menjadi 'live_active' & bersihkan error
        await recordDeploySuccess(project);

        // 4. Verifikasi propagasi DNS -> terbitkan SSL Let's Encrypt otomatis (tanpa memaksa HTTPS jika DNS belum mengarah)
        await provisionDomainSslSafe(cleanDomain);

        console.log(`🎉 BERHASIL! Website ${project.domain_name} sudah RESMI LIVE_ACTIVE di internet!`);

    } catch (err) {
        console.error(`❌ FATAL ERROR saat deploy project ${project.domain_name} (${project.id}):`, err.message);
        await recordDeployError(project, 'deploy_failed', err.message || 'Fatal error saat deploy ke server');
    } finally {
        activeDeploys.delete(project.id);
    }
}

async function provisionDomainSslSafe(cleanDomain) {
    try {
        const dnsCheck = await verifyDomainDnsPointsToVps(cleanDomain);
        if (dnsCheck.resolved && dnsCheck.matchesVps) {
            const sslOk = await applyLetsEncryptSsl(cleanDomain);
            await supabase
                .from('domains')
                .update({
                    ssl_status: sslOk ? 'active' : 'pending',
                    status: sslOk ? 'live' : 'ssl_pending',
                    updated_at: new Date().toISOString()
                })
                .eq('domain_name', cleanDomain);
        } else {
            console.log(`⏳ [SSL Guard] DNS ${cleanDomain} belum mengarah ke VPS (${(dnsCheck.ips || []).join(', ') || 'unresolved'}). Mempertahankan HTTP port 80 & menjadwalkan retry SSL.`);
            await supabase
                .from('domains')
                .update({
                    ssl_status: 'pending',
                    status: 'ssl_pending',
                    updated_at: new Date().toISOString()
                })
                .eq('domain_name', cleanDomain);
        }
    } catch (sslErr) {
        // Non-fatal jika tabel domains belum ada atau API aaPanel lokal tidak aktif
    }
}

async function retryPendingSslCertificates() {
    try {
        const { data: pendingDomains, error } = await supabase
            .from('domains')
            .select('domain_name')
            .eq('ssl_status', 'pending')
            .limit(15);

        if (error || !Array.isArray(pendingDomains) || pendingDomains.length === 0) return;

        for (const row of pendingDomains) {
            if (row && row.domain_name) {
                await provisionDomainSslSafe(String(row.domain_name).toLowerCase().trim());
            }
        }
    } catch (e) { }
}

setInterval(retryPendingSslCertificates, 5 * 60 * 1000);

// ==========================================
// ⚡ REALTIME WEBSOCKET: Instant Trigger Deploy
// ==========================================
console.log('⚡ Mengaktifkan Supabase Realtime Listener untuk event deploy...');
supabase
    .channel('deploy-agent-channel')
    .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'projects',
        filter: 'status=eq.approved_for_deploy'
    }, async (payload) => {
        console.log(`\n🔔 [Realtime Trigger] Event ${payload.eventType} diterima untuk deploy!`);
        if (payload.new && payload.new.domain_name) {
            await deployProject(payload.new);
        }
    })
    .subscribe((status) => {
        console.log(`📡 Realtime Deploy Status: ${status}`);
    });

// ==========================================
// 🔁 FITUR POLLING FALLBACK (Setiap 15 Detik)
// ==========================================
async function checkPendingDeploys() {
    try {
        const { data: pendingProjects, error } = await supabase
            .from('projects')
            .select('*')
            .eq('status', 'approved_for_deploy');

        if (error) {
            console.error('❌ Gagal memeriksa database:', error.message);
            return;
        }

        if (pendingProjects && pendingProjects.length > 0) {
            console.log(`\n🔔 [Polling Fallback] Ditemukan ${pendingProjects.length} proyek yang menunggu deploy!`);
            for (const project of pendingProjects) {
                await deployProject(project);
            }
        }
    } catch (err) {
        console.error('❌ Error saat polling:', err);
    }
}

// Jalankan pengecekan awal saat agent start
checkPendingDeploys();
// Polling fallback setiap 15 detik (menghemat quota & rate limit)
setInterval(checkPendingDeploys, 15000);
console.log('[INFO] Fallback Database Polling aktif (interval: 15s)');

// ==========================================
// FITUR AUTO-CLEANUP & DIREKTORI SYNC (DENGAN ANOMALY GUARD)
// ==========================================
async function syncAndCleanWwwRoot() {
    try {
        if (!fs.existsSync(AAPANEL_WWWROOT)) return;

        // 1. Ambil daftar seluruh domain yang masih sah di Supabase
        const { data: activeProjects, error } = await supabase.from('projects').select('domain_name');

        // [PROTEKSI KEAMANAN 1] Jangan hapus apa pun jika query error atau null
        if (error || !activeProjects) {
            return;
        }

        const existingFolders = fs.readdirSync(AAPANEL_WWWROOT, { withFileTypes: true })
            .filter(d => d.isDirectory() && d.name.includes('.') && d.name !== 'default' && !d.name.startsWith('.'));

        // [PROTEKSI KEAMANAN 2: ANOMALY GUARD]
        // Jika database mengembalikan 0 projects padahal di disk ada folder domain aktif,
        // kemungkinan besar terjadi query glitch / database maintenance / RLS issue.
        // JANGAN hapus folder dalam kondisi anomali ini!
        if (activeProjects.length === 0 && existingFolders.length > 0) {
            console.warn(`[WARN] Database mengembalikan 0 project, tetapi terdapat ${existingFolders.length} folder di disk. Penghapusan dibatalkan demi keamanan.`);
            return;
        }

        // [PROTEKSI KEAMANAN 3: SYSTEM DOMAIN SHIELD]
        // Daftar domain sistem yang DILARANG KERAS dihapus oleh auto-cleanup
        const PROTECTED_SYSTEM_DOMAINS = new Set([
            'webdagang.id',
            'www.webdagang.id',
            'api.webdagang.id',
            'webdagang.my.id',
            'www.webdagang.my.id',
            'api.webdagang.my.id',
            'default',
            'phpmyadmin',
            'localhost',
            '127.0.0.1'
        ]);

        const validDomains = new Set(activeProjects.map(p => (p.domain_name || '').toLowerCase()).filter(Boolean));

        for (const dirent of existingFolders) {
            const folderName = dirent.name.toLowerCase();

            // Lindungi domain sistem dan platform utama
            if (PROTECTED_SYSTEM_DOMAINS.has(folderName) || folderName.startsWith('api.') || folderName.includes('webdagang.')) {
                continue;
            }

            // Jika folder domain klien di server ternyata SUDAH TIDAK ADA di tabel Supabase -> Hapus
            if (!validDomains.has(folderName)) {
                const folderToDelete = path.join(AAPANEL_WWWROOT, dirent.name);
                console.log(`[CLEANUP] Domain "${dirent.name}" tidak lagi terdaftar di database, membersihkan folder: ${folderToDelete}`);
                const quarantineRoot = '/www/backup/quarantine';
                if (!fs.existsSync(quarantineRoot)) {
                    fs.mkdirSync(quarantineRoot, { recursive: true });
                }
                const quarantinePath = path.join(quarantineRoot, `${dirent.name}_${Date.now()}`);
                fs.renameSync(folderToDelete, quarantinePath);
                console.log(`[CLEANUP] Folder "${dirent.name}" dipindahkan ke karantina: ${quarantinePath}`);
                console.log(`[CLEANUP] Folder "${dirent.name}" berhasil dihapus.`);
            }
        }
    } catch (err) {
        console.error("[ERROR] Kesalahan pada proses auto-cleanup:", err.message);
    }
}

// Jalankan pembersihan berkala setiap 60 detik (bukan 10 detik agar tidak membebani I/O)
setInterval(syncAndCleanWwwRoot, 60000);
console.log('[INFO] Auto-Cleanup & Folder Sync aktif (interval: 60s)');

// ==========================================
// HEALTH CHECK TELEMETRY: Monitoring Status Server ke Admin Panel
// Mengirimkan ping status ke tabel agent_heartbeat setiap 30 detik
// ==========================================
async function sendHeartbeatPing() {
    try {
        const payload = {
            agent_id: 'linux-mint-vps-01',
            os_info: 'Linux Mint XFCE / aaPanel Engine',
            status: 'ONLINE',
            last_ping_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        const { error } = await supabase
            .from('agent_heartbeat')
            .upsert([payload], { onConflict: 'agent_id' });

        if (error) {
            if (error.code !== '42P01') {
                console.warn('[WARN] Gagal mengirim status health check ke Supabase:', error.message);
            }
        }
    } catch (err) {
        console.warn('[WARN] Kesalahan koneksi health check:', err.message);
    }
}

sendHeartbeatPing();
setInterval(sendHeartbeatPing, 30000);
console.log('[INFO] Health Check Daemon aktif (ping status ke Supabase setiap 30s)');
