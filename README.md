# Webdagang.id — Enterprise Web Provisioning & Management Platform

> **Automated SaaS Website Builder & Managed Hosting Infrastructure for Indonesian MSMEs, Exporters, and Modern Businesses.**

[![System Status](https://img.shields.io/badge/System-Production--Ready-10b981.svg?style=flat-square)](#)
[![Database](https://img.shields.io/badge/Database-Supabase%20PostgreSQL%2017-3ECF8E.svg?style=flat-square&logo=supabase)](#)
[![Backend Engine](https://img.shields.io/badge/Backend-Node.js%20%7C%20Express%205-339933.svg?style=flat-square&logo=node.js)](#)
[![Process Manager](https://img.shields.io/badge/Orchestration-PM2%20Cluster%20Mode-2B037A.svg?style=flat-square&logo=pm2)](#)
[![Web Server](https://img.shields.io/badge/Web%20Server-Nginx%20%2B%20aaPanel-009639.svg?style=flat-square&logo=nginx)](#)
[![Payment Gateway](https://img.shields.io/badge/Payment-Xendit%20VA%20%26%20QRIS-0052cc.svg?style=flat-square)](#)
[![Security Standard](https://img.shields.io/badge/Security-Zero--Trust%20RBAC%20%2B%20RLS-dc2626.svg?style=flat-square)](#)

---

## 1.0 Platform Overview & Value Proposition

**Webdagang.id** (dikembangkan oleh **HatiTiga Web Solutions**) adalah platform *hybrid* yang memadukan kemudahan **No-Code Visual Site Builder** dengan kehandalan **Autonomous Cloud Hosting Provisioner**. 

Platform ini menyelesaikan friksi utama digitalisasi pelaku usaha Indonesia: **kecepatan go-live**, **kemudahan kustomisasi tanpa coding**, dan **biaya infrastruktur yang sangat terjangkau** tanpa mengorbankan performa website atau kepemilikan data.

### Nilai Utama (Key Value Drivers)
* **Instant Provisioning (Zero-Touch):** Klien memilih template matang (UMKM retail, profil korporat, komoditas ekspor, kedai kopi/F&B), menyelesaikan checkout, dan agen VPS otomatis menerbitkan *virtual host* serta menyebarkan website live dalam hitungan detik setelah disetujui.
* **Dual-Tier Storage Architecture:** Master HTML dan artefak website diarsipkan secara aman di Supabase Storage (`client-site-artifacts`) dengan sinkronisasi otomatis ke direktori statis Nginx `/www/wwwroot/{domain}`.
* **Isolated Visual Site Editor:** Dasbor pelanggan dilengkapi editor visual interaktif berbasis `iframe` terisolasi (`sandbox="allow-scripts"`), memungkinkan pemilik usaha merevisi teks, foto, dan kontak bisnis tanpa merusak struktur kode master.
* **Enterprise Security & Compliance:** Menerapkan otentikasi ketat Supabase JWT RBAC, isolasi data Row-Level Security (RLS) PostgreSQL, perlindungan anti-IDOR di level Express controller, serta kepatuhan hukum transaksi digital Indonesia (UU ITE & UU Perlindungan Data Pribadi No. 27/2022).

---

## 2.0 Arsitektur Sistem & Alur Kerja End-to-End

Arsitektur platform dirancang berbasis *event-driven* yang menghubungkan antarmuka web pelanggan, konsol operasional admin, basis data cloud Supabase, dan agen eksekusi otomatis pada server Linux:

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Pelanggan (Webdagang.id)
    participant Front as Web Frontend (:3000)
    participant API as Express API (:5000 / PM2)
    participant Cloud as Supabase (PostgreSQL 17 + Storage)
    actor Admin as Admin Operations Console
    participant Agent as Deploy Agent (VPS Linux)
    participant Nginx as Nginx & aaPanel Webroot

    Customer->>Front: Pilih Template & Isi Form Checkout
    Front->>API: POST /api/orders/checkout
    API->>Cloud: INSERT ke public.projects (status: payment_review)
    API-->>Customer: Dispatch Notifikasi Konfirmasi (Resend API)
    
    Admin->>Front: Buka admin_panel.html (JWT Otentikasi Admin)
    Admin->>API: POST /api/orders/approve (Tinjau & Setujui)
    API->>Cloud: Upload HTML ke Storage (client-site-artifacts/{domain}/index.html)
    API->>Cloud: UPDATE projects SET status = 'approved_for_deploy'
    
    Cloud-->>Agent: Supabase Realtime WebSocket Event
    Agent->>Cloud: Download HTML dari Storage (client-site-artifacts)
    Agent->>Nginx: aaPanel API /site?action=AddSite (MD5 Auth)
    Agent->>Nginx: Tulis file ke /www/wwwroot/{domain}/index.html
    Agent->>Cloud: UPDATE projects SET status = 'live_active'
    
    Cloud-->>Front: Realtime Notification: Website Resmi LIVE
    Agent->>Cloud: Health Check Ping berkala (public.agent_heartbeat setiap 30s)
```

---

## 3.0 Matriks Modul & Kapabilitas Sistem

| Modul | Komponen Teknis | Status | Deskripsi Kapabilitas |
| :--- | :--- | :---: | :--- |
| **Admin Operations Console** | `admin_panel.html` | Production | Dashboard operasional dengan Telemetry VPS live, SOP drawer, review pembayaran split-view, WhatsApp dispatcher, bulk action bar (zero-CLS), dan real-time WebSocket sync. |
| **Customer Dashboard & Editor** | `customer_dashboard.html` | Production | Panel mandiri pelanggan dengan Visual WYSIWYG Editor, responsive view (Desktop/Tablet/Mobile), manajemen profil bisnis, dan pelacakan status pesanan. |
| **Autonomous VPS Deployer** | `vps-deploy-agent` | Production | Background service mandiri di VPS Linux dengan dual-trigger (Supabase Realtime WebSocket + 15s Fallback Polling), integrasi API aaPanel, Anomaly Guard, dan auto-cleanup direktori. |
| **Storage & Artifact Sync** | Supabase Storage (`client-site-artifacts`) | Production | Penyimpanan terpusat master HTML klien di cloud storage privat, menjamin VPS selalu mengunduh versi HTML termutakhir saat deployment atau redeployment. |
| **Payment Gateway** | Xendit API & Webhooks | Production | Integrasi Virtual Account dan QRIS Dinamis melalui `/api/payment/create-invoice` dengan verifikasi signature callback `/api/payment/webhook`. |
| **Otentikasi & RBAC** | Supabase Auth + `utils/roles.js` | Production | Akses admin diverifikasi tunggal dari `app_metadata.role === 'admin'`. Pelanggan masuk via secure magic token / password activation. |
| **Verified Customer Reviews** | Supabase `public.reviews` | Production | Sistem ulasan bisnis terverifikasi (`is_verified_buyer`) yang hanya dapat diisi jika order tercatat lunas. |
| **Logistics & Postage** | RajaOngkir Pro API | Production | Kalkulasi otomatis ongkos kirim nasional (JNE, POS, TIKI) terintegrasi di controller `/api/shipping`. |
| **Asset Storage CDN** | Backblaze B2 S3 SDK | Production | Upload bukti bayar dan gambar produk via `@aws-sdk/client-s3` dengan fallback lokal otomatis di mode dev. |
| **Automated Site Backup** | Bash (`backup_sites.sh`) | Production | Skrip pencadangan otomatis direktori webroot `/www/wwwroot` dengan kompresi `.tar.gz` dan rotasi retensi 3 hari. |

---

## 4.0 Arsitektur Keamanan & Pertahanan Siber

Sistem telah diaudit secara menyeluruh dan dilengkapi proteksi berlapis (*Defense in Depth*):

### 4.1 Zero-Trust Role-Based Access Control (RBAC)
* **Single Source of Truth:** Pengecekan admin dilakukan terpusat melalui fungsi [isAdmin(user)](file:///d:/HatiTigaWeb_Mac_Catalina/backend/utils/roles.js), yang secara eksklusif memeriksa `user.app_metadata.role === 'admin'`.
* **Tamper-Proof:** Kolom `app_metadata` dikelola langsung oleh Supabase Admin API dan **tidak dapat dimanipulasi dari sisi klien**, mencegah serangan eskalasi hak akses (*Privilege Escalation*).

### 4.2 Eliminasi Celah Origin Header Spoofing (CVSS 9.8 Fix)
* Seluruh endpoint administratif backend (`/api/orders/approve`, `/api/orders/update-status`, `/api/orders/admin/all`) menggunakan middleware [adminAuth](file:///d:/HatiTigaWeb_Mac_Catalina/backend/routes/orders.js).
* Menghapus seluruh bypass berbasis header klien (`Origin`, `Referer`, atau IP lokal) yang dapat dipalsukan. Setiap request wajib menyertakan Bearer Token JWT Supabase yang terverifikasi secara kriptografis.

### 4.3 PostgreSQL Row-Level Security (RLS) & Anti-IDOR
* **Proteksi Database:** Tabel `public.projects` dilindungi RLS ketat. Klien hanya dapat membaca proyek miliknya sendiri atau proyek publik yang berstatus `live_active` / `approved_for_deploy`.
* **Proteksi Controller:** [projectController.js](file:///d:/HatiTigaWeb_Mac_Catalina/backend/controllers/projectController.js) memvalidasi `existingProject.owner_email.toLowerCase() === req.user.email.toLowerCase()`. Percobaan modifikasi website milik akun lain otomatis ditolak dengan `403 Forbidden`.

### 4.4 Sandbox Boundary pada Visual Editor & Preview
* Seluruh pratinjau website klien di dasbor dan admin console dimuat di dalam `<iframe sandbox="allow-scripts">` **tanpa** atribut `allow-same-origin`.
* Hal ini mengisolasi dokumen HTML klien pada origin unik (`null`), mencegah serangan Stored XSS mengekstrak cookies, token otentikasi, atau `localStorage` platform.

### 4.5 Path Traversal & Shell Injection Shield
* Nama domain klien divalidasi ketat pada backend dan agent menggunakan ekspresi reguler:
  ```javascript
  const domainRegex = /^[a-zA-Z0-9.-]+$/;
  ```
* Segala upaya manipulasi jalur file sistem (`../`, `/etc/passwd`) atau pemisah perintah shell (`;`, `&&`, `|`) otomatis dibatalkan.

---

## 5.0 Struktur Direktori Repositori

```text
d:/HatiTigaWeb/
├── index.html                           # Landing page resmi, katalog template & checkout engine
├── customer_dashboard.html              # Dasbor pelanggan (visual site editor & pelacakan status)
├── admin_panel.html                     # Operations Console Admin (telemetry, SOP, payment review)
├── business_map.html                    # Peta direktori bisnis UMKM interaktif
├── login.html                           # Portal otentikasi terpusat (Supabase Auth)
├── set-password.html                    # Halaman aktivasi akun pelanggan & pembuatan password
├── kebijakan-privasi.html               # Dokumen Kebijakan Privasi resmi (UU PDP No. 27/2022)
├── syarat-ketentuan.html                # Syarat & Ketentuan Layanan Webdagang.id
├── kebijakan-pengembalian.html           # Kebijakan Pengembalian Dana & Garansi Kepuasan
├── ecosystem.config.cjs                 # Konfigurasi orkestrasi PM2 (Cluster Mode Backend + Agent)
├── nginx.conf                           # Konfigurasi reverse proxy Nginx, Gzip & Security Headers
├── docker-compose.yml                   # Spesifikasi kontainer Podman / Docker
├── serve_frontend.js                    # Server frontend statis lokal (Port 3000)
├── run_local.bat / stop_local.bat       # Skrip batch launcher 1-klik lingkungan Windows
│
├── js/
│   ├── site_config.js                   # Identitas legalitas bisnis, WhatsApp CS, & konfigurasi umum
│   ├── supabase_client.js               # Client Supabase terpusat & resolver base API URL
│   ├── order_engine.js                  # Engine kalkulasi harga, diskon, & validasi formulir checkout
│   ├── customer_dashboard.js            # Controller dasbor pelanggan & editor visual
│   └── mock_data.js                     # Dataset katalog template & skenario demo 50 klien
│
├── templates/                           # Master template terversi (Single Source of Truth)
│   ├── agriorganic/v1.html              # Agrikultur, perkebunan & komoditas organik
│   ├── corptrust/v1.html                # Profil korporat, konsultan legal & bisnis
│   ├── lokalonlineshop/v1.html          # Toko online retail, fashion & produk UMKM
│   ├── globaltrade/v1.html              # Perusahaan ekspor-impor & trading internasional
│   └── brewhaven/v1.html                # Kafe, coffee shop, restoran & F&B
│
├── backend/                             # REST API Service (Node.js & Express 5)
│   ├── index.js                         # Entry point server, CORS policy, body limits & routes
│   ├── README.md                        # Dokumentasi teknis & panduan endpoint backend
│   ├── controllers/
│   │   └── projectController.js         # Logika profil bisnis, update HTML, geocoding & direktori
│   ├── routes/
│   │   ├── orders.js                    # Checkout, approval admin, status tracking & data enrichment
│   │   ├── auth.js                      # Undangan pelanggan, aktivasi aman & forgot password
│   │   ├── payment.js                   # Integrasi Xendit VA/QRIS & webhook receiver
│   │   ├── upload.js                    # Backblaze B2 S3 storage upload handler
│   │   ├── reviews.js                   # Sistem verified reviews & rating agregat
│   │   ├── shipping.js                  # Integrasi tarif ongkir kurir RajaOngkir
│   │   └── project.js                   # Routing modul profil dan direktori bisnis
│   ├── middleware/
│   │   └── auth.js                      # Middleware authenticateToken, optionalAuth, & requireAdmin
│   ├── utils/
│   │   ├── supabase.js                  # Inisialisasi Supabase Admin Client (Service Role)
│   │   ├── roles.js                     # Validator tunggal role admin (isAdmin)
│   │   └── mailer.js                    # Email dispatcher otomatis via Resend Transactional API
│   └── migrations/
│       ├── 001_rls_policies.sql         # Skema awal & Row-Level Security
│       ├── 002_reviews_schema.sql       # Skema tabel ulasan terverifikasi
│       ├── 003_add_proof_image_url.sql  # Penambahan kolom bukti transfer
│       └── 004_storage_indexes_retention.sql # Bucket storage, composite indexes & pg_cron
│
└── vps-deploy-agent/                    # Autonomous Deploy Engine di Server VPS Linux
    ├── index.js                         # Realtime listener, polling fallback, health check ping, & cleanup
    ├── aapanel.js                       # Bridge API ke Web Server aaPanel (Virtual Host AddSite)
    ├── README.md                        # Panduan instalasi dan operasional VPS Agent
    └── scripts/
        └── backup_sites.sh              # Skrip backup otomatis webroot dengan rotasi 3 hari
```

---

## 6.0 Konfigurasi Lingkungan (.env)

### 6.1 Backend Service (`backend/.env`)
```env
PORT=5000
NODE_ENV=production

# Supabase Credentials (Wajib Service Role Key untuk operasi backend aman)
SUPABASE_URL="https://[PROJECT-ID].supabase.co"
SUPABASE_SERVICE_ROLE_KEY="eyJh...[SERVICE-ROLE-KEY]"
SUPABASE_ANON_KEY="eyJh...[ANON-KEY]"

# Payment Gateway (Xendit)
XENDIT_SECRET_KEY="xnd_development_..."
XENDIT_WEBHOOK_TOKEN="[WEBHOOK-CALLBACK-TOKEN]"

# Email Dispatcher (Resend API)
RESEND_API_KEY="re_..."
ADMIN_ALERT_EMAIL="admin@webdagang.id"

# Storage Service (Backblaze B2 / AWS S3)
B2_KEY_ID="[B2-KEY-ID]"
B2_APP_KEY="[B2-APP-KEY]"
B2_ENDPOINT="https://s3.us-east-005.backblazeb2.com"
B2_BUCKET_NAME="webdagang-media"

# RajaOngkir Logistics API
RAJAONGKIR_API_KEY="[RAJAONGKIR-API-KEY]"

# Mapbox Geocoding API (Opsional)
MAPBOX_ACCESS_TOKEN="pk.ey..."
```

### 6.2 VPS Deploy Agent (`vps-deploy-agent/.env`)
```env
# Kredensial Supabase (Wajib Service Role Key agar agent bisa update status proyek)
SUPABASE_URL="https://[PROJECT-ID].supabase.co"
SUPABASE_KEY="eyJh...[SERVICE-ROLE-KEY]"

# Target Direktori Webroot di VPS Linux Mint / aaPanel
AAPANEL_WWWROOT="/www/wwwroot"

# Integrasi API aaPanel (Opsional, pastikan IP 127.0.0.1 masuk whitelist aaPanel)
AAPANEL_API_URL="http://127.0.0.1:8888"
AAPANEL_API_KEY="[AAPANEL-SECRET-KEY]"
```

---

## 7.0 Panduan Menjalankan Sistem (Getting Started)

### Mode Pengembangan Lokal (Windows):
Gunakan skrip otomatis 1-klik di direktori root:
```cmd
run_local.bat
```
Skrip ini akan secara otomatis:
1. Memulai server frontend di `http://localhost:3000` (termasuk reverse proxy otomatis ke backend).
2. Memulai server backend API Express di `http://localhost:5000`.
3. Membuka peramban secara otomatis ke halaman utama.

Untuk menghentikan seluruh proses lokal:
```cmd
stop_local.bat
```

---

### Mode Produksi (Linux VPS / Server Linux Mint):

Platform diorkestrasi menggunakan **PM2** dengan file konfigurasi [ecosystem.config.cjs](file:///d:/HatiTigaWeb_Mac_Catalina/ecosystem.config.cjs):

```bash
# 1. Masuk ke direktori repositori
cd /path/to/HatiTigaWeb

# 2. Pasang dependensi di masing-masing modul
cd backend && npm install --production && cd ..
cd vps-deploy-agent && npm install --production && cd ..

# 3. Jalankan seluruh layanan dengan PM2 (Cluster Mode untuk API, Fork Mode untuk Agent)
pm2 start ecosystem.config.cjs

# 4. Simpan konfigurasi PM2 agar otomatis berjalan saat VPS reboot
pm2 save
pm2 startup
```

Periksa status layanan:
```bash
pm2 status
pm2 logs
```

---

## 8.0 Pemeliharaan & Prosedur Rutin Operasional (SOP)

1. **Pencadangan Webroot Otomatis:**
   Skrip [backup_sites.sh](file:///d:/HatiTigaWeb_Mac_Catalina/vps-deploy-agent/scripts/backup_sites.sh) telah disiapkan. Tambahkan entri *cron job* harian di VPS:
   ```bash
   crontab -e
   # Jalankan pencadangan setiap pukul 02:00 dini hari
   0 2 * * * /bin/bash /path/to/vps-deploy-agent/scripts/backup_sites.sh >> /var/log/site_backups.log 2>&1
   ```
2. **Monitoring Kesehatan VPS:**
   Bilah navigasi atas [admin_panel.html](file:///d:/HatiTigaWeb_Mac_Catalina/admin_panel.html) menampilkan indikator status VPS (`ONLINE` / `STANDBY`). Jika indikator berubah menjadi `STANDBY`, periksa service deploy agent melalui perintah `pm2 status hatitiga-deploy-agent`.
3. **Penyelarasan Nginx Reverse Proxy:**
   Pastikan berkas [nginx.conf](file:///d:/HatiTigaWeb_Mac_Catalina/nginx.conf) diaplikasikan pada virtual host domain utama (`webdagang.my.id` atau `webdagang.id`) untuk mengaktifkan kompresi Gzip, caching statis 30 hari, serta pembatasan body payload hingga 15MB.

---

## 9.0 Lisensi & Legalitas

Hak Cipta © 2026 **HatiTiga Web Solutions (Webdagang.id)**. Seluruh hak cipta dilindungi oleh undang-undang republik Indonesia.

Seluruh template kode, arsitektur data, komponen antarmuka, dan dokumentasi ini merupakan aset intelektual resmi HatiTiga Group. Distribusi atau penggunaan ulang tanpa persetujuan tertulis dilarang keras.