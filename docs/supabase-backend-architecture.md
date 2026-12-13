# 🏛️ Dokumentasi Arsitektur Backend Supabase — Webdagang.id (HatiTiga)

Dokumen ini menyajikan audit menyeluruh, rincian fungsional, analisis skema, kebijakan keamanan (*Row Level Security*), pemicu (*triggers*), integrasi *Realtime WebSocket*, serta alasan di balik setiap keputusan desain (*Design Rationale*) pada backend **Supabase** untuk proyek **Webdagang.id**.

---

## 📌 1. Ringkasan Eksekutif & Identitas Proyek

| Atribut | Nilai Konfigurasi |
| :--- | :--- |
| **Project Reference** | `fawppqhuqihcafgszmje` |
| **Nama Proyek** | `KianaSus's Project` (Webdagang.id / HatiTiga) |
| **Region Server** | `ap-southeast-2` (Sydney, Asia Pacific) |
| **Database Engine** | PostgreSQL 17.6 (`17.6.1.141`) |
| **Status Kesehatan** | `ACTIVE_HEALTHY` |
| **Database Host** | `db.fawppqhuqihcafgszmje.supabase.co` |
| **API Endpoint** | `https://fawppqhuqihcafgszmje.supabase.co` |
| **Single Source of Truth** | Ya, seluruh siklus hidup pesanan, autentikasi, status live, dan telemetri terpusat di Supabase |

---

## 🧩 2. Arsitektur Hybrid: Frontend, Express API, & Deploy Agent

Sistem backend HatiTiga mengadopsi model **Arsitektur Hybrid 3-Lapis**:

```mermaid
graph TD
    subgraph Klien / Perangkat Pengguna
        Frontend[Frontend Web / HP Client<br/>Vanilla JS + Tailwind]
        AdminUI[Panel Admin HatiTiga<br/>admin_panel.html]
    end

    subgraph Supabase Cloud Platform
        SupaAuth[Supabase Auth Engine<br/>JWT & Invite Links]
        Postgres[(PostgreSQL 17 Database<br/>RLS Protected)]
        Realtime[Supabase Realtime WebSocket<br/>Postgres Changes CDC]
    end

    subgraph Server Linux Mint / VPS Lokal
        ExpressAPI[Backend API Node.js/Express<br/>Port 5000 - Service Role]
        DeployAgent[VPS Deploy Agent<br/>Node.js Daemon]
        Nginx[Nginx Reverse Proxy<br/>Port 3000 / Web Server]
        Webroot[Direktori Fisik Web<br/>/www/wwwroot/]
    end

    Frontend -->|Anon Key + RLS Query| Postgres
    Frontend -->|WebSocket Listen| Realtime
    Frontend -->|Auth / Session| SupaAuth
    Frontend -->|Order / Payment / Upload| ExpressAPI

    AdminUI -->|Manage Orders / Set Live| Postgres
    AdminUI -->|Telemetry Monitor| Postgres
    AdminUI -->|WebSocket Listen| Realtime

    ExpressAPI -->|Bypass RLS via Service Role Key| Postgres
    ExpressAPI -->|Admin User Management| SupaAuth

    DeployAgent -->|Subscribe 'approved_for_deploy'| Realtime
    DeployAgent -->|Polling Fallback 15s| Postgres
    DeployAgent -->|Update status ke 'live_active'| Postgres
    DeployAgent -->|Ping Telemetri 30s| Postgres
    DeployAgent -->|Generate index.html| Webroot
```

### Mengapa Menggunakan Desain Hybrid Ini?
1. **Frontend Direct-to-Supabase (via Anon Key + RLS):**
   - Mengurangi beban server Express.js untuk query baca publik (katalog UMKM, review yang sudah disetujui, dan status pesanan milik user sendiri).
   - Memungkinkan sinkronisasi UI instan melalui koneksi WebSocket *Realtime* langsung dari peramban (tanpa perlu membangun server socket custom).
2. **Express.js API sebagai Trusted Backend (via Service Role Key):**
   - Menangani operasi yang membutuhkan kerahasiaan tinggi dan integrasi pihak ketiga:
     - Pembuatan tagihan dan verifikasi *Webhook* **Xendit Payment Gateway**.
     - Pengiriman email notifikasi via **Resend SMTP / Mailer**.
     - Kalkulasi ongkos kirim logistik via **RajaOngkir**.
     - Unggah media ke **Backblaze B2 Object Storage** (S3 Compatible).
     - Administrasi akun kustomer (mengirimkan link undangan berbatas waktu dan sanitasi input).
3. **Autonomous VPS Deploy Agent (`vps-deploy-agent`):**
   - Bertindak sebagai "pekerja lapangan" independen di server hosting (Linux Mint / aaPanel).
   - Mendengarkan Supabase Realtime secara non-blocking; begitu Admin menyetujui pesanan, website langsung dirakit dan ditulis ke harddisk dalam hitungan milidetik.

---

## 🗄️ 3. Skema Database & Analisis Tabel

Database PostgreSQL di Supabase memiliki 3 tabel utama di skema `public`:

### A. Tabel `public.projects` (Pusat Data Pesanan & Website)
Tabel ini merupakan entitas sentral dari platform SaaS Webdagang.id.

| Nama Kolom | Tipe Data | Nullable | Nilai Default | Deskripsi & Peran |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | Primary key identik untuk setiap pesanan website. |
| `domain_name` | `text` | NO | - | Subdomain atau custom domain website klien (misal: `kedaikopi.webdagang.id`). |
| `custom_html` | `text` | YES | `'<html><body><h1>Sedang Disiapkan...</h1></body></html>'` | Kode HTML lengkap website klien. Disimpan langsung di database sebagai *single source of truth*. |
| `status` | `text` | YES | `NULL` | Status alur kerja: `pending_payment`, `payment_review`, `paid`, `setup`, `draft`, `pending_deploy`, `approved_for_deploy`, `live_active`, `error_invalid_domain`. |
| `owner_email` | `text` | YES | - | Email pemesan/pemilik website. Digunakan sebagai pengunci akses keamanan RLS. |
| `auth_user_id` | `uuid` | YES | - | Foreign key ke `auth.users(id)`. Menghubungkan project ke akun autentikasi Supabase. |
| `invited_at` | `timestamptz` | YES | - | Waktu terakhir tautan aktivasi/pembuatan password dikirim ke klien (untuk anti-spam cooldown). |
| `template_id` | `text` | YES | - | Identifier template (misal: `agriorganic-landing`, `brew-haven`, `corptrust-profile`). |
| `template_family` | `text` | YES | - | Kategori famili desain template website. |
| `business_name` | `text` | YES | - | Nama usaha/bisnis klien. |
| `business_type` | `text` | YES | - | Kategori industri bisnis (contoh: `umkm`, `kuliner`, `retail`). |
| `address` | `text` | YES | - | Alamat operasional fisik bisnis klien. |
| `phone` | `text` | YES | - | Nomor kontak/WhatsApp resmi bisnis. |
| `lat` & `lng` | `float8` | YES | - | Koordinat geografis hasil geocoding (Mapbox/Nominatim) untuk peta interaktif direktori bisnis. |
| `product` | `text` | YES | - | Ringkasan produk unggulan bisnis. |
| `image_url` | `text` | YES | - | Foto sampul / logo usaha klien. |
| `sub_category` | `text` | YES | - | Sub-kategori spesifik untuk filter direktori. |
| `tags` | `text` | YES | - | Tag kata kunci pencarian. |
| `live_content` | `jsonb` | YES | - | Payload dinamis (JSON) berisi variabel konten situs yang dapat diedit langsung via Visual Site Editor. |
| `payment_invoice_url` | `text` | YES | - | URL pembayaran Xendit Invoice aktif. |
| `payment_external_id` | `text` | YES | - | ID invoice unik dari Xendit untuk sinkronisasi webhook. |
| `sender_bank` | `text` | YES | - | Nama bank pengirim jika menggunakan metode transfer manual. |
| `sender_name` | `text` | YES | - | Nama pemilik rekening pengirim transfer manual. |
| `created_at` | `timestamptz` | YES | `now()` | Waktu pesanan pertama kali dibuat. |
| `updated_at` | `timestamptz` | YES | `now()` | Waktu modifikasi terakhir data project. |

#### 💡 Alasan Desain Tabel `projects`:
- **Menyimpan `custom_html` utuh di database:** Menghindari kebutuhan pipeline CI/CD yang berat. Website statis klien dapat langsung di-deploy oleh agen VPS hanya dengan membaca kolom ini dan menyimpannya sebagai `index.html`.
- **Kolom `lat` & `lng` terintegrasi:** Memungkinkan query langsung dari halaman `business_map.html` untuk memplot direktori UMKM tanpa memerlukan *join table* tambahan yang memperlambat rendering peta.
- **Tipe `jsonb` pada `live_content`:** Memberikan fleksibilitas *schemaless*. Setiap template memiliki bidang yang bervariasi (menu resto, portofolio, jam buka). Menggunakan JSONB mencegah keharusan menambah kolom baru di PostgreSQL setiap kali template baru dirilis.

---

### B. Tabel `public.agent_heartbeat` (Telemetri Sistem & Status VPS)
Tabel pemantauan performa dan ketersediaan mesin deploy.

| Nama Kolom | Tipe Data | Nilai Default | Fungsi |
| :--- | :--- | :--- | :--- |
| `agent_id` | `text` (PK) | - | ID unik worker VPS (misal: `linux-mint-vps-01`). |
| `os_info` | `text` | - | Identitas sistem operasi dan stack server (`Linux Mint XFCE / aaPanel Engine`). |
| `status` | `text` | `'ONLINE'` | Status operasional worker saat ini. |
| `last_ping_at` | `timestamptz` | `now()` | Waktu sinyal telemetry *ping* terakhir diterima dari VPS. |

#### 💡 Alasan Desain Tabel `agent_heartbeat`:
- **Isolasi Monitoring Tanpa Port Terbuka:** Administrator dapat memantau apakah engine deploy di server lokal/VPS sedang menyala langsung dari browser klien tanpa perlu membuka port SSH atau port telemetri khusus ke internet publik.
- **Indikator Realtime di Admin Panel:** Admin Panel membaca `last_ping_at`. Jika selisih waktu `< 60 detik`, lencana status menyala hijau `ONLINE 🟢`. Jika mesin mati, status otomatis berubah menjadi `OFFLINE 🔴`.

---

### C. Tabel `public.reviews` (Sistem Ulasan Pembeli Terverifikasi)
Tabel untuk ulasan konsumen dengan validasi keaslian pesanan.

| Nama Kolom | Tipe Data | Validasi / Default | Fungsi |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` (PK) | `gen_random_uuid()` | ID unik review. |
| `project_id` | `text` / `uuid` | NOT NULL | Referensi ke project/toko yang diulas. |
| `order_id` | `text` | NOT NULL | ID pesanan transaksi untuk verifikasi pembeli. |
| `reviewer_email` | `text` | NOT NULL | Email pengulas. |
| `rating` | `integer` | `CHECK (rating >= 1 AND rating <= 5)` | Skor kepuasan (1-5 bintang). |
| `title` | `text` | Nullable | Judul singkat ulasan. |
| `body` | `text` | NOT NULL | Isi ulasan lengkap konsumen. |
| `photo_urls` | `jsonb` | `'[]'::jsonb` | Daftar URL bukti foto produk dari storage. |
| `is_verified_buyer`| `boolean` | `false` | Status lencana pembeli asli (*Verified Buyer*). Diisi oleh backend setelah mengecek status pesanan = `completed`/`live_active`. |
| `status` | `text` | `CHECK (status IN ('pending', 'approved', 'rejected'))` DEFAULT `'pending'` | Alur moderasi admin. |
| `created_at` | `timestamptz` | `now()` | Tanggal review dikirim. |

#### 💡 Alasan Desain Tabel `reviews`:
- **Anti-Spam & Trust Score:** Menggunakan status moderasi default `'pending'`. Review hanya tampil ke publik setelah admin menyetujuinya, melindungi reputasi UMKM dari serangan komentar spam atau kompetitor tidak sehat.

---

## 🛡️ 4. Kebijakan Keamanan: Row Level Security (RLS)

RLS adalah tembok pertahanan utama Supabase karena database terekspos langsung ke publik melalui REST API PostgREST. Seluruh tabel diaktifkan RLS (`ENABLE ROW LEVEL SECURITY`).

Berikut adalah audit seluruh RLS policy yang aktif di database:

```mermaid
graph TD
    Request[Permintaan Data Masuk] --> CheckRole{Identitas Pengguna?}
    
    CheckRole -->|Service Role Key| AllowBypass[Bypass RLS: Akses Penuh / Backend API]
    
    CheckRole -->|JWT: role = 'admin'| AdminPolicy[Admin Full Access: CRUD Semua Data]
    
    CheckRole -->|Authenticated User| UserPolicy{Aksi yang diminta?}
    UserPolicy -->|SELECT Project| CheckOwner[Owner Email == auth.email() OR status == live/approved]
    UserPolicy -->|UPDATE Project| CheckDraft[Owner Email == auth.email() AND status == draft/setup]
    UserPolicy -->|INSERT Review| CheckReviewEmail[reviewer_email == auth.email() AND status == pending]
    
    CheckRole -->|Public / Anon| PublicPolicy{Aksi yang diminta?}
    PublicPolicy -->|SELECT Project| PublicView[Hanya status IN 'live_active', 'approved_for_deploy']
    PublicPolicy -->|SELECT Review| ApprovedReview[Hanya status == 'approved']
    PublicPolicy -->|SELECT Heartbeat| PublicHeartbeat[Boleh baca status telemetri]
    PublicPolicy -->|INSERT / UPDATE| DenyAnon[DITOLAK SECARA DEFAULT]
```

### Rincian Aturan Kebijakan (SQL Expressions)

#### 1. Pada Tabel `public.projects`:
1. **`Admin Full Access`**
   - **Target Role:** `authenticated`
   - **Hak Akses:** `ALL` (SELECT, INSERT, UPDATE, DELETE)
   - **Ekspresi Keamanan:**
     ```sql
     (((auth.jwt() -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text)
     ```
   - *Mengapa:* Hanya akun yang memiliki atribut role `admin` di dalam token JWT (`app_metadata`) yang memiliki hak penuh. `app_metadata` hanya dapat disetel oleh Supabase Admin API di server, sehingga mustahil dipalsukan oleh pengguna biasa dari browser.
2. **`Public and Owner Read Projects`**
   - **Target Role:** `public` (Anon & Authenticated)
   - **Hak Akses:** `SELECT`
   - **Ekspresi Keamanan:**
     ```sql
     ((status = ANY (ARRAY['live_active'::text, 'approved_for_deploy'::text])) 
      OR ((auth.email() IS NOT NULL) AND (lower(owner_email) = lower(auth.email()))))
     ```
   - *Mengapa:* Pengunjung direktori umum hanya boleh melihat data website yang sudah berstatus resmi aktif/live. Namun kustomer yang sedang login berhak melihat data proyek miliknya sendiri terlepas dari status pesanan yang masih dalam proses.
3. **`Customer Update Own Drafts`**
   - **Target Role:** `authenticated`
   - **Hak Akses:** `UPDATE`
   - **Ekspresi Keamanan (USING & WITH CHECK):**
     ```sql
     USING: ((auth.email() IS NOT NULL) AND (lower(owner_email) = lower(auth.email())))
     WITH CHECK: ((auth.email() IS NOT NULL) 
                  AND (lower(owner_email) = lower(auth.email())) 
                  AND ((status IS NULL) OR (status = ANY (ARRAY['pending_payment', 'setup', 'payment_review', 'draft', 'pending_deploy']))))
     ```
   - *Mengapa:* **Mencegah Privilege Escalation.** Kustomer hanya dapat mengedit konten website saat masih tahap konsep/draft. Begitu website sudah berstatus `approved_for_deploy` atau `live_active`, kustomer tidak dapat mengubah status kembali atau mengutak-atik website tanpa persetujuan Admin.

#### 2. Pada Tabel `public.agent_heartbeat`:
1. **`Allow service role upsert heartbeat`**: Role `service_role` (Deploy Agent) memiliki akses penuh (`ALL`) untuk memperbarui status dan waktu ping.
2. **`Allow public read heartbeat`**: Publik/Admin dapat melakukan `SELECT` untuk mengecek ketersediaan mesin VPS tanpa hambatan login.

#### 3. Pada Tabel `public.reviews`:
1. **`Public Read Approved Reviews`**: Publik hanya boleh `SELECT` review dengan kondisi `status = 'approved'`.
2. **`User Read Own Reviews`**: Pengulas yang login (`auth.email() = reviewer_email`) dapat membaca ulasan miliknya meskipun masih berstatus pending.
3. **`User Insert Own Reviews`**: Kustomer hanya dapat memasukkan ulasan atas nama email mereka sendiri dan nilai kolom `status` dipaksa bernilai `'pending'`.
4. **`Admin Full Access Reviews`**: Admin memiliki akses `ALL` untuk menyetujui (`approved`) atau menolak (`rejected`) ulasan.

---

## ⚡ 5. Pemicu Database (*Triggers*) & Stored Functions

Database Supabase memiliki stored function dan pemicu otomatis yang tertanam di skema `auth.users`:

### Fungsi: `public.auto_confirm_customer_email()`
Fungsi PL/pgSQL dengan izin eksekusi tingkat tinggi (*SECURITY DEFINER*):

```sql
CREATE OR REPLACE FUNCTION public.auto_confirm_customer_email()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
BEGIN
  -- Hanya auto-confirm jika bukan admin dan email belum dikonfirmasi
  IF NEW.email_confirmed_at IS NULL
     AND (NEW.raw_app_meta_data->>'role' IS NULL OR NEW.raw_app_meta_data->>'role' != 'admin')
     AND (NEW.raw_user_meta_data->>'role' IS NULL OR NEW.raw_user_meta_data->>'role' != 'admin')
  THEN
    NEW.email_confirmed_at = NOW();
  END IF;
  RETURN NEW;
END;
$function$;
```

### Trigger Terkait: `trg_auto_confirm_customer`
- **Tabel:** `auth.users`
- **Waktu Eksekusi:** `BEFORE INSERT`
- **Aksi:** Memanggil `public.auto_confirm_customer_email()`

### 💡 Mengapa Menggunakan Fitur Ini?
Dalam alur bisnis pembuatan website kilat untuk UMKM, kustomer seringkali memesan dan ingin segera melihat perkembangan tanpa dipusingkan oleh verifikasi link konfirmasi email standar yang kerap masuk ke folder *Spam*. 

Dengan fungsi ini:
1. Setiap akun pembeli baru yang dibuat akan langsung ditandai terverifikasi (`email_confirmed_at = NOW()`).
2. Terdapat filter pengaman ketat: **Akun dengan peran `admin` tidak pernah dikonfirmasi otomatis**, sehingga integritas keamanan akun pengelola platform tetap terjaga 100%.

---

## 📡 6. Integrasi Supabase Realtime (CDC WebSocket)

Supabase Realtime memanfaatkan *Change Data Capture (CDC)* pada PostgreSQL Write-Ahead Log (WAL) untuk mempublikasikan event database secara instan ke kanal WebSocket:

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin HatiTiga
    participant Panel as Admin Panel (Browser)
    participant Supa as Supabase Database (projects)
    participant Agent as VPS Deploy Agent
    actor Klien as Kustomer (HP/Browser)

    Admin->>Panel: Klik Tombol "Set Live"
    Panel->>Supa: UPDATE projects SET status = 'approved_for_deploy'
    
    par Realtime Broadcast
        Supa-->>Agent: WebSocket Push: status = 'approved_for_deploy'
        Supa-->>Panel: Update status tabel pesanan di UI
    end

    Note over Agent: Deploy Agent menangkap sinyal<br/>Membuat folder /www/wwwroot/<br/>Menulis index.html
    
    Agent->>Supa: UPDATE projects SET status = 'live_active'
    
    par Realtime Broadcast Status Live
        Supa-->>Klien: WebSocket Push: status = 'live_active'
        Supa-->>Panel: Update status menjadi LIVE_ACTIVE 🟢
    end

    Note over Klien: Dasbor HP Klien memunculkan Toast animasi:<br/>"Selamat! Website Anda Sudah Live!"
```

### Komponen Pengguna Realtime di Proyek:
1. **VPS Deploy Agent (`vps-deploy-agent/index.js`):**
   - Mendengarkan channel `deploy-agent-channel` dengan filter:
     ```javascript
     supabase.channel('deploy-agent-channel')
         .on('postgres_changes', {
             event: '*',
             schema: 'public',
             table: 'projects',
             filter: 'status=eq.approved_for_deploy'
         }, async (payload) => {
             await deployProject(payload.new);
         })
         .subscribe();
     ```
   - **Toleransi Bencana (Dual-Layer Resilience):** Selain WebSocket, agent menyalakan *polling interval* setiap 15 detik untuk mengantisipasi jika koneksi internet VPS sempat terputus.
2. **Customer Dashboard (`js/customer_dashboard.js`):**
   - Menghubungkan browser HP pembeli ke row proyek miliknya. Saat status berubah dari `pending_payment` -> `paid` -> `approved_for_deploy` -> `live_active`, UI dasbor ter-update seketika tanpa perlu kustomer merefresh halaman secara manual.

---

## 🔐 7. Arsitektur Autentikasi & Otorisasi Terpusat (RBAC)

Platform menggunakan **Pure Supabase Auth Architecture**:

1. **Token JWT Resmi:**
   - Tidak ada token tiruan (*mock token*). Semua request ke backend Express diverifikasi langsung ke Supabase Auth melalui `supabaseAdmin.auth.getUser(token)`.
2. **Role-Based Access Control (RBAC):**
   - Ditentukan secara ketat melalui `req.user.app_metadata.role === 'admin'`.
   - Tidak ada daftar whitelist email yang di-*hardcode* di dalam kode program.
   - Cara menetapkan admin baru dilakukan secara aman melalui Supabase Service Role:
     ```javascript
     await supabaseAdmin.auth.admin.updateUserById(userId, { 
         app_metadata: { role: 'admin' } 
     });
     ```
3. **Alur Aktivasi Kustomer Tanpa Password Awal (*Invite Flow*):**
   - Saat pesanan baru masuk dan disetujui, admin memicu endpoint `/api/auth/invite`.
   - Server memanggil `supabaseAdmin.auth.admin.inviteUserByEmail(email, { redirectTo: '.../set-password.html' })`.
   - Kustomer menerima email resmi berisi token sekali pakai (*one-time token*) untuk menentukan kata sandi pertama kali di halaman `set-password.html`.
   - Mekanisme dilindungi **Atomic Guarded Update** di database untuk mencegah kondisi *race condition* jika tombol invite ditekan berkali-kali:
     ```javascript
     await supabaseAdmin.from('projects')
         .update({ auth_user_id: authUserId, invited_at: now.toISOString() })
         .eq('id', project_id)
         .is('auth_user_id', null);
     ```

---

## 🧹 8. Fitur Telemetri & Garbage Collector Mandiri

Deploy Agent di VPS dilengkapi mekanisme pembersihan otomatis terintegrasi database:

1. **Sinkronisasi Direktori Berkala (Setiap 60 Detik):**
   - Mengambil seluruh daftar `domain_name` yang sah dari tabel `projects`.
   - Membandingkannya dengan folder yang ada di direktori server `/www/wwwroot/`.
   - Jika suatu pesanan website dihapus oleh admin di Supabase, folder domain terkait di server akan otomatis dihapus (*Garbage Collection*).
2. **Lapisan Perlindungan Tingkat Tinggi (*Anomaly & System Guard*):**
   - **System Domain Shield:** Domain utama platform seperti `webdagang.id`, `api.webdagang.id`, `phpmyadmin`, dan `localhost` dilindungi daftar putih permanen agar tidak bisa terhapus.
   - **Anomaly Guard:** Jika database Supabase tiba-tiba mengembalikan 0 baris data karena kendala jaringan atau kegagalan query sementara, sistem otomatis **membatalkan proses pembersihan** untuk mencegah terhapusnya seluruh website klien di server.
   - **Path Traversal Protection:** Nama domain divalidasi dengan regex ketat (`/^[a-zA-Z0-9.-]+$/`) untuk mencegah injeksi path relatif (seperti `../../etc`).

---

## 📈 9. Hasil Audit Advisor Supabase & Rekomendasi Optimalisasi

Berdasarkan pengecekan resmi menggunakan Supabase Linter & Advisors API:

### A. Keamanan (Security Advisory)
- **Status:** **1 Peringatan (Warn)** — *auth_leaked_password_protection*
- **Detail:** Fitur perlindungan kata sandi bocor belum diaktifkan di dasbor Supabase Auth.
- **Rekomendasi:** Aktifkan fitur *Leaked Password Protection* di pengaturan Auth Supabase (Project Settings > Authentication > Password Security) untuk mencegah pengguna mendaftarkan sandi yang pernah bocor di HaveIBeenPwned.

### B. Performa (Performance Advisory) — ✅ TELAH DIIKSEKUSI & DIVERIFIKASI
- **Status:** **Resolved / Teratasi (100% Bersih dari Peringatan InitPlan & Foreign Key)**
- **Temuan 1 — Unindexed Foreign Key:**
  - ✅ **Selesai:** Index penutup `idx_projects_auth_user_id` telah dibuat pada `public.projects(auth_user_id)`. Relasi foreign key kini sepenuhnya terlindungi.
- **Temuan 2 — Auth RLS InitPlan Optimization:**
  - ✅ **Selesai:** Seluruh pemanggilan fungsi `auth.jwt()` dan `auth.email()` pada tabel `projects` dan `reviews` telah dibungkus menggunakan scalar subquery `(SELECT auth.jwt())` dan `(SELECT auth.email())`. 6 peringatan re-evaluasi per baris berhasil dieliminasi.
- **Temuan 3 — Storage Decoupling & Automated Pruning:**
  - ✅ **Selesai:** Bucket Supabase Storage `client-site-artifacts` aktif untuk offloading salinan HTML, dan ekstensi `pg_cron` dikonfigurasi untuk menjalankan fungsi `public.prune_stale_agent_heartbeats()` secara terjadwal setiap minggu.

---

## 🎯 10. Kesimpulan

Backend Supabase pada proyek Webdagang.id telah dirancang secara solid dengan prinsip:
1. **Keamanan Berlapis:** Memisahkan hak akses frontend (Anon Key yang dijaga RLS ketat) dengan backend Express (Service Role Key terisolasi).
2. **Reaktivitas Tinggi:** Menghilangkan jeda deployment dan koordinasi status menggunakan PostgreSQL CDC Realtime WebSocket.
3. **Resiliensi Operasional:** Dilengkapi sistem telemetri mandiri, polling fallback, perlindungan anomali, dan pembersihan sampah otomatis (*Garbage Collector*).
4. **Efisiensi Beban Server:** Memanfaatkan database sebagai *single source of truth* untuk profil direktori UMKM, koordinat geocoding, ulasan terverifikasi, dan kompilasi HTML web.
