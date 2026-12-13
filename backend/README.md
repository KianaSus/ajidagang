# 🚀 HatiTiga Backend REST API Service

> **Core Express 5 Backend Engine untuk Manajemen Pesanan, Otentikasi Terenkripsi, Payment Gateway, dan Sinkronisasi Cloud Storage.**

[![Backend Framework](https://img.shields.io/badge/Framework-Express%205.x-339933.svg?style=flat-square&logo=express)](#)
[![Runtime](https://img.shields.io/badge/Runtime-Node.js%20v20%2B-green.svg?style=flat-square&logo=node.js)](#)
[![Database Client](https://img.shields.io/badge/Database-Supabase%20Admin%20SDK-3ECF8E.svg?style=flat-square&logo=supabase)](#)
[![Security Policy](https://img.shields.io/badge/Security-Strict%20RBAC%20%2B%20Rate%20Limiting-red.svg?style=flat-square)](#)

---

## 📌 Ringkasan Modul Backend

Backend service ini bertindak sebagai **gerbang utama (*API Gateway & Controller*)** yang menjembatani interaksi antara aplikasi klien (Webdagang.id), sistem eksternal (Xendit, Resend, Backblaze B2, RajaOngkir), serta basis data cloud terpusat (Supabase PostgreSQL 17).

Semua operasi administratif dan penulisan status pesanan divalidasi secara kriptografis menggunakan token JWT sebelum dieksekusi menggunakan kredensial tingkat tinggi (*Supabase Service Role Key*).

---

## 🔐 Model Keamanan & Middleware

| Middleware | Fungsi & Lokasi | Mekanisme Proteksi |
| :--- | :--- | :--- |
| `authenticateToken` | [middleware/auth.js](file:///d:/HatiTigaWeb_Mac_Catalina/backend/middleware/auth.js#L5) | Mengekstrak token dari header `Authorization: Bearer <token>` atau cookies, lalu memverifikasi ke Supabase Auth (`getUser(token)`). Menolak request tidak sah dengan `401 Unauthorized`. |
| `requireAdmin` | [middleware/auth.js](file:///d:/HatiTigaWeb_Mac_Catalina/backend/middleware/auth.js#L62) | Memastikan pengguna yang terotentikasi memiliki klaim peran `app_metadata.role === 'admin'` melalui [utils/roles.js](file:///d:/HatiTigaWeb_Mac_Catalina/backend/utils/roles.js). |
| `adminAuth` | [routes/orders.js](file:///d:/HatiTigaWeb_Mac_Catalina/backend/routes/orders.js#L182) | Middleware khusus rute administrasi order. Wajib memiliki token admin sah. Tidak mengizinkan bypass header buatan (`Origin` / `Referer`) untuk mencegah spoofing (CVSS 9.8 Fix). |
| `optionalAuth` | [middleware/auth.js](file:///d:/HatiTigaWeb_Mac_Catalina/backend/middleware/auth.js#L35) | Membaca identitas user jika token tersedia (berguna untuk checkout pelanggan lama), namun tetap mengizinkan pengunjung anonim menyelesaikan pesanan baru. |
| `Rate Limiters` | Berbagai Rute (`express-rate-limit`) | - Checkout: Maksimal 5 req / menit / IP.<br>- Forgot Password: Maksimal 5 req / 15 menit / IP.<br>- Upload File: Maksimal 15 req / 5 menit / IP.<br>- Cek Ongkir: Maksimal 20 req / menit / IP. |

---

## 📡 Dokumentasi Endpoint REST API

### 1. Pesanan & Workflow Deployment (`/api/orders`)

* **`POST /api/orders/checkout`** *(Public / Optional Auth)*
  * Menerima pesanan baru, memvalidasi format domain, memuat template master HTML dari disk/container, dan menyimpannya ke tabel `public.projects` dengan status awal `payment_review`.
  * Mengirimkan email konfirmasi ke pembeli dan alert instan ke admin secara asinkron via Resend API.
* **`POST /api/orders/approve`** *(Admin Only — `adminAuth`)*
  * Menyetujui pesanan untuk dideploy. Mengunggah/mengarsipkan salinan HTML ke Supabase Storage privat (`client-site-artifacts/{domain}/index.html`), lalu mengubah status proyek menjadi `approved_for_deploy`.
  * Memicu Supabase Realtime WebSocket ke VPS Deploy Agent secara instan.
* **`POST /api/orders/update-status`** *(Admin Only — `adminAuth`)*
  * Memperbarui status pesanan menjadi `paid`, `in_progress`, `cancelled`, dll.
* **`GET /api/orders/admin/all`** *(Admin Only — `adminAuth`)*
  * Mengambil seluruh data pesanan beserta pengayaan (*enrichment*) status aktivasi akun pengguna dari `auth.users`.

---

### 2. Modul Proyek & Visual Site Editor (`/api/projects`)

* **`PUT /api/projects/:id/html`** *(Authenticated)*
  * Menyimpan revisi kode HTML hasil editan pelanggan dari Visual WYSIWYG Editor.
  * **Proteksi IDOR:** Memeriksa bahwa email akun login cocok dengan `owner_email` proyek.
  * **Storage Sync:** Mengunggah salinan HTML termutakhir ke bucket `client-site-artifacts` agar agen deploy selalu menyajikan versi terbaru.
  * **Privilege Guard:** Pelanggan biasa hanya diizinkan mengubah status menjadi `pending_review`.
* **`PUT /api/projects/:id/profile`** *(Authenticated)*
  * Memperbarui informasi profil UMKM (nama bisnis, telepon, alamat) dan melakukan *auto-geocoding* alamat ke koordinat `lat, lng` via Mapbox / OpenStreetMap Nominatim.
* **`GET /api/projects/directory`** *(Public)*
  * Mengembalikan daftar bisnis terdaftar yang telah memiliki titik koordinat untuk ditampilkan pada Peta Bisnis interaktif (`business_map.html`).

---

### 3. Otentikasi & Aktivasi Pengguna (`/api/auth`)

* **`POST /api/auth/invite`** *(Admin Only — `requireAdmin`)*
  * Mengirimkan tautan aktivasi akun dan pembuatan password baru ke email pelanggan melalui Supabase Auth Admin API.
  * Dilengkapi atomic update guard untuk mencegah *race condition* dispatch ganda.
* **`POST /api/auth/forgot-password`** *(Public — Rate Limited)*
  * Menangani permintaan lupa password. Memeriksa status akun di `auth.users` dan status pesanan di `projects`.
  * Mengirimkan link reset yang divalidasi ke domain whitelist resmi via fungsi `getSafeRedirectUrl` untuk mencegah pencurian token (*token theft/open redirect*).

---

### 4. Integrasi Pembayaran Xendit (`/api/payment`)

* **`POST /api/payment/create-invoice`** *(Public)*
  * Membuat tagihan Xendit Invoice resmi (Virtual Account, QRIS, E-Wallet) dengan memvalidasi nominal harga paket di sisi server (`499000`, `1499000`, `2499000`, `3499000`).
* **`POST /api/payment/webhook`** *(Callback Receiver)*
  * Menerima notifikasi pelunasan pembayaran dari server Xendit. Wajib memverifikasi kecocokan header `x-callback-token` dengan `XENDIT_WEBHOOK_TOKEN` server sebelum menandai pesanan sebagai `paid`.

---

### 5. Media & Storage Upload (`/api/upload`)

* **`POST /api/upload`** *(Public / Optional Auth — Rate Limited)*
  * Menangani unggahan gambar produk atau bukti bayar transfer manual via `multer`.
  * Dibatasi maksimal 30MB dengan validasi ekstensi dan MIME type ketat (`.jpg`, `.jpeg`, `.png`, `.webp`, `.mp4`).
  * Mengunggah ke Backblaze B2 (S3 API). Jika kredensial B2 belum diisi, otomatis beralih ke penyimpanan lokal (`/uploads`) untuk kenyamanan testing.

---

### 6. Verified Reviews & Logistik Ongkir

* **`POST /api/reviews`** *(Authenticated)*: Menambahkan ulasan bisnis baru jika user terbukti memiliki order yang berstatus `live_active` atau `completed`.
* **`GET /api/shipping/provinces`** & **`GET /api/shipping/cities`**: Mengambil master data wilayah Indonesia dari RajaOngkir.
* **`POST /api/shipping/cost`**: Mengkalkulasi estimasi biaya pengiriman paket berdasarkan asal, tujuan, dan berat barang.

---

## 🛠️ Menjalankan Backend Service

### Pengembangan Lokal (Windows / Linux):
```bash
# Masuk ke folder backend
cd backend

# Install dependencies
npm install

# Jalankan server dalam mode development
npm run dev
# Atau jalankan langsung
node index.js
```
Server akan aktif di `http://localhost:5000`.

---

### Mode Produksi (PM2 Cluster):
Pada server produksi, backend dijalankan melalui file [ecosystem.config.cjs](file:///d:/HatiTigaWeb_Mac_Catalina/ecosystem.config.cjs) di root direktori:

```bash
# Menjalankan 2 instance API dalam Cluster Mode
pm2 start ecosystem.config.cjs --only hatitiga-backend-api

# Melihat status dan reload tanpa downtime (Zero-Downtime Reload)
pm2 reload hatitiga-backend-api
pm2 logs hatitiga-backend-api
```
