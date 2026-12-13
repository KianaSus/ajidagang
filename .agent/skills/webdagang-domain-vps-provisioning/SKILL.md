---
name: webdagang-domain-vps-provisioning
description: Gunakan skill ini saat memodifikasi alur pengecekan domain, registrasi domain otomatis, kompilasi HTML statis, konfigurasi Nginx/SSL Let's Encrypt, atau daemon vps-deploy-agent di server aaPanel.
---

# Webdagang Domain Lifecycle & Single-VPS Provisioning Skill

## 1. Konteks Arsitektur
Webdagang berjalan di satu VPS Linux yang dikelola dengan aaPanel. Daemon `vps-deploy-agent/index.js` melakukan polling ke Supabase setiap 15 detik untuk mencari project dengan `status = 'building'`, menulis file statis ke `/www/wwwroot/<domain>`, membuat vhost Nginx, memasang SSL Let's Encrypt, lalu mengubah status menjadi `live_active`.

## 2. Aturan Pengecekan & Registrasi Domain (Fail-Closed)
1. **Backend Endpoint (`GET /api/domains/check`):**
   - Jangan gunakan RDAP langsung dari browser (`js/order_engine.js`) karena tidak konsisten dan rentan CORS.
   - Semua pengecekan domain WAJIB melalui endpoint backend yang memanggil `DomainService.checkAvailability(domain)` serta mengecek tabel `projects` di Supabase.
2. **Kebijakan Fail-Closed & Blokir Domain Premium:**
   - Jika API registrar timeout, kredensial belum diset di production, atau mengembalikan error: kembalikan `{ available: false, reason: 'registrar_unavailable' }`. DILARANG mengasumsikan domain tersedia (`available: true`) saat error.
   - Untuk TLD `.id`, blokir otomatis pendaftaran domain dengan panjang nama utama (SLD) <= 4 karakter karena dikategorikan sebagai *Restricted/Premium Domain* oleh PANDI dengan harga jutaan hingga puluhan juta rupiah.

## 3. Keamanan File System & Nginx di `vps-deploy-agent`
1. **Validasi Nama Domain & Path Traversal Guard:**
   ```javascript
   const FQDN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
   const PROTECTED_DIRS = new Set(['webdagang.id', 'www.webdagang.id', 'api.webdagang.id', 'preview.webdagang.id', 'default', 'localhost']);

   const cleanDomain = (project.domain_name || '').trim().toLowerCase();
   if (!FQDN_REGEX.test(cleanDomain) || PROTECTED_DIRS.has(cleanDomain)) {
       throw new Error(`Invalid or protected domain name: ${cleanDomain}`);
   }
   const targetDir = path.resolve(AAPANEL_WWWROOT, cleanDomain);
   if (!targetDir.startsWith(path.resolve(AAPANEL_WWWROOT) + path.sep)) {
       throw new Error('Path traversal detected');
   }
   ```
2. **Karantina Pengganti Penghapusan Destruktif (`syncAndCleanWwwRoot`):**
   - DILARANG menggunakan `fs.rmSync(folderToDelete, { recursive: true, force: true })` secara langsung dalam cron job sinkronisasi.
   - Jika suatu folder domain tidak ada di daftar aktif Supabase, pindahkan terlebih dahulu ke `/www/backup/quarantine/<domain>_<timestamp>` dan kirim alert ke admin.
3. **Alur DNS Propagation $\rightarrow$ Certbot SSL (Zero Security-Warning):**
   - Sebelum menjalankan `certbot` / ACME Let's Encrypt untuk domain baru yang baru saja didaftarkan ke registrar, `vps-deploy-agent` WAJIB melakukan pengecekan resolusi DNS (`dns.promises.resolve4(cleanDomain)`) dan memastikan IP mengarah ke IP publik VPS.
   - Jika DNS belum resolve ke IP VPS, tulis file situs dan vhost HTTP (port 80) terlebih dahulu, jadwalkan retry SSL pada siklus berikutnya (exponential backoff), dan jangan paksa redirect HTTPS sampai sertifikat SSL berhasil diterbitkan agar pengunjung tidak melihat layar merah *ERR_SSL_PROTOCOL_ERROR*.
4. **Backup Offsite Otomatis:**
   - Skrip `vps-deploy-agent/backup_sites.sh` WAJIB mengunggah arsip `.tar.gz` harian ke bucket Backblaze B2 terpisah (offsite) sehingga jika disk VPS utama rusak, seluruh situs UMKM dapat dipulihkan dalam hitungan menit.

