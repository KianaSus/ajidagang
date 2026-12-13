# 📋 Manual Legal Checklist — HatiTiga webdagang.id

> **PENTING**: Checklist ini berisi langkah-langkah administratif/hukum yang harus dikerjakan MANUAL di luar codebase. Tidak ada nomor registrasi palsu yang boleh diisi sebelum proses resmi selesai.

---

## 1. Nomor Induk Berusaha (NIB) via OSS

| Item | Detail |
|------|--------|
| **Apa itu** | NIB adalah identitas pelaku usaha yang diterbitkan melalui sistem OSS (Online Single Submission). Wajib untuk semua usaha di Indonesia. |
| **Link Resmi** | 🔗 [https://oss.go.id](https://oss.go.id) |
| **Estimasi Waktu** | 1–3 hari kerja (online, bisa langsung jadi jika data lengkap) |
| **Biaya** | **Gratis** |

### Dokumen yang Dibutuhkan:
- [ ] KTP pemilik usaha (scan/foto jelas)
- [ ] NPWP pribadi atau badan (lihat Checklist #3 jika belum punya)
- [ ] Alamat usaha (harus sama dengan yang ditampilkan di website)
- [ ] Email aktif untuk verifikasi
- [ ] Nomor telepon aktif

### Langkah:
1. Buka [oss.go.id](https://oss.go.id) → klik **"Masuk"**
2. Login menggunakan akun OSS (atau buat baru via **halooss.go.id** jika belum punya)
3. Pilih **"Perizinan Berusaha"** → **"Permohonan Baru"**
4. Isi data usaha:
   - Nama usaha: **HatiTiga** (atau nama badan usaha resmi Anda)
   - Jenis usaha: **Jasa Teknologi Informasi / Pembuatan Website**
   - KBLI: **62012** (Aktivitas Konsultasi Komputer dan Manajemen Fasilitas Komputer) atau **63122** (Portal Web dan/atau Platform Digital)
5. Upload dokumen yang diminta
6. Submit dan tunggu NIB terbit

### Setelah Mendapat NIB:
- [ ] Isi `HATITIGA_CONFIG.legal.nib` di file `js/site_config.js`
- [ ] Badge NIB akan otomatis muncul di footer trust section

---

## 2. Pendaftaran PSE (Penyelenggara Sistem Elektronik) Lingkup Privat

| Item | Detail |
|------|--------|
| **Apa itu** | Setiap platform digital yang beroperasi di Indonesia wajib terdaftar sebagai PSE di Kominfo. Tanpa registrasi PSE, website bisa diblokir. |
| **Link Resmi** | 🔗 [https://pse.kominfo.go.id](https://pse.kominfo.go.id) |
| **Prasyarat** | Sudah punya NIB (Checklist #1 harus selesai dulu) |
| **Estimasi Waktu** | 1–7 hari kerja |
| **Biaya** | **Gratis** |

### Dokumen yang Dibutuhkan:
- [ ] NIB yang sudah terbit (dari OSS)
- [ ] Nama domain yang akan didaftarkan: **webdagang.id**
- [ ] Deskripsi layanan (contoh: "Platform pembuatan website profesional untuk UMKM dan eksportir Indonesia")
- [ ] Alamat email penanggung jawab
- [ ] Nama penanggung jawab teknis

### Langkah:
1. Buka [pse.kominfo.go.id](https://pse.kominfo.go.id)
2. Klik **"Daftar PSE Lingkup Privat"**
3. Login/buat akun
4. Isi formulir pendaftaran:
   - Jenis PSE: **Lingkup Privat**
   - Nama SE: **HatiTiga / webdagang.id**
   - URL: **https://webdagang.id**
   - Sektor: **Perdagangan / E-commerce**
   - Apakah memproses data pribadi: **Ya**
5. Unggah NIB
6. Submit dan tunggu tanda daftar PSE

### Setelah Mendapat Tanda Daftar PSE:
- [ ] Isi `HATITIGA_CONFIG.legal.pse` di file `js/site_config.js`
- [ ] Badge PSE akan otomatis muncul di footer trust section
- [ ] Simpan salinan Tanda Daftar PSE di arsip perusahaan

---

## 3. NPWP (Nomor Pokok Wajib Pajak)

| Item | Detail |
|------|--------|
| **Apa itu** | Identitas wajib pajak. Diperlukan untuk pendaftaran NIB dan keperluan bisnis lainnya. |
| **Link Resmi** | 🔗 [https://ereg.pajak.go.id](https://ereg.pajak.go.id) (pribadi) atau kantor pajak terdekat (badan) |
| **Estimasi Waktu** | 1 hari (online) atau langsung jadi (offline) |
| **Biaya** | **Gratis** |

### Jika Usaha Perorangan:
- [ ] Daftar NPWP pribadi di [ereg.pajak.go.id](https://ereg.pajak.go.id)
- [ ] Dokumen: KTP, email aktif

### Jika Badan Usaha (PT/CV):
- [ ] Daftar ke kantor pajak terdekat
- [ ] Dokumen: Akta pendirian, SK Kemenkumham, KTP pengurus, NPWP pribadi pengurus

### Setelah Mendapat NPWP:
- [ ] Isi `HATITIGA_CONFIG.legal.npwp` di file `js/site_config.js` (opsional, tidak ditampilkan di footer publik)

---

## 4. Rekening Bisnis

| Item | Detail |
|------|--------|
| **Mengapa Penting** | Diperlukan untuk menerima pembayaran pelanggan dan integrasi payment gateway (Xendit/Midtrans) |
| **Estimasi Waktu** | 1–3 hari kerja |

### Langkah:
- [ ] Buka rekening bisnis di bank pilihan (BCA, BRI, Mandiri, dll.)
- [ ] Dokumen: KTP, NPWP, NIB (jika sudah ada), Akta pendirian (jika badan usaha)
- [ ] Update nomor rekening di halaman checkout (`order_engine.js` Step 5 — baris bank transfer)

---

## 5. Email Domain Bisnis (@webdagang.id)

| Item | Detail |
|------|--------|
| **Mengapa Penting** | Email dengan domain sendiri meningkatkan kredibilitas (misal: halo@webdagang.id vs gmail.com) |
| **Provider** | Google Workspace, Zoho Mail (gratis), atau provider hosting domain |

### Langkah:
- [ ] Setup MX records di DNS domain webdagang.id
- [ ] Buat minimal email:
  - `halo@webdagang.id` — kontak umum
  - `privasi@webdagang.id` — pengaduan data pribadi (tercantum di Kebijakan Privasi)
  - `admin@webdagang.id` — internal
- [ ] Update `HATITIGA_CONFIG.company.email` di `js/site_config.js`

---

## 6. Integrasi Payment Gateway (Xendit/Midtrans)

| Item | Detail |
|------|--------|
| **Mengapa Penting** | Pembayaran otomatis lebih profesional daripada transfer manual |
| **Link Xendit** | 🔗 [https://dashboard.xendit.co/register](https://dashboard.xendit.co/register) |
| **Link Midtrans** | 🔗 [https://dashboard.midtrans.com/register](https://dashboard.midtrans.com/register) |
| **Prasyarat** | NIB, NPWP, rekening bisnis |

### Langkah:
- [ ] Daftar akun merchant di Xendit atau Midtrans
- [ ] Upload dokumen verifikasi (NIB, NPWP, KTP)
- [ ] Dapatkan API key (Server Key + Client Key)
- [ ] Integrasikan ke backend (endpoint baru untuk create payment link)
- [ ] Ganti flow manual bank transfer ke payment link otomatis

---

## Timeline yang Disarankan

| Minggu | Tugas |
|--------|-------|
| **Minggu 1** | Urus NPWP (jika belum punya) + Daftar NIB di OSS |
| **Minggu 2** | Daftar PSE Kominfo (butuh NIB) + Setup email domain |
| **Minggu 3** | Buka rekening bisnis + Daftar payment gateway |
| **Minggu 4** | Isi semua konfigurasi di `site_config.js` + Go-live badge trust |

---

> ⚠️ **PENGINGAT**: JANGAN isi nomor NIB, PSE, atau NPWP di `site_config.js` sampai benar-benar mendapatkan nomor resmi. Footer trust section sudah dirancang untuk menyembunyikan badge yang belum terisi secara otomatis.
