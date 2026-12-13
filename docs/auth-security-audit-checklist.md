# HatiTiga — Auth Security, Stability & Scalability Audit Checklist

**Tujuan:** Dipakai berulang sebelum setiap code review (termasuk CEO review) untuk verifikasi kestabilan, keamanan auth, dan kesiapan skalabilitas sistem—dari infrastruktur, database, hingga ke application logic. Setiap item wajib diverifikasi dengan **bukti nyata** (output query, hasil scan, log server) — bukan sekadar asumsi atau klaim tanpa bukti.

**Stack Referensi:**
- **Host & Kontainer:** VPS (Ubuntu / Linux Mint) dengan Podman/Docker Compose (`docker-compose.yml` / `podman-compose.yml`).
- **Web Server & Reverse Proxy:** Nginx (alpine) di port 3000 (meneruskan `/api/*` & `/uploads/*` ke backend port 5000).
- **Backend API:** Node.js (Express 5) di port 5000 untuk seluruh operasi privileged menggunakan Supabase Admin SDK (`backend/utils/supabase.js`).
- **Database & Cloud Auth:** Supabase (project `fawppqhuqihcafgszmje`) sebagai Auth Engine & *Single Source of Truth* PostgreSQL + Realtime WebSocket.
- **Deploy Agent:** Node.js daemon mandiri (`vps-deploy-agent`) pemantau tabel Supabase dan perakit direktori web fisik `/www/wwwroot`.
- **Payment & Storage:** Xendit Payment Gateway, Backblaze B2 S3 Object Storage, RajaOngkir API, Resend SMTP.

**Cara pakai bareng AI coding agent:** Minta agent generate command/query di tiap section, tetapi **jalankan atau verifikasi output aslinya** untuk dianalisis. Jangan menerima klaim "sudah aman" tanpa bukti log atau hasil tes nyata.

---

## 1. Infrastruktur & Network

- [ ] TLS/certificate valid & auto-renew aktif di semua domain + wildcard subdomain (`*.webdagang.id` / `*.webdagang.my.id`).
- [ ] Forced HTTPS redirect di semua entrypoint (tidak ada endpoint yang bisa diakses via HTTP polos tanpa redirect 301).
- [ ] `curl -I` ke tiap domain — cek header keamanan (`Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- [ ] VPS firewall (UFW): hanya port 80/443 dan port SSH yang terbuka ke publik. Port database 5432 dan internal API 5000 dilarang dibuka langsung ke internet publik.
- [ ] SSH hardening: key-only authentication, root login disabled, fail2ban/rate-limit aktif.
- [ ] Cloudflare WAF di depan origin: origin IP tidak bisa diakses langsung (bypass CDN/WAF).
- [ ] Reverse Proxy Nginx: memblokir akses ke file sensitif (`.env`, `.git`, `*.sql`, `*.log`, `node_modules`).

**Command bantu:**
```bash
nmap -sV -p- <ip-vps>
curl -I https://webdagang.id
curl -I -H "Host: webdagang.id" http://<ip-vps>/.env
```

---

## 2. Auth Platform Layer (Supabase & Database Security)

- [ ] **RLS (Row Level Security) aktif di semua tabel sensitif** — verifikasi langsung dari DB:
  ```sql
  SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';
  SELECT * FROM pg_policies WHERE tablename IN ('projects', 'reviews', 'agent_heartbeat');
  ```
  Bandingkan hasil query dengan policy yang tertulis di kode migrasi (`fix_rls_projects.sql`, `fix_rls_reviews.sql`) — harus match persis.

- [ ] **`service_role` key tidak pernah bocor ke client bundle**:
  ```bash
  grep -rn "service_role\|SUPABASE_SERVICE" --include="*.js" --include="*.html" .
  ```
  Pastikan seluruh kemunculan hanya ada di sisi server (`backend/utils/supabase.js`, `vps-deploy-agent`), file `.env`, dan dokumen dokumentasi—**BUKAN** di file frontend client (`js/`, `*.html`).

- [ ] **Tidak ada backdoor token / bypass auth**:
  ```bash
  grep -rniE "mock.?dev.?token|bypass.?auth|debug.?login|test.?token" .
  ```
  Pastikan tidak ada bypass kondisi dev yang bisa dieksploitasi di production. Pengecekan sesi demo di [customer_dashboard.js](file:///d:/HatiTigaWeb/js/customer_dashboard.js) wajib terisolasi hanya pada `isLocalhost && urlParams.get('dev') === 'true'`.

- [ ] **Verifikasi JWT dilakukan lewat `supabaseAdmin.auth.getUser(token)`**:
  - Middleware [backend/middleware/auth.js](file:///d:/HatiTigaWeb/backend/middleware/auth.js) wajib memanggil API Supabase Auth untuk validasi cryptographic signature, bukan decode base64 manual.

- [ ] **Role checking hanya menggunakan `app_metadata.role` (server-controlled)**:
  - User biasa dapat memodifikasi `user_metadata`, namun `app_metadata` hanya dapat diubah oleh Admin via Supabase Service Role Key.
  - Periksa seluruh tempat pembacaan role:
  ```bash
  grep -rn "user_metadata\|app_metadata" backend/ js/ *.html
  ```
  - Pastikan semua otorisasi admin mengacu ke `user.app_metadata.role === 'admin'`. Tidak boleh ada hardcoded email whitelist.

- [ ] **Invite flow (`inviteUserByEmail`) dilindungi proteksi ganda**:
  - Endpoint `POST /api/auth/invite` wajib memiliki middleware `authenticateToken` dan `requireAdmin`. Pengguna non-admin atau anonim wajib ditolak (401/403).

---

## 3. Application Code Logic & Abuse Protection

- [ ] **Semua endpoint mutasi data memiliki Auth Guard & IDOR Protection**:
  - `POST /api/orders/approve` & `/api/orders/update-status` -> `authenticateToken` + `requireAdmin`.
  - `PUT /api/projects/:id/profile` & `PUT /api/projects/:id/html` -> `authenticateToken` + kepemilikan project (`owner_email === req.user.email`).
  - Cegah Privilege Escalation: Customer dilarang mengubah status project ke `approved_for_deploy` atau `live_active`.

- [ ] **Rate Limiting aktif di semua titik rawan brute-force dan resource-abuse**:
  - [ ] Checkout endpoint: Max 5 req/menit per IP (`checkoutLimiter` di `backend/routes/orders.js`).
  - [ ] Forgot password / reset: Max 5 req/15 menit per IP (`forgotPasswordLimiter` di `backend/routes/auth.js`).
  - [ ] File upload: Max 15 file/5 menit per IP (`uploadLimiter` di `backend/routes/upload.js`).
  - [ ] Estimasi ongkir RajaOngkir: Max 20 req/menit per IP (`shippingLimiter` di `backend/routes/shipping.js`).
  - [ ] Invite resend: Cooldown minimal 60 detik per project.

- [ ] **Keamanan Transaksi & Payment Gateway (Xendit)**:
  - [ ] Validasi nominal paket di sisi server (IDR 499.000, 1.499.000, 2.499.000, 3.499.000) untuk mencegah manipulasi harga dari browser.
  - [ ] Verifikasi header `x-callback-token` pada webhook callback Xendit.
  - [ ] Idempotency guard: Webhook ganda/duplikat tidak boleh memicu proses ulang pada pesanan yang sudah berstatus `paid` atau `live_active`.

- [ ] **Sanitasi File Upload (Anti-Webshell)**:
  - [ ] Whitelist ekstensi dan MIME type ketat (`.jpg`, `.jpeg`, `.png`, `.webp`, `.mp4`).
  - [ ] Penamaan file acak dengan UUID v4 untuk mencegah file overwrite atau path traversal (`crypto.randomUUID()`).
  - [ ] Batas ukuran payload file (maksimal 30MB).

- [ ] **Tidak ada state auth sensitif di localStorage/sessionStorage**:
  - Sesi token JWT dikelola langsung oleh Supabase SDK via cookie/storage resmi yang terenkripsi. `localStorage` hanya dipakai untuk draft formulir dan preferensi UI.

---

## 4. Scalability & Performance Readiness

- [ ] **Database Connection Pooling (Supabase / Postgres)**:
  - Pada lingkungan traffic tinggi, gunakan Supabase Connection Pooler (Transaction Mode, port `6543` / Supavisor) daripada koneksi Session langsung (port `5432`) untuk mencegah kehabisan pool koneksi (*connection starvation*).
- [ ] **Distributed Rate Limiting (Multi-Container Scaling)**:
  - Jika backend Node.js di-scale menjadi multiple container/worker di belakang load balancer, migrasikan store `express-rate-limit` dari default memory store ke Redis store (`rate-limit-redis`) agar counter sinkron antar-node.
- [ ] **Static Asset Delivery & Browser Caching**:
  - Pastikan Nginx reverse proxy mengirimkan header `Cache-Control: public, max-age=2592000` untuk file gambar, font, dan template statis.
  - Aktifkan kompresi `gzip on` dan `brotli` di Nginx untuk mengurangi beban bandwidth transmisi hingga 70%.
- [ ] **Object Storage Offloading**:
  - Hindari menyimpan file upload kustomer di disk lokal VPS. Gunakan Backblaze B2 S3 bucket dengan CDN Cloudflare edge caching untuk memastikan throughput media tidak membebani IOPS server web.
- [ ] **Agent Heartbeat Throttling**:
  - Interval ping `vps-deploy-agent` diatur pada interval sehat (30 detik) dan data telemetri yang kadaluarsa (> 7 hari) dibersihkan berkala oleh scheduled job database.

---

## 5. Secret & Git History Hygiene

- [ ] **Scan git history untuk deteksi credential leak**:
  ```bash
  git log --all --full-history --oneline -- "**/.env"
  # Menggunakan scanner otomatis jika terinstal:
  gitleaks detect --source . -v
  ```
- [ ] File `.env` dan kredensial privat tercantum di `.gitignore` dan tidak pernah berstatus *tracked* di git.
- [ ] Jika ada secret yang tidak sengaja ter-commit di masa lalu: lakukan rewrite history menggunakan `git filter-repo` atau BFG Repo-Cleaner sebelum push ke repositori publik/remote.

---

## 6. End-to-End Verification Flow

- [ ] **Alur Lengkap Transaksi:** Checkout -> Notifikasi Email Admin & Klien -> Verifikasi Pembayaran / Invoice -> Admin Set Live -> Deploy Agent Render Folder -> Browser Klien Realtime Toast.
- [ ] **Walkthrough Non-Admin:** Akses langsung ke `/admin_panel.html` dari akun kustomer biasa langsung melempar redirect ke `/login.html` dan menghapus token tidak berwenang.
- [ ] **Health Check:** Endpoint `GET /api/health` hanya menampilkan status operasional dasar tanpa membocorkan versi framework, password, atau credential string.

---

## 7. Riwayat Audit

| Tanggal | Auditor | Temuan & Ruang Lingkup | Status |
|---|---|---|:---:|
| 19 Sep 2026 | Antigravity AI Security Audit & User | 1. Celah demo mode bypass `?dev=true` di [customer_dashboard.js](file:///d:/HatiTigaWeb/js/customer_dashboard.js) ditemukan dan langsung ditambal ketat (`isLocalhost && dev===true`).<br>2. Modernisasi checklist audit dari Edge Functions ke Node.js Express Backend API + Nginx.<br>3. Verifikasi RLS, isolasi service role, role-check `app_metadata.role`, dan rate limiting 4 endpoint utama.<br>4. Penambahan matriks kesiapan skalabilitas (Connection Pooling, Redis store, Nginx caching). | **RESOLVED & VERIFIED ✅** |
