# HatiTiga VPS Autonomous Deploy Agent

> **Background Service & Automated Provisioning Engine untuk Server VPS Linux (Linux Mint / Ubuntu / Debian / aaPanel).**

[![Node.js Runtime](https://img.shields.io/badge/Runtime-Node.js%20v20%2B-green.svg?style=flat-square&logo=node.js)](#)
[![Database Client](https://img.shields.io/badge/Client-Supabase%20Realtime%20%2B%20Storage-3ECF8E.svg?style=flat-square&logo=supabase)](#)
[![Web Server](https://img.shields.io/badge/Web%20Server-Nginx%20%2B%20aaPanel-009639.svg?style=flat-square&logo=nginx)](#)
[![Process Manager](https://img.shields.io/badge/Process-PM2%20Daemon-2B037A.svg?style=flat-square&logo=pm2)](#)

Modul ini bertindak sebagai **layanan provisioning otomatis (Autonomous Deployer)** pada server VPS. Tugas utamanya adalah:
1. Mendengarkan event deploy secara real-time dari Supabase saat pesanan disetujui admin.
2. Mengunduh arsip master HTML dari Supabase Storage privat (`client-site-artifacts`).
3. Mendaftarkan *virtual host* baru ke web server aaPanel/Nginx via API internal.
4. Menulis file statis website klien ke direktori fisik `/www/wwwroot/{domain}`.
5. Memperbarui status pesanan menjadi `live_active` di database.
6. Mengirim status kesehatan server (*health check*) secara berkala ke Admin Console.

---

## 0.0 Alur Kerja Deploy Otomatis (End-to-End)

```mermaid
sequenceDiagram
    autonumber
    participant CloudDB as Supabase Database (public.projects)
    participant Storage as Supabase Storage (client-site-artifacts)
    participant Agent as Deploy Agent (Node.js Service)
    participant Panel as aaPanel API (:8888)
    participant FS as Local File System (/www/wwwroot)
    participant Monitor as Health Check Table (agent_heartbeat)

    Agent->>Monitor: Ping status berkala setiap 30 detik (Status: ONLINE)
    Note over CloudDB,Agent: Admin menyetujui pesanan (status: approved_for_deploy)
    CloudDB-->>Agent: Realtime WebSocket Trigger (Channel: deploy-agent-channel)
    
    alt Jika Storage Artifact Path Tersedia
        Agent->>Storage: Download file index.html dari Storage
    else Fallback ke Database
        Agent->>CloudDB: Ambil project.custom_html dari database
    end
    
    Agent->>Panel: POST /site?action=AddSite (MD5 Auth Token)
    Agent->>FS: Buat folder /www/wwwroot/{domain} & tulis index.html
    Agent->>CloudDB: UPDATE projects SET status = 'live_active'
    Note over Agent,CloudDB: Website resmi aktif dan dapat diakses publik
```

---

## 1.0 Fitur & Keandalan Sistem

### 1.1 Dual-Trigger Deployment (Realtime + Fallback Polling)
* **Realtime Listener:** Memanfaatkan WebSocket Supabase untuk mendeteksi perubahan status proyek menjadi `approved_for_deploy` secara instan tanpa jeda.
* **Fallback Polling (15 Detik):** Pengecekan berkala ke database setiap 15 detik untuk menjamin tidak ada pesanan tertinggal jika koneksi WebSocket sempat terputus.

### 1.2 Integrasi Cloud Storage (`client-site-artifacts`)
* File HTML klien diunduh langsung dari Supabase Storage privat. Hal ini menghemat beban transfer database SQL dan memastikan versi yang dideploy adalah revisi HTML termutakhir dari editor visual.

### 1.3 Integrasi API aaPanel (Otomasi vHost)
* Menghubungi endpoint internal aaPanel (`http://127.0.0.1:8888/site?action=AddSite`) menggunakan token autentikasi dinamis berbasis MD5 timestamp:
  $$\text{token} = \text{MD5}(\text{timestamp} + \text{MD5}(\text{API\_KEY}))$$
* Otomatis mengonfigurasi virtual host statis (*Pure HTML*) dan memetakan direktori webroot.

### 1.4 Concurrency Lock (Anti-Duplikasi)
* Menggunakan antrean memori internal (`activeDeploys = new Set()`) untuk memastikan sebuah domain tidak diproses lebih dari satu kali secara bersamaan saat ada event ganda.

### 1.5 Proteksi Path Traversal & Command Injection
* Format nama domain divalidasi ketat menggunakan pola regex:
  ```javascript
  const domainRegex = /^[a-zA-Z0-9.-]+$/;
  ```
* Upaya manipulasi jalur folder (`../`, `/etc/passwd`) atau karakter shell dibatalkan dan status proyek ditandai sebagai `error_invalid_domain`.

### 1.6 Health Check Telemetry (Monitoring Status Server)
* Agent mengirimkan data status (OS, uptime, status `ONLINE`) ke tabel `public.agent_heartbeat` setiap 30 detik.
* Status ini dibaca oleh Admin Panel (`admin_panel.html`) untuk menampilkan indikator ketersediaan VPS:
  * `VPS: ONLINE` (Terkoneksi normal)
  * `VPS: STANDBY` (Service terhenti atau koneksi terputus)

### 1.7 Sinkronisasi & Pembersihan Direktori (Auto-Cleanup)
* Menyelaraskan folder di `/www/wwwroot` dengan database setiap 60 detik. Folder domain yang sudah tidak terdaftar di database akan dibersihkan secara otomatis.
* **Anomaly Guard:** Jika database mengembalikan 0 proyek (misalnya akibat gangguan koneksi database), proses pembersihan otomatis dibatalkan agar tidak menghapus folder aktif.
* **Protected System Domains:** Domain sistem dan platform (`webdagang.id`, `api.webdagang.id`, `default`, `phpmyadmin`, `localhost`, dll) diproteksi secara permanen dan tidak akan pernah dihapus.

---

## 2.0 Konfigurasi Environment (`.env`)

Buat file `.env` di dalam folder `vps-deploy-agent`:

```env
# 1. Kredensial Supabase (Wajib Service Role Key agar agent memiliki hak update status & akses storage)
SUPABASE_URL="https://[PROJECT-ID].supabase.co"
SUPABASE_KEY="eyJh...[SERVICE-ROLE-KEY]"

# 2. Direktori Root Web Server pada Host Linux / aaPanel
AAPANEL_WWWROOT="/www/wwwroot"

# 3. Kredensial API aaPanel (Opsional)
# Pastikan IP 127.0.0.1 sudah dimasukkan ke whitelist: aaPanel -> Settings -> API
AAPANEL_API_URL="http://127.0.0.1:8888"
AAPANEL_API_KEY="[AAPANEL_SECRET_API_KEY]"
```

> **Catatan Keamanan:** Gunakan **Service Role Key**, bukan Anon Key. Service Role Key diperlukan untuk melewati kebijakan Row-Level Security (RLS) saat memperbarui status pesanan dan mengunduh artefak storage privat.

---

## 3.0 Panduan Eksekusi & Manajemen Proses

### Opsi A: Menggunakan PM2 (Rekomendasi Produksi)
Jalankan service deploy agent melalui PM2 dari root repositori proyek:

```bash
# Menjalankan deploy agent
pm2 start ecosystem.config.cjs --only hatitiga-deploy-agent

# Memeriksa status dan log service
pm2 status
pm2 logs hatitiga-deploy-agent
```

### Opsi B: Menjalankan Secara Standalone (Pengujian / Manual)
```bash
cd vps-deploy-agent
npm install
npm start
```

Output log saat berhasil dijalankan:
```text
=============================================
 HatiTiga Deploy Agent (VPS) Sedang Berjalan
=============================================
 Menunggu perintah deploy dari Supabase...
 Target Direktori: /www/wwwroot

[INFO] Supabase Realtime Listener aktif untuk event deploy
[INFO] Fallback Database Polling aktif (interval: 15s)
[INFO] Auto-Cleanup & Folder Sync aktif (interval: 60s)
[INFO] Health Check Daemon aktif (ping status ke Supabase setiap 30s)
```

---

## 4.0 Prosedur Backup Otomatis Webroot (Cron Job)

Tersedia skrip pencadangan otomatis di `scripts/backup_sites.sh` untuk mencadangkan seluruh folder webroot klien:

1. Berikan izin eksekusi pada skrip backup:
   ```bash
   chmod +x scripts/backup_sites.sh
   ```
2. Daftarkan skrip ke cron job server:
   ```bash
   crontab -e
   ```
   Tambahkan baris berikut agar dijalankan setiap pukul 02:00 WIB:
   ```bash
   0 2 * * * /bin/bash /path/to/vps-deploy-agent/scripts/backup_sites.sh >> /var/log/site_backups.log 2>&1
   ```
Skrip ini akan mengompresi direktori `/www/wwwroot` ke `/backup/sites/sites_backup_YYYY-MM-DD_HHMMSS.tar.gz` dan secara otomatis merotasi cadangan dengan retensi 3 hari.

---

## 5.0 Panduan Pemecahan Masalah (Troubleshooting)

| Gejala Masalah | Kemungkinan Penyebab | Langkah Solusi |
| :--- | :--- | :--- |
| `IP is not allowed` pada log aaPanel | IP `127.0.0.1` belum di-whitelist di aaPanel | Buka aaPanel -> **Settings** -> **API** -> Tambahkan `127.0.0.1` ke kolom **IP Whitelist** -> Simpan. |
| `FATAL ERROR: SUPABASE_KEY tidak ditemukan` | File `.env` belum dibuat atau format salah | Pastikan file `.env` berada di folder `vps-deploy-agent` dan nilai `SUPABASE_KEY` sudah terisi. |
| `Permission denied` saat menulis webroot | User Linux tidak memiliki hak akses tulis ke folder target | Jalankan perintah penyesuaian hak milik: `sudo chown -R $USER:$USER /www/wwwroot`. |
| Status di Admin Panel `VPS: STANDBY` | Service agent mati atau koneksi ke Supabase terputus | Periksa status service via `pm2 status hatitiga-deploy-agent`. Periksa log dengan `pm2 logs`. |
| `Gagal unduh dari Storage` saat deploy | Bucket belum ada atau permissions belum diset | Pastikan bucket `client-site-artifacts` sudah dibuat di Supabase Storage melalui migrasi `004_storage_indexes_retention.sql`. |

---

*Dokumentasi Resmi HatiTiga VPS Infrastructure — Pembaruan Terakhir: September 2026.*
