# 🚀 Runbook Deploy Hotfix Keamanan Nginx (Webdagang.id)

Dokumen ini adalah panduan operasional mandiri bagi Administrator / Developer untuk men-deploy pembaruan `nginx.conf` ke server VPS produksi.

> [!IMPORTANT]
> **Prinsip Utama:**
> Hanya file `nginx.conf` yang dideploy ke VPS. **JANGAN melakukan `git checkout` branch di server VPS** untuk menghindari risiko konflik atau perubahan file di luar konfigurasi web server.

---

## 📌 Urutan Eksekusi di VPS

### Langkah 1: Deteksi Nama Container Nginx Frontend Sebenarnya
Jangan mengasumsikan nama container. Periksa container yang sedang mengikat port 3000 atau menggunakan image `nginx:alpine`:

```bash
# Periksa container yang sedang aktif
podman ps --format "table {{.ID}}\t{{.Names}}\t{{.Image}}\t{{.Ports}}"
# Atau jika menggunakan Docker:
# docker ps --format "table {{.ID}}\t{{.Names}}\t{{.Image}}\t{{.Ports}}"
```

Catat nama container yang muncul (misalnya: `hatitiga_frontend_web` atau `frontend-web`).  
Simpan variabel di sesi shell Anda:
```bash
FRONTEND_CONTAINER="<NAMA_CONTAINER_DARI_OUTPUT_DI_ATAS>"
REPO_DIR="/path/ke/HatiTigaWeb_Mac_Catalina"
DOMAIN="webdagang.id" # Sesuaikan jika menggunakan domain lain
```

---

### Langkah 2: Pengecekan BASELINE Sebelum Perubahan
Jalankan pengujian baseline untuk merekam kondisi awal sebelum hotfix diaplikasikan:

```bash
echo "=== BASELINE LOKAL (Port 3000) ==="
curl -s -o /dev/null -w "/index.html (Kontrol)  : %{http_code} (%{size_download} byte)\n" http://localhost:3000/index.html
curl -s -o /dev/null -w "/backend/.env          : %{http_code} (%{size_download} byte)\n" http://localhost:3000/backend/.env
curl -s -o /dev/null -w "/vps-deploy-agent/.env : %{http_code} (%{size_download} byte)\n" http://localhost:3000/vps-deploy-agent/.env
curl -s -o /dev/null -w "/.git/config           : %{http_code} (%{size_download} byte)\n" http://localhost:3000/.git/config
curl -s -o /dev/null -w "/fix_rls_projects.sql  : %{http_code} (%{size_download} byte)\n" http://localhost:3000/fix_rls_projects.sql

echo "=== BASELINE PUBLIK (HTTPS Domain) ==="
curl -sI -o /dev/null -w "/index.html (Kontrol)  : %{http_code}\n" "https://$DOMAIN/index.html"
curl -sI -o /dev/null -w "/backend/.env          : %{http_code}\n" "https://$DOMAIN/backend/.env"
curl -sI -o /dev/null -w "/.git/config           : %{http_code}\n" "https://$DOMAIN/.git/config"
curl -sI -o /dev/null -w "/fix_rls_projects.sql  : %{http_code}\n" "https://$DOMAIN/fix_rls_projects.sql"
```

**Cara membaca hasil baseline:**
- `200` dengan ukuran **SAMA PERSIS** dengan `index.html`: Merupakan fallback SPA (isi yang terkirim adalah landing page, aman).
- `200` dengan ukuran **BERBEDA** dari `index.html`: File asli **TERPAPAR DAN TERUNDUH BEBAS** (segera lanjutkan hotfix).
- `404` atau `403`: File sudah terblokir aman.

---

### Langkah 3: Uji Sintaks `nginx.conf` Baru di Container Sementara
Sebelum menimpa file di server, pastikan sintaks konfigurasi baru valid di container Alpine:

```bash
# Simpan nginx.conf baru ke file staging sementara, misal: ~/nginx.conf.baru
# Lalu uji dengan container ephemeral:
podman run --rm -v ~/nginx.conf.baru:/etc/nginx/conf.d/default.conf:ro nginx:alpine nginx -t
# Atau jika menggunakan Docker:
# docker run --rm -v ~/nginx.conf.baru:/etc/nginx/conf.d/default.conf:ro nginx:alpine nginx -t
```
*Pastikan output: `syntax is ok` dan `test is successful`.*

---

### Langkah 4: Backup `nginx.conf` Lama KE LUAR Folder Proyek
**JANGAN** membuat backup di dalam folder web atau repo. Simpan di direktori home user:

```bash
mkdir -p ~/backup
cp "$REPO_DIR/nginx.conf" ~/backup/nginx.conf.$(date +%Y%m%d_%H%M%S)

# Verifikasi file backup tersimpan
ls -la ~/backup/nginx.conf.*
```

---

### Langkah 5: Timpa di Tempat (`cat >` atau `cp`)
> [!WARNING]
> Gunakan `cp` atau `cat >`. **JANGAN gunakan `mv` atau editor nano/vim yang membuat inode baru**, karena bind mount kontainer Linux yang sedang aktif akan tetap membaca inode file lama yang sudah terhapus jika di-`mv`.

```bash
cp ~/nginx.conf.baru "$REPO_DIR/nginx.conf"
```

---

### Langkah 6: Validasi Runtime, Reload, dan Cek Konfigurasi Aktif
```bash
# 1. Uji sintaks langsung di dalam container yang aktif
podman exec -it "$FRONTEND_CONTAINER" nginx -t

# 2. Reload Nginx tanpa downtime
podman exec -it "$FRONTEND_CONTAINER" nginx -s reload

# 3. Verifikasi direktif aktif di runtime memori container
podman exec -it "$FRONTEND_CONTAINER" nginx -T | grep -E "location \^~|location ~" -A 2
podman exec -it "$FRONTEND_CONTAINER" nginx -T | grep well-known
```

---

### Langkah 7: Verifikasi Ulang Curl Pasca-Deploy
```bash
echo "=== VERIFIKASI PASCA-DEPLOY (Lokal Port 3000) ==="
curl -s -o /dev/null -w "/backend/.env          : %{http_code} (%{size_download} byte)\n" http://localhost:3000/backend/.env
curl -s -o /dev/null -w "/vps-deploy-agent/.env : %{http_code} (%{size_download} byte)\n" http://localhost:3000/vps-deploy-agent/.env
curl -s -o /dev/null -w "/.git/config           : %{http_code} (%{size_download} byte)\n" http://localhost:3000/.git/config
curl -s -o /dev/null -w "/.gitignore            : %{http_code} (%{size_download} byte)\n" http://localhost:3000/.gitignore
curl -s -o /dev/null -w "/fix_rls_projects.sql  : %{http_code} (%{size_download} byte)\n" http://localhost:3000/fix_rls_projects.sql
curl -s -o /dev/null -w "/README.md             : %{http_code} (%{size_download} byte)\n" http://localhost:3000/README.md
curl -s -o /dev/null -w "/serve_frontend.js     : %{http_code} (%{size_download} byte)\n" http://localhost:3000/serve_frontend.js
curl -s -o /dev/null -w "/index.html (Kontrol)  : %{http_code} (%{size_download} byte)\n" http://localhost:3000/index.html
curl -s -o /dev/null -w "/thumbnails/lokal-onlineshop.jpg : %{http_code} (%{size_download} byte)\n" http://localhost:3000/thumbnails/lokal-onlineshop.jpg

echo "=== VERIFIKASI PASCA-DEPLOY (Domain Publik HTTPS) ==="
curl -sI -o /dev/null -w "/backend/.env          : %{http_code}\n" "https://$DOMAIN/backend/.env"
curl -sI -o /dev/null -w "/.git/config           : %{http_code}\n" "https://$DOMAIN/.git/config"
curl -sI -o /dev/null -w "/fix_rls_projects.sql  : %{http_code}\n" "https://$DOMAIN/fix_rls_projects.sql"
curl -sI -o /dev/null -w "/index.html (Kontrol)  : %{http_code}\n" "https://$DOMAIN/index.html"
```

**Target Validasi Lulus:**
- Seluruh path sensitif (`/backend/.env`, `/.git/config`, `*.sql`, `serve_frontend.js`): **WAJIB 404**.
- Path aset publik (`/index.html`, `/thumbnails/...`): **WAJIB 200**.

---

### Langkah 8: Prosedur Rollback Instan (Jika Terjadi Kendala)
Jika terjadi anomali atau website tidak dapat diakses:

```bash
LATEST_BACKUP=$(ls -t ~/backup/nginx.conf.* | head -n1)
cp "$LATEST_BACKUP" "$REPO_DIR/nginx.conf"
podman exec -it "$FRONTEND_CONTAINER" nginx -s reload
echo "Rollback berhasil dieksekusi menggunakan cadangan: $LATEST_BACKUP"
```

---

### Langkah 9: Pemeriksaan Access Log Historis di VPS
Periksa apakah ada IP asing yang pernah mencoba mengakses file rahasia di log web server aaPanel:

```bash
# Ganti <domain> dengan nama domain web Anda di /www/wwwlogs/
grep -E "\.env|\.git/|\.sql" /www/wwwlogs/${DOMAIN}.log | awk '{print $1,$4,$7,$9,$10}'
```
> [!NOTE]
> File log yang sudah dirotasi hanya mencakup periode terbaru. Ketiadaan baris log di log aktif saat ini tidak menjamin file tersebut tidak pernah diakses di masa lalu jika server sudah berjalan lama.

---

### Langkah 10: Tindakan Rotasi Kredensial Jika Terindikasi Bocor
Jika pada Langkah 2 atau Langkah 9 ditemukan akses dengan status HTTP `200` dan ukuran **bukan ukuran `index.html`**, anggap seluruh secret telah terkompromi dan lakukan rotasi segera dengan urutan prioritas:

1. **Prioritas 1 (Kritis - Akses Data Penuh):**
   - `SUPABASE_SERVICE_ROLE_KEY` (Rotasi di Supabase Dashboard > Project Settings > API).
   - `AAPANEL_API_KEY` (Reset di aaPanel Settings > API).
   - `JWT_SECRET` (Ubah di `.env` dan restart backend).
   - Password database PostgreSQL pada `DATABASE_URL`.
2. **Prioritas 2 (Transaksi Finansial & Payment Gateway):**
   - `MIDTRANS_SERVER_KEY` & `MIDTRANS_CLIENT_KEY` (Rotasi di Midtrans Dashboard).
   - `XENDIT_SECRET_KEY` & `XENDIT_WEBHOOK_TOKEN` (Rotasi di Xendit Dashboard).
3. **Prioritas 3 (Layanan Pendukung):**
   - `RESEND_API_KEY` (Rotasi di Dashboard Resend).
   - `B2_APP_KEY` (Rotasi di Backblaze B2 Console).
   - `RAJAONGKIR_API_KEY` (Rotasi di Dashboard RajaOngkir).
4. **Token Mapbox (`pk.`):**
   - Token berawalan `pk.` memang bersifat publik di sisi klien (client-side). Segera buka [Mapbox Account Dashboard](https://account.mapbox.com/) dan pasang URL restriction / domain whitelist hanya untuk `webdagang.id` dan `*.webdagang.id` agar kuota tidak disalahgunakan domain lain.
