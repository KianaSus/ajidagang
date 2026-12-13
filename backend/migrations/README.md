# Panduan Migrasi Database Backend (HatiTiga Webdagang)

Direktori ini berisi seluruh skrip migrasi SQL untuk database Supabase (PostgreSQL 17).

---

## 1. Konvensi Penomoran File

1. Semua file migrasi wajib menggunakan penomoran urut **3 digit**, diikuti deskripsi singkat dalam `snake_case`:
   ```text
   001_nama_migrasi.sql
   002_nama_migrasi.sql
   ...
   009_fitur_baru.sql
   ```
2. **Dilarang** menggunakan penomoran non-standar seperti `01_...`, `v1_...`, atau nama acak.

---

## 2. Aturan Emas Migrasi (Golden Rules)

1. **Immutability (Dilarang Mengubah File Lama):**
   - File migrasi yang sudah pernah dieksekusi di lingkungan produksi atau staging **TIDAK BOLEH DIUBAH ATAU DIHAPUS**.
   - Jika terjadi kesalahan pada skema sebelumnya, buat file migrasi baru (misal: `009_fix_...sql`) untuk memperbaiki skema tersebut secara bertahap.
2. **Idempotency (Aman Dijalankan Ulang):**
   - Selalu gunakan klausa `IF NOT EXISTS` saat membuat tabel, kolom, atau indeks (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`).
   - Gunakan `DROP POLICY IF EXISTS` sebelum mendefinisikan RLS policy baru.
3. **Pemisahan Logika & Data:**
   - Skrip migrasi di folder ini hanya menangani DDL (Data Definition Language) dan seed/backfill data kritis yang diperlukan oleh fitur baru.

---

## 3. Prosedur Pembuatan Migrasi Baru

Jika ingin menambahkan skema baru:
1. Periksa nomor urut terakhir di direktori ini (misal saat ini nomor terakhir adalah `008_create_domains_schema.sql`).
2. Buat file baru dengan nomor berikutnya: `009_<deskripsi_singkat>.sql`.
3. Tulis DDL dengan standar keamanan:
   - Aktifkan RLS jika membuat tabel publik baru (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`).
   - Tentukan minimal RLS policy untuk Admin (`role === 'admin'`) dan User (`auth.email()`).
4. Uji eksekusi skrip di Supabase local / staging.
5. Perbarui tabel daftar migrasi pada [docs/migrations-log.md](../../docs/migrations-log.md).

