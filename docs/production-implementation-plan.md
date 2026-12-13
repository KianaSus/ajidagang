# 📋 Production Implementation Plan — Webdagang.id (HatiTiga)

Dokumen ini merupakan panduan implementasi teknis langkah demi langkah untuk mentransformasikan arsitektur **Webdagang.id** dari tahap *Local Testing/LAN Development* menuju platform SaaS berdaya tahan tinggi (*High Availability Production*) yang aman, scalable, dan siap melayani ribuan domain UMKM.

---

## 🧭 1. Ringkasan Eksekutif & Sasaran Implementasi

| Parameter | Target & Spesifikasi |
| :--- | :--- |
| **Target Lingkungan** | VPS Linux Produksi (Ubuntu 22.04/24.04 LTS) + aaPanel + Cloudflare Edge |
| **Kapasitas Target** | 500 – 2.000 Website UMKM aktif dengan *zero runtime overhead* |
| **Waktu Target Deploy** | < 3 detik dari persetujuan Admin hingga website aktif di internet |
| **Availability Target** | 99.9% Uptime dengan mitigasi Single Point of Failure (SPOF) |
| **Tingkat Keamanan** | Anti-XSS Sanitization, Path Traversal Shield, SSL Otomatis untuk semua domain |

---

## 🏗️ 2. Diagram Alur Implementasi (Architecture Pipeline)

```mermaid
flowchart TD
    subgraph Fase1[Fase 1: Server & aaPanel VPS]
        A1[Provisioning VPS Ubuntu] --> A2[Instalasi aaPanel & Nginx Engine]
        A2 --> A3[Setup Node.js v20 + PM2 Service]
        A3 --> A4[Konfigurasi Firewall & Whitelist API]
    end

    subgraph Fase2[Fase 2: Edge, SSL & Content Security Boundary]
        B1[Cloudflare DNS & Proxy Utama] --> B2[Integrasi Cloudflare for SaaS]
        B2 --> B3[Untrusted Content Boundary & Context Sanitization]
        B3 --> B4[Otomasi Wildcard & Custom SSL]
    end

    subgraph Fase3[Fase 3: Storage & Database Hardening]
        C1[Storage Bucket client-site-artifacts] --> C2[Offload HTML ke Supabase Storage]
        C2 --> C3[Indeks & Partisi Tabel Supabase]
        C3 --> C4[Automasi Pruning Log Telemetri pg_cron]
    end

    subgraph Fase4[Fase 4: Template Pipeline & Modularisasi Platform]
        D1[Modular Template Source & Compiler] --> D2[Pemisahan Script Internal Platform]
        D2 --> D3[Asset Optimization & Caching]
    end

    subgraph Fase5[Fase 5: Monitoring & Disaster Recovery]
        E1[Console Telemetry & Heartbeat Radar] --> E2[Automated Daily Backup Webroot]
        E2 --> E3[Healthcheck Cron & Auto-Heal]
    end

    Fase1 --> Fase2 --> Fase3 --> Fase4 --> Fase5
```

---

## 📅 3. Rincian Milestone & Jadwal Kerja (Actionable Checklist)

### 🔹 FASE 1: Setup Lingkungan Produksi (Minggu 1)
*Fokus: Mengamankan infrastruktur inti dan memindahkan runtime ke server ber-IP publik statis.*

- [ ] **1.1. Provisioning & Pengerasan OS VPS:**
  - Pilih VPS (rekomendasi: 2-4 vCPU, 4-8 GB RAM, NVMe SSD).
  - Setup SSH key authentication, non-root sudoer user, dan ganti default port SSH.
  - Setup UFW Firewall (izinkan port 22, 80, 443, dan port panel kustom aaPanel).
- [ ] **1.2. Instalasi & Hardening aaPanel:**
  - Eksekusi instalasi resmi aaPanel untuk Ubuntu.
  - Pasang Nginx 1.24+ (Web Server Engine) dan phpMyAdmin (opsional/hanya jika diperlukan).
  - Aktifkan API aaPanel di menu **Settings $\rightarrow$ API** dan masukkan `127.0.0.1` ke dalam **IP Whitelist**.
- [ ] **1.3. Deploy Stack Aplikasi HatiTiga via PM2:**
  - Clone repository ke direktori `/www/server/hatitiga`.
  - Pasang Node.js LTS (v20+) dan PM2 secara global: `npm i -g pm2`.
  - Buat file `ecosystem.config.cjs` untuk mengelola proses Express API dan Deploy Agent secara mandiri:
    ```javascript
    module.exports = {
      apps: [
        {
          name: 'hatitiga-backend-api',
          cwd: './backend',
          script: 'index.js',
          env: { PORT: 5000, NODE_ENV: 'production' },
          instances: 2,
          exec_mode: 'cluster',
          restart_delay: 3000
        },
        {
          name: 'hatitiga-deploy-agent',
          cwd: './vps-deploy-agent',
          script: 'index.js',
          instances: 1,
          exec_mode: 'fork', // Wajib fork untuk menghindari duplikasi realtime listener
          autorestart: true
        }
      ]
    };
    ```
  - Aktifkan auto-start systemd: `pm2 start ecosystem.config.cjs && pm2 save && pm2 startup`.

---

### 🔹 FASE 2: Edge Network & Automasi SSL Custom Domain (Minggu 2)
*Fokus: Pengelolaan sertifikat HTTPS otomatis untuk ratusan domain kustomer tanpa terkena rate-limit.*

- [ ] **2.1. Setup Cloudflare Root & Wildcard:**
  - Arahkan domain utama `webdagang.id` dan wildcard `*.webdagang.id` ke IP publik VPS.
  - Atur SSL Mode ke **Full (Strict)** dengan sertifikat Origin Certificate dari Cloudflare di Nginx utama.
- [ ] **2.2. Automasi SSL untuk Custom Domain Klien (Domain Pribadi):**
  - **Opsi Utama:** Aktifkan **Cloudflare for SaaS** (Custom Hostnames). Klien cukup mengarahkan CNAME `tokoanda.com` ke `cname.webdagang.id`, SSL terbit langsung di edge Cloudflare.
  - **Opsi Fallback (Native Nginx/Caddy):** Jika tidak memakai Cloudflare for SaaS, pasang Caddy Server sebagai reverse-proxy penangan On-Demand TLS untuk otomatis menerbitkan cert Let's Encrypt saat domain kustomer pertama kali diakses.
- [ ] **2.3. Untrusted Content Boundary, Context Sanitization & Sandboxed Preview:**
  - **Prinsip Utama: Customer Data $\neq$ Executable Code.** Konten klien dilarang keras membawa `<script>`, event handler (`onload`, `onerror`, `onclick`), skema `javascript:`, atau arbitrary style. Tag script resmi hanya berasal dari Trusted Master Template.
  - **Lapisan 1 — Context-Aware Input Validation & Encoding (OWASP Standard):**
    - Validasi dan encode data sesuai konteks output (HTML body, attribute, URL, JavaScript variable). Jangan gunakan satu `escapeHtml()` umum untuk semua tempat.
    - Validasi URL berbasis tipe data field:
      - `validateImageUrl()`: Hanya protokol `https://` dengan ekstensi gambar sah (`.jpg`, `.jpeg`, `.png`, `.webp`, `.svg`).
      - `validateWhatsAppUrl()`: Format tautan resmi `https://wa.me/628...` atau nomor telepon `+628...`.
      - `validateSocialUrl()`: Whitelist domain resmi (`instagram.com`, `tiktok.com`, `facebook.com`).
      - `validateWebsiteUrl()`: Protokol sah `http://` / `https://`.
  - **Lapisan 2 — Rich HTML Boundary (DOMPurify Berprofil Ketat):**
    - Hanya diterapkan pada field di mana klien diizinkan menulis markup kaya (misal deskripsi produk).
    - **DILARANG whitelist tag eksekutabel:** Tag `script`, `style`, `iframe`, dan `link` tetap di-block/sanitize. DOMPurify tidak digunakan sebagai ilusi keamanan untuk memproses seluruh file template utuh.
  - **Lapisan 3 — Sandboxed Iframe Preview (Dashboard Editor):**
    - Elemen preview editor (`live-editor-iframe`) wajib dilindungi atribut `sandbox="allow-scripts"` (tanpa menggabungkan `allow-same-origin` di origin yang sama) untuk mengisolasi proses render frame dari DOM parent dashboard, cookies, dan token Supabase.
  - **Lapisan 4 — Server-Side Publish Gate (Security Boundary Terakhir):**
    - Backend API (`/api/orders/approve` / `/api/projects/publish`) memvalidasi ulang seluruh data klien sebelum diarsip ke Supabase Storage atau dikompilasi, tanpa mempercayai validasi browser semata.
  - **Lapisan 5 — Proteksi SSRF (Server-Side Request Forgery) pada Fetching Aset:**
    - Jika backend atau agent mengunduh aset dari URL eksternal: terapkan pemblokiran IP privat (RFC 1918 `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, link-local `169.254.0.0/16`, localhost `127.0.0.1`), proteksi DNS rebinding, batas ukuran file (maks 5MB), dan timeout ketat (5 detik).

---

### 🔹 FASE 3: Optimasi Database & Storage Decoupling (Minggu 3) — ✅ SELESAI
*Fokus: Mencegah pembengkakan (bloat) database PostgreSQL di Supabase.*

- [x] **3.1. Migrasi Penyimpanan HTML Statis:**
  - ✅ Bucket privat dibuat di Supabase Storage: `client-site-artifacts` (Private, 10MB limit, mime: text/html, application/json, text/plain).
  - ✅ RLS Policy `storage.objects` dikonfigurasi untuk akses penuh Admin dan service_role.
  - ✅ Kolom `storage_artifact_path` ditambahkan pada `public.projects`.
  - ✅ Endpoint `/api/orders/approve` meng-offload arsip HTML ke Storage dan mencatat path artifact.
  - ✅ `vps-deploy-agent` memprioritaskan unduh arsip dari Supabase Storage dengan seamless fallback ke `custom_html`.
- [x] **3.2. Pembersihan & Retensi Log Telemetri Otomatis:**
  - ✅ Kolom `updated_at TIMESTAMPTZ DEFAULT now()` ditambahkan pada `public.agent_heartbeat`.
  - ✅ Fungsi pembersihan `public.prune_stale_agent_heartbeats()` dibuat dengan retensi 7 hari.
  - ✅ Cron job otomatis mingguan didaftarkan via ekstensi `pg_cron` (`prune-stale-heartbeats-weekly`, jadwal: setiap Minggu pukul 03:00 UTC).
- [x] **3.3. Penambahan Indeks Kinerja & Hardening RLS:**
  - ✅ Indeks komposit `idx_projects_status_domain` pada `public.projects (status, domain_name)`.
  - ✅ Covering index foreign key `idx_projects_auth_user_id` pada `public.projects (auth_user_id)` (menyelesaikan Performance Advisory Supabase).
  - ✅ Indeks performa pendukung: `idx_projects_domain_name`, `idx_projects_owner_email`, `idx_reviews_project_id`, `idx_reviews_status`, `idx_reviews_reviewer_email`.
  - ✅ Perbaikan 6 peringatan `auth_rls_initplan` dengan membungkus pemanggilan auth dalam scalar subquery `(SELECT auth.jwt())` dan `(SELECT auth.email())`.

---

### 🔹 FASE 4: Template Pipeline & Modularisasi Platform (Minggu 4)
*Fokus: Memisahkan source template developer dari artefak output klien, serta merapikan arsitektur platform internal.*

- [ ] **4.1. Template Source vs Client Output Pipeline (Generator Engine):**
  - **Template Source (Developer):** Pisahkan komponen template di `/templates/` (layout HTML, styles CSS, scripts komponen) secara modular untuk kemudahan maintenance dan version control Git.
  - **Prinsip Immutability Template:** Struktur template master berstatus *trusted* dan *immutable*. Data kustomer tidak boleh mengubah struktur skrip inti, melainkan diinjeksi via data binding aman.
  - **Generator Engine:** Mengompilasi *Trusted Master Template + Validated Client Data* menjadi artefak akhir **Standalone `index.html`** untuk kemudahan Web Editor WYSIWYG dan runtime Nginx VPS.
- [ ] **4.2. Pemecahan Script Internal Platform (Admin & Dashboard):**
  - Ekstrak skrip logika di `admin_panel.html` (~124KB) ke file modul eksternal di `/js/admin/`:
    - `admin_auth.js` (Autentikasi & RBAC).
    - `admin_orders.js` (Manajemen alur pesanan & verifikasi).
    - `admin_telemetry.js` (Status realtime VPS & log aktivitas).
  - Ekstrak skrip di `customer_dashboard.html` (~86KB) ke `/js/dashboard/`.
- [ ] **4.3. Browser Caching & Asset Compression:**
  - Konfigurasi `nginx.conf` produksi untuk mengaktifkan **Gzip / Brotli** compression.
  - Atur cache-control header untuk file statis (CSS, JS, WebP, Font) selama 30 hari:
    ```nginx
    location ~* \.(css|js|png|jpg|jpeg|webp|svg|woff2)$ {
        expires 30d;
        add_header Cache-Control "public, no-transform";
    }
    ```

---

### 🔹 FASE 5: Observability, Notifikasi & Disaster Recovery (Minggu 5)
*Fokus: Menjamin keandalan operasional dan pemulihan cepat jika terjadi gangguan.*

- [x] **5.1. Sistem Telemetri & Status Operasional Realtime:**
  - Terhubung langsung via tabel `agent_heartbeat` di Supabase Cloud.
  - Console admin ([admin_panel.html](file:///d:/HatiTigaWeb_Mac_Catalina/admin_panel.html)) memantau status VPS secara realtime dengan liveness indicator `VPS: ONLINE 🟢`.
  - Notifikasi klien ditangani langsung via WhatsApp Dispatcher (`wa-modal`) sesuai alur SOP operasional resmi HatiTiga.
- [x] **5.2. Backup Harian Terjadwal (Automated Disaster Recovery):**
  - Skrip shell `vps-deploy-agent/scripts/backup_sites.sh` dibuat untuk dijalankan via cron setiap pukul 02:00 dini hari:
    - Mengompresi seluruh isi `/www/wwwroot` menjadi arsip `.tar.gz`.
    - Otomatis merotasi dan menghapus arsip lokal yang berusia lebih dari 3 hari.
- [ ] **5.3. Uji Coba Pemulihan Bencana (Drill Test):**
  - Simulasikan skenario server baru: jalankan skrip restore dan pastikan semua website kustomer dapat pulih dalam waktu < 30 menit.

---

## 🛡️ 4. Matriks Risiko & Mitigasi

| Potensi Risiko | Tingkat Dampak | Probabilitas | Rencana Mitigasi |
| :--- | :---: | :---: | :--- |
| **Koneksi Supabase Realtime Terputus** | Tinggi | Sedang | *Dual-Trigger*: Agent memiliki radar polling otomatis setiap 15 detik jika WebSocket terputus. |
| **Injeksi XSS & Pelarian Iframe Editor** | Kritis | Sedang | *Defense-in-Depth*: Sandboxed iframe (`sandbox="allow-scripts"` tanpa same-origin), server-side publish validation gate, dan pemisahan mutlak data klien dari kode eksekutabel. |
| **SSRF pada Remote Asset Fetching** | Kritis | Rendah | *Network Guard*: Blokir IP privat (RFC 1918, link-local, localhost), proteksi DNS rebinding, limit payload 5MB, timeout 5 detik. |
| **IP VPS Terkena Blacklist / DDoS** | Kritis | Rendah | Seluruh trafik publik disaring oleh Cloudflare WAF dan DDoS Protection. Asli IP VPS disembunyikan. |
| **Penyalahgunaan Domain (Phishing/Judi)** | Kritis | Sedang | Terapkan audit kata kunci terlarang pada saat checkout dan filter Regex sebelum proses build Nginx. |
| **Kehabisan Kuota Inode / Disk di VPS** | Sedang | Rendah | Aktifkan Garbage Collector otomatis dan monitoring kapasitas disk mingguan via cron. |

---

## 🏁 5. Kriteria Keberhasilan (Definition of Done)

Proses implementasi dinyatakan selesai dan siap publik jika:
1. ✅ Website utama `webdagang.id` dan seluruh subdomain `*.webdagang.id` dapat diakses dengan sertifikat SSL valid (*Grade A* di SSL Labs).
2. ✅ Admin menekan tombol "Deploy LIVE" di admin panel, dan website kustomer aktif serta dapat diakses di internet dalam waktu kurang dari 3 detik.
3. ✅ Indikator `VPS: ONLINE 🟢` di Admin Console berjalan stabil tanpa terputus selama 72 jam pengujian beruntun.
4. ✅ Database Supabase tetap bersih dari tumpukan log telemetri dan file HTML lawas.
5. ✅ Skrip backup otomatis berhasil mengunggah snapshot harian ke Backblaze B2.
