# Runbook Operasional: Transfer Manual Kode Unik & Webhook Mutasi Moota

## 1. Variabel Environment Wajib (`backend/.env`)

Pastikan variabel berikut terkonfigurasi sebelum mengaktifkan jalur transfer manual di server produksi:

```env
# Daftar rekening tujuan resmi (JSON array)
BANK_TRANSFER_ACCOUNTS='[{"bank":"BCA","number":"1234567890","holder":"PT HATITIGA WEB SOLUTIONS"}]'

# Batas waktu transfer & rentang potongan kode unik
MANUAL_TRANSFER_DEADLINE_HOURS=48
UNIQUE_CODE_MAX=499

# Bucket Backblaze B2 khusus bukti transfer (WAJIB diset Private di console Backblaze B2)
B2_PROOF_BUCKET="webdagang-proofs"

# Webhook Moota (kosong = endpoint /api/webhooks/moota fail-closed 503)
MOOTA_WEBHOOK_SECRET="<string acak panjang minimal 32 karakter>"
MOOTA_SIGNATURE_HEADER="signature"
```

> **Checklist Kritis sebelum Go-Live:**
> 1. Verifikasi di Backblaze B2 Console bahwa bucket `B2_PROOF_BUCKET` bertipe **Private** (bukan All Public), karena panel admin mengambil gambar lewat proxy terotentikasi `GET /api/orders/admin/:id/proof`.
> 2. Cocokkan nama header HMAC dan struktur payload Moota dengan dokumentasi resmi di `https://app.moota.co/docs` (default adapter mendukung array mutasi, objek `{ mutations: [...] }`, atau objek `{ data: [...] }`, dengan HMAC-SHA256 hex atas raw request body).
> 3. Terapkan `backend/migrations/014_manual_transfer_reconciliation.sql` ke database Supabase sebelum mendeploy backend baru.

---

## 2. Pengaturan Webhook di Dashboard Moota

1. Masuk ke dashboard Moota -> **Integrasi -> Webhook**.
2. Daftarkan URL endpoint produksi:
   `https://api.webdagang.id/api/webhooks/moota`
3. Isi **Secret Token** dengan nilai yang persis sama dengan `MOOTA_WEBHOOK_SECRET` di `backend/.env`.
4. Pilih rekening bank tujuan penerimaan pembayaran Webdagang saja agar mutasi pribadi lain tidak membanjiri antrean.
5. Gunakan metode **Push / Webhook** untuk event mutasi masuk (`CR`).

---

## 3. Rotasi Secret Token

Untuk merotasi `MOOTA_WEBHOOK_SECRET`:
1. Buat secret baru (`openssl rand -hex 32`).
2. Perbarui `MOOTA_WEBHOOK_SECRET` di dashboard Moota dan `.env` server pada jendela waktu yang sama.
3. Restart proses backend (`pm2 restart webdagang-api` atau container backend).
4. Pantau `admin_panel.html` -> tab **Mutasi Belum Cocok** atau log backend apabila ada mutasi yang perlu dipicu ulang dari dashboard Moota (tombol Resend Webhook).

---

## 4. Menangani Pengecualian di Admin Panel

- **Pembeli membulatkan nominal / salah ketik 3 digit akhir:**
  Mutasi masuk tetap tercatat dengan status `unmatched`. Buka `admin_panel.html` -> tab **Mutasi Belum Cocok**, cocokkan nama pengirim / berita transfer dengan pesanan di dropdown, lalu klik **Cocokkan**. Sistem akan menjalankan `markOrderPaid()` penuh (mengundang user, mendaftarkan domain, mengatur masa aktif, dan memasukkan ke antrean deploy VPS).
- **Pembeli transfer melebihi 48 jam (`payment_expired`):**
  Jika transfer masuk dalam jendela 72 jam setelah batas waktu dan hanya ada 1 order dengan `expected_amount` tersebut, webhook Moota masih dapat mencocokkan otomatis. Di luar jendela tersebut, mutasi masuk ke antrean **Mutasi Belum Cocok** agar admin dapat memverifikasi ketersediaan domain sebelum melunaskan.
- **Ambigu (>1 order cocok):**
  Sistem menahan perubahan status otomatis dan menandai mutasi `ambiguous` agar tidak salah mengaktifkan pesanan milik pelanggan lain. Admin memeriksa pengirim secara manual lalu klik **Cocokkan**.

---

## 5. Prosedur Pengembalian Dana (Refund Manual)

Apabila pesanan yang sudah terlanjur dibayar perlu dibatalkan atau di-refund sesuai `kebijakan-pengembalian.html`:
1. Verifikasi nominal dan nomor rekening pengembalian melalui modal **Tinjau Bayar** di Admin Panel.
2. Lakukan transfer pengembalian melalui internet banking perusahaan.
3. Ubah status pesanan ke `payment_rejected` / `cancelled` melalui endpoint status admin dan catat referensi bukti transfer refund di `admin_audit_logs`.

