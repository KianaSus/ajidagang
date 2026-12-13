import axios from 'axios';
import dns from 'dns';
import md5 from 'md5';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const AAPANEL_API_URL = process.env.AAPANEL_API_URL || 'http://127.0.0.1:8888';
const AAPANEL_API_KEY = process.env.AAPANEL_API_KEY || '';
const AAPANEL_WWWROOT = process.env.AAPANEL_WWWROOT || '/www/wwwroot';
const VPS_PUBLIC_IP = (process.env.VPS_PUBLIC_IP || '').trim();

function getAuthData() {
    if (!AAPANEL_API_KEY) {
        throw new Error('AAPANEL_API_KEY tidak ditemukan di file .env');
    }
    const request_time = Math.floor(Date.now() / 1000);
    const request_token = md5(request_time + md5(AAPANEL_API_KEY));
    return { request_time, request_token };
}

/**
 * Memeriksa apakah A-record domain sudah mengarah ke IP publik VPS
 * sebelum menerbitkan sertifikat SSL Let's Encrypt.
 */
export async function verifyDomainDnsPointsToVps(domain) {
    try {
        const ips = await dns.promises.resolve4(domain);
        if (!Array.isArray(ips) || ips.length === 0) {
            return { resolved: false, matchesVps: false, ips: [] };
        }
        const matchesVps = VPS_PUBLIC_IP ? ips.includes(VPS_PUBLIC_IP) : true;
        return { resolved: true, matchesVps, ips };
    } catch (err) {
        return { resolved: false, matchesVps: false, ips: [], error: err.code || err.message };
    }
}

/**
 * Membuat Website baru di aaPanel (Add Site) pada HTTP port 80 terlebih dahulu
 */
export async function addSite(domain) {
    try {
        console.log(`\n[aaPanel API] Memerintahkan aaPanel membuat website: ${domain}...`);

        const authData = getAuthData();
        const sitePath = path.join(AAPANEL_WWWROOT, domain).replace(/\\/g, '/');

        const postData = new URLSearchParams({
            request_time: authData.request_time,
            request_token: authData.request_token,
            webname: JSON.stringify({ domain, domainlist: [], count: 0 }),
            path: sitePath,
            type_id: 0,
            type: 'PHP',
            version: '00', // Pure Static HTML
            port: 80,
            ps: 'Dibuat otomatis oleh Sistem HatiTiga',
            ftp: 'false',
            sql: 'false',
            codeing: 'utf8',
            set_ssl: 0
        });

        const response = await axios.post(`${AAPANEL_API_URL}/site?action=AddSite`, postData, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 10000
        });

        const result = response.data;

        if (result.status === true) {
            console.log(`[aaPanel API] SUKSES AddSite: ${result.msg}`);
            return true;
        } else if (result.status === false && result.msg && result.msg.includes('exists')) {
            console.log(`[aaPanel API] Website ${domain} sudah terdaftar di aaPanel.`);
            return true;
        } else {
            console.error(`[aaPanel API] GAGAL AddSite: ${result.msg || JSON.stringify(result)}`);
            return false;
        }
    } catch (err) {
        console.error('[aaPanel API] ERROR KONEKSI AddSite:', err.message);
        return false;
    }
}

/**
 * Menerbitkan sertifikat SSL Let's Encrypt via ACME aaPanel dan mengaktifkan HTTPS
 * HANYA setelah sertifikat terverifikasi berhasil diterbitkan.
 */
export async function applyLetsEncryptSsl(domain) {
    try {
        if (!AAPANEL_API_KEY) {
            return false;
        }
        const authData = getAuthData();
        const sitePath = path.join(AAPANEL_WWWROOT, domain).replace(/\\/g, '/');

        const acmePayload = new URLSearchParams({
            request_time: authData.request_time,
            request_token: authData.request_token,
            domains: JSON.stringify([domain]),
            auth_type: 'http',
            auth_to: sitePath,
            auto_wildcard: '0',
            id: '0'
        });

        const certRes = await axios.post(`${AAPANEL_API_URL}/acme?action=apply_cert_api`, acmePayload, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 30000
        });

        const certData = certRes.data || {};
        const isCertIssued = certData.status === true ||
            String(certData.msg || '').toLowerCase().includes('already') ||
            String(certData.msg || '').toLowerCase().includes('success');

        if (!isCertIssued) {
            console.warn(`[aaPanel SSL] Sertifikat Let's Encrypt belum siap untuk ${domain}: ${certData.msg || 'pending'}`);
            return false;
        }

        // Aktifkan Force HTTPS hanya setelah sertifikat SSL aktif agar bebas ERR_SSL_PROTOCOL_ERROR
        const httpsAuth = getAuthData();
        const httpsPayload = new URLSearchParams({
            request_time: httpsAuth.request_time,
            request_token: httpsAuth.request_token,
            siteName: domain
        });

        await axios.post(`${AAPANEL_API_URL}/site?action=HttpToHttps`, httpsPayload, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 10000
        }).catch(() => {});

        console.log(`[aaPanel SSL] Sertifikat HTTPS Let's Encrypt aktif untuk ${domain}!`);
        return true;
    } catch (err) {
        console.warn(`[aaPanel SSL] Peringatan aktivasi SSL ${domain}:`, err.message);
        return false;
    }
}
