# 🚢 Panduan Deployment & Arsitektur Kontainer: Podman vs Docker

Dokumen ini menjelaskan alasan migrasi HatiTiga ke **Podman (Rootless)**, perbandingan keamanan terhadap Docker, panduan perintah di Windows vs Linux, serta cara integrasi aman dengan direktori webserver **aaPanel (`/www/wwwroot`)**.

---

## 📌 Daftar Isi
1. [Perbandingan Perintah: Windows vs Linux](#1-perbandingan-perintah-windows-vs-linux)
2. [Kenapa Kita Migrasi ke Podman? (Podman vs Docker)](#2-kenapa-kita-migrasi-ke-podman-podman-vs-docker)
3. [Mengapa Podman Tidak Perlu Akses Root? (Keamanan Rootless)](#3-mengapa-podman-tidak-perlu-akses-root-keamanan-rootless)
4. [Mekanisme Akses Folder aaPanel (/www/wwwroot) Tanpa chmod 777](#4-mekanisme-akses-folder-aapanel-wwwwwwroot-tanpa-chmod-777)
5. [Arsitektur Integrasi dengan aaPanel & Nginx](#5-arsitektur-integrasi-dengan-aapanel--nginx)

---

## 1. Perbandingan Perintah: Windows vs Linux

### A. Di Lingkungan Windows (Laptop Pengembangan Lokal)
Pada Windows, kita menjalankan aplikasi secara langsung menggunakan Node.js (sangat cepat, tanpa overhead virtualisasi):

* **Menjalankan Backend API (Port 5000):**
  ```powershell
  node backend/index.js
  ```
* **Menjalankan Frontend Web (Port 3000):**
  ```powershell
  node serve_frontend.js
  ```
* **Mengecek Status Port:**
  ```powershell
  Get-NetTCPConnection -LocalPort 3000, 5000
  ```

---

### B. Di Lingkungan Linux (VPS aaPanel / Server Linux Mint)
Pada server VPS Linux, kita menggunakan **Podman** untuk menjalankan kontainer secara terisolasi dan mandiri:

* **Menjalankan Seluruh Service (Background / Daemon):**
  ```bash
  podman-compose -f docker-compose.prod.yml up -d --build
  # atau jika alias podman compose sudah aktif:
  podman compose -f docker-compose.prod.yml up -d
  ```
* **Melihat Kontainer yang Sedang Berjalan:**
  ```bash
  podman ps
  ```
* **Melihat Log Realtime Agen Deployer:**
  ```bash
  podman logs -f hatitiga_vps_agent
  ```
* **Melihat Log Realtime Backend API:**
  ```bash
  podman logs -f hatitiga_backend_api
  ```
* **Menghentikan Service:**
  ```bash
  podman-compose -f docker-compose.prod.yml down
  ```

---

## 2. Kenapa Kita Migrasi ke Podman? (Podman vs Docker)

| Aspek Keamanan & Kinerja | Docker Standar | Podman (Pilihan HatiTiga) |
|---|---|---|
| **Hak Akses Proses** | Wajib Root (`UID 0`) via daemon `dockerd` | **Rootless** (Dijalankan user biasa tanpa `sudo`) |
| **Titik Lemah Terpusat** | Ya, jika `dockerd` mati, semua kontainer mati | **Tidak ada daemon** (*daemonless* via Linux Kernel) |
| **Resiko Container Escape** | Fatal. Penyerang langsung menjadi `root` di host | Aman. Penyerang terkurung di level user biasa |
| **Resource CPU / RAM** | Lebih berat karena daemon selalu aktif | Lebih ringan dan hemat memori |
| **Sintaks Perintah** | `docker run`, `docker-compose` | 100% kompatibel: `podman run`, `podman-compose` |

---

## 3. Mengapa Podman Tidak Perlu Akses Root? (Keamanan Rootless)

### Konsep User Namespaces (Kernel Linux)
Podman memanfaatkan fitur modern dari Linux Kernel bernama **User Namespaces**:
1. Di dalam kontainer, proses aplikasi melihat dirinya seolah-olah adalah `root` (UID 0) sehingga bisa menginstal paket atau mengatur environment-nya sendiri.
2. Namun, dari sudut pandang sistem operasi VPS (host), proses tersebut sebenarnya **hanyalah user biasa tanpa privilese** (misal user `hatitiga` dengan UID 1000).
3. **Dampak Keamanan:** Jika sebuah kontainer dieksploitasi oleh penyerang (*container breakout*), penyerang **TIDAK BISA** mengubah file konfigurasi sistem, tidak bisa menyentuh kernel OS, dan tidak bisa merusak server VPS.

---

## 4. Mekanisme Akses Folder aaPanel (/www/wwwroot) Tanpa chmod 777

Di server aaPanel, folder `/www/wwwroot` dikelola oleh Nginx (biasanya user `www:www`). Seringkali pengembang melakukan kesalahan fatal dengan menjalankan `chmod -R 777 /www/wwwroot` agar kontainer bisa menulis file. **Ini adalah lubang keamanan besar.**

### Solusi Aman Podman: Flag Volume `:U`
Di dalam file konfigurasi [`docker-compose.yml`](../docker-compose.yml):

```yaml
services:
  vps-deploy-agent:
    volumes:
      # Flag :U secara otomatis menyesuaikan kepemilikan UID/GID di dalam namespace
      - /www/wwwroot:/www/wwwroot:U
```

### Cara Kerja Flag `:U`:
* Flag `:U` (User Namespace Chown) menginstruksikan Podman untuk memetakan UID di dalam kontainer dengan UID direktori host secara dinamis di level filesystem namespace.
* Agen `vps-deploy-agent` dapat langsung membuat subdirektori `/www/wwwroot/<nama-domain>/` dan menulis `index.html` template pesanan klien **tanpa memerlukan perintah sudo dan tanpa perlu membuka izin folder ke publik (777)**.

---

## 5. Arsitektur Integrasi dengan aaPanel & Nginx

Sistem HatiTiga menggabungkan keunggulan **aaPanel** dan **Podman**:

```
[ Klien / Pengunjung ]
          │
          ▼
┌─────────────────────────────────────────────────────────┐
│ Host Server VPS (Linux)                                  │
│                                                         │
│   ┌───────────────────────────────────────────────┐     │
│   │ aaPanel Engine                                │     │
│   │ • Nginx Web Server (Port 80 & 443)            │     │
│   │ • Let's Encrypt SSL Otomatis                  │     │
│   │ • Membaca file dari: /www/wwwroot/{domain}/   │     │
│   └───────────────────────▲───────────────────────┘     │
│                           │ (Tulis file instan)         │
│   ┌───────────────────────┴───────────────────────┐     │
│   │ Podman Container (Rootless)                   │     │
│   │ • vps-deploy-agent (Mendengarkan Supabase)    │     │
│   │ • Volume Mount: /www/wwwroot:/www/wwwroot:U   │     │
│   └───────────────────────▲───────────────────────┘     │
└───────────────────────────┼─────────────────────────────┘
                            │ (WebSocket Event)
                [ Supabase Cloud Database ]
```

1. **aaPanel Mengelola Web Serving:** Nginx bawaan aaPanel menangani trafik publik, sertifikat SSL Let's Encrypt gratis, dan keamanan jaringan.
2. **Podman Mengelola Otomasi Agen:** Agen `vps-deploy-agent` berjalan senyap di dalam Podman mendengarkan event dari Supabase.
3. **Sinergi Instan:** Saat status pesanan berubah menjadi `approved_for_deploy`, agen langsung memproduksi file website ke folder `/www/wwwroot/<domain>`. Nginx aaPanel langsung menyajikan website tersebut ke seluruh dunia dalam hitungan detik!
