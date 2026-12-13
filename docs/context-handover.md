# 🧠 CONTEXT AWARENESS MEMORY - WEBDAGANG.ID
*(Gunakan dokumen ini sebagai prompt awal (context handover) saat memulai sesi chat baru dengan AI di Antigravity agar AI langsung memahami 100% arsitektur dan state project HatiTiga).*

## 1. 🏢 IDENTITAS PROYEK & ARSITEKTUR UTAMA
- **Nama Proyek:** Webdagang.id (Platform SaaS pembuatan website instan untuk UMKM/Bisnis).
- **Stack Teknologi:** 
  - **Frontend:** Vanilla HTML/CSS/JS (Tanpa framework berat, DOM manipulation murni), TailwindCSS (via CDN).
  - **Backend API:** Node.js (Express), berjalan di port 5000.
  - **Database & Cloud:** Supabase (PostgreSQL 17 Murni + Realtime WebSocket) sebagai *Single Source of Truth*. (Ref: `fawppqhuqihcafgszmje`).
  - **Web Server / Proxy:** Nginx (alpine) berjalan di port 3000.
  - **Deploy Agent:** Node.js script mandiri (`vps-deploy-agent`) yang memantau Supabase Realtime dan membuat folder website fisik (`/www/wwwroot`).
  - **Environment Kontainer:** Menggunakan Podman (Docker-compatible) dengan `podman-compose`.
  - **Arsitektur Supabase Lengkap:** Tersedia di dokumen terpisah: [supabase-backend-architecture.md](supabase-backend-architecture.md).

## 2. 🌐 INFRASTRUKTUR & SKENARIO PENGUJIAN (TESTING ENV)
- **Host Mesin:** Laptop Linux Mint berjalan sebagai server lokal (LAN). Menjalankan 3 kontainer (Nginx, Backend API, VPS Deploy Agent) secara background (`podman-compose up -d --build`).
- **Klien Penguji:** Diakses dari HP dan Laptop Windows melalui koneksi jaringan Wi-Fi LAN (`http://[IP-Linux-Mint]:3000`).
- **Reverse Proxy (Nginx):** Seluruh request menuju `/api/*` dari klien (HP/Laptop) langsung diteruskan oleh Nginx secara internal ke kontainer Backend (port 5000) untuk mengatasi masalah *CORS* dan kebingungan beda port antar-device.
- **Volume Mount:** Direktori `/www/wwwroot` di dalam kontainer Deploy Agent dihubungkan langsung ke `/www/wwwroot` pada host Linux Mint menggunakan flag `:U` Podman (`/www/wwwroot:/www/wwwroot:U`) untuk sinkronisasi izin akses UID/GID tanpa perlu `chmod 777`.

## 3. 🎯 PROGRESS TERKINI & FITUR DEWA YANG SUDAH JALAN (SELESAI)
- **Supabase Realtime WebSocket:** Dasbor Klien (`customer_dashboard.js`) dan Panel Admin (`admin_panel.html`) sudah saling terhubung WebSocket. Saat status pesanan berubah, notifikasi *Toast animasi* ("Website Anda Sudah Live!") muncul dan me-refresh layar tanpa memblokir/tanpa reload manual.
- **Agent Heartbeat Telemetry:** Tabel `public.agent_heartbeat` telah aktif di Supabase. `vps-deploy-agent` mengirimkan ping telemetry setiap 30 detik (`agent_id: linux-mint-vps-01`), dan Admin Panel menampilkan indikator status `ONLINE 🟢` secara real-time.
- **Single-Pipeline Checkout with Full Template HTML:** `order_engine.js` dan `backend/routes/orders.js` telah disatukan tanpa duplikasi baris. Pesanan baru langsung menginjeksi HTML template matang (bukan placeholder) ke kolom `custom_html` di Supabase.
- **Anon RLS Fallback di Customer Dashboard:** `customer_dashboard.js` memiliki fallback cerdas ke `htws_orders_v1` sehingga kustomer di HP langsung melihat status pesanan "Menunggu Verifikasi" segera setelah checkout.
- **Lightning-Fast Domain Checker:** Pengecekan domain di `order_engine.js` sudah dilindungi oleh `AbortController` (Batas Timeout 1.2 detik). Jika DNS diblokir oleh ISP Indonesia (Internet Positif), sistem tidak akan *infinite loading*, melainkan otomatis memberikan status fallback (Tersedia).
- **Secure Auto-Garbage Collector (Deploy Agent):** Script `vps-deploy-agent` secara berkala (60 detik) membersihkan folder domain di `/www/wwwroot` jika row dihapus dari Supabase, dilindungi regex domain, *System Domain Shield* (melindungi domain platform utama), dan *Anomaly Guard* (batal jika query database kosong).
- **Pure Supabase Auth & Strict RBAC:** Keamanan auth Backend dan Frontend 100% menggunakan token JWT resmi Supabase Auth (`supabaseAdmin.auth.getUser()`) dengan penentuan hak akses terpusat via `app_metadata.role === 'admin'` tanpa hardcoded email whitelist.
- **Auto-Confirm Customer Trigger:** Trigger database `trg_auto_confirm_customer` dan function `auto_confirm_customer_email()` di skema Supabase `auth.users` secara otomatis memverifikasi email kustomer baru non-admin tanpa menghambat alur checkout.
- **Verified Reviews System:** Tabel `public.reviews` aktif dengan 4 RLS policies, validasi order pembeli asli (`is_verified_buyer`), dan API Express di `backend/routes/reviews.js`.
- **Payment Gateway Xendit & Webhook:** Endpoint `/api/payment/create-invoice` aktif dengan validasi harga resmi platform di sisi server (Rp 499rb - 3.49jt), serta endpoint `/api/payment/webhook` yang aman dengan token rahasia callback dan proteksi *idempotency*.
- **Backblaze B2 Storage Upload:** Endpoint `/api/upload` terintegrasi dengan S3 SDK (`@aws-sdk/client-s3`) ke Backblaze B2, dengan fallback cerdas ke folder lokal `/uploads` untuk mode pengujian LAN instan.
- **Shipping Logistics (RajaOngkir):** Rute `/api/shipping` tersedia untuk estimasi ongkir dan data wilayah.
- **Legal & UU PDP Compliance:** Checkbox persetujuan Syarat & Ketentuan serta Kebijakan Privasi di `order_engine.js` telah diaktifkan demi kepatuhan hukum transaksi digital Indonesia.
- **Organized Master Templates Directory:** Seluruh master template website (`agriorganic`, `corptrust`, `lokalonlineshop`, `globaltrade`, `brew_haven`) berada di folder `/templates` dengan single-volume mount di Docker Compose (`- ./templates:/app/templates`).

## 4. 🚀 ROADMAP / TASK SELANJUTNYA UNTUK SESI BARU
- **Integrasi Supabase Storage (Opsional):** Migrasi upload gambar dari Backblaze B2 ke Supabase Storage Bucket jika ingin seluruh aset tersimpan dalam satu ekosistem Supabase.
- **Enhancement Visual Site Editor:** Peningkatan keakuratan drag-and-drop dan fitur penyimpanan desain (*Save/Publish*) dari Visual Editor secara langsung ke row `custom_html` di database.
- **Production VPS Migration & Domain SSL:** Persiapan konfigurasi Nginx publik, Let's Encrypt SSL otomatis, dan Cloudflare Proxy saat sistem diangkat ke server produksi aaPanel riil di internet.

## 5. 💡 TIPS UNTUK AI (CRITICAL CONTEXT AWARENESS)
- Jika Klien meminta modifikasi API, **pastikan menguji** efeknya terhadap Nginx Reverse Proxy dan Supabase Auth.
- Kode bersifat "Vanilla" (HTML/JS statis), maka untuk sinkronisasi state UI, selalu manfaatkan DOM Selection (`document.getElementById`).
- Selalu kedepankan kecepatan dan UX Klien (*Wow Factors*), gunakan `try-catch` serta **fallbacks cepat** agar interface tidak pernah nge-*freeze* di HP klien.
- Rujukan teknis detail RLS, skema database, dan pemicu fungsi ada di `docs/supabase-backend-architecture.md`.

