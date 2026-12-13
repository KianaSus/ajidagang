# Log & Panduan Migrasi Database Supabase (HatiTiga Webdagang)

Dokumen ini adalah Single Source of Truth untuk riwayat migrasi skema database PostgreSQL di Supabase.

---

## 1. Matriks Migrasi (001 s/d 008)

| Nomor & Nama File | Tujuan / Cakupan | Dependensi (Harus Dijalankan Setelah) | Status yang Diketahui |
| :--- | :--- | :--- | :--- |
| `001_rls_policies.sql` | Mengaktifkan RLS dasar pada tabel `public.projects` dan mengatur policy untuk Admin, Owner, Checkout, dan Direktori. | Skema dasar tabel `public.projects` awal. | Dijalankan saat inisialisasi awal sistem. |
| `002_reviews_schema.sql` | Membuat tabel `public.reviews` (FK ke `projects.id`), indeks pencarian, trigger auto-update `updated_at`, dan 4 RLS policies. | `001_rls_policies.sql` | Dijalankan saat rilis fitur Verified Customer Reviews. |
| `003_add_proof_image_url.sql` | Menambahkan kolom `proof_image_url TEXT` pada tabel `public.projects` untuk bukti transfer manual pelanggan. | `001_rls_policies.sql` | Dijalankan saat rilis fitur upload bukti transfer. |
| `004_storage_indexes_retention.sql` | Membuat bucket storage `client-site-artifacts`, RLS storage, indeks komposit performa, pg_cron pruning telemetri agent 7 hari, dan konsolidasi RLS `projects` & `reviews` (InitPlan fix). | `001`, `002`, `003`, ekstensi `pg_cron` (opsional di cloud). | Dijalankan saat audit performa & arsitektur storage. |
| `005_deploy_error_tracking.sql` | Menambahkan kolom `error_message TEXT` ke `public.projects` dan indeks komposit `(status, updated_at DESC)` untuk observabilitas deploy tanpa webhook. | `001`, `004` | Dijalankan saat rilis observability & status telemetri. |
| `006_add_dynamic_qris_columns.sql` | Menambahkan kolom pelengkap Dynamic QRIS (`payment_method`, `payment_provider`, `payment_amount`, `payment_qr_string`, `payment_expires_at`, `paid_at`) dan indeks transaksi. | `001` | Dijalankan saat integrasi Dynamic QRIS multi-provider. |
| `007_delta_overrides_schema.sql` (sebelumnya `01_delta_overrides_schema.sql`) | Menambahkan kolom `site_overrides JSONB`, `template_version INT`, `is_legacy_detached BOOL` pada `projects`, membuat tabel `site_revisions`, indeks riwayat, dan RLS policies. | `001_rls_policies.sql` | Skema untuk arsitektur pure compiler & version rollback. |
| `008_create_domains_schema.sql` | Membuat tabel `public.domains`, status lifecycle registrasi, kontak registrant, DNS records, SSL status, idempotency key, dan RLS policies. | `001_rls_policies.sql` | Skema otomasi provisioning domain & registrar. |

---

## 2. Urutan Eksekusi yang Benar (Setup dari Nol)

Jika menyiapkan basis data baru (staging/production) dari nol, jalankan skrip migrasi secara berurutan:

```mermaid
flowchart TD
    A["001_rls_policies.sql (Dasar Projects & RLS)"] --> B["002_reviews_schema.sql (Tabel Reviews & Trigger)"]
    B --> C["003_add_proof_image_url.sql (Kolom Bukti Transfer)"]
    C --> D["004_storage_indexes_retention.sql (Bucket, Indeks, Pruning)"]
    D --> E["005_deploy_error_tracking.sql (Kolom Observabilitas Error)"]
    E --> F["006_add_dynamic_qris_columns.sql (Kolom Pelengkap QRIS)"]
    F --> G["007_delta_overrides_schema.sql (Tabel Revisi & Delta Overrides)"]
    G --> H["008_create_domains_schema.sql (Tabel Lifecycle Domain & DNS)"]
```

1. Jalankan `001_rls_policies.sql`
2. Jalankan `002_reviews_schema.sql`
3. Jalankan `003_add_proof_image_url.sql` (atau lewati jika langsung menjalankan 004 karena sudah ter-cover)
4. Jalankan `004_storage_indexes_retention.sql`
5. Jalankan `005_deploy_error_tracking.sql`
6. Jalankan `006_add_dynamic_qris_columns.sql`
7. Jalankan `007_delta_overrides_schema.sql`
8. Jalankan `008_create_domains_schema.sql`

---

## 3. Verifikasi Status Skema Aktual

Gunakan skrip [docs/migrations-check.sql](migrations-check.sql) di Supabase SQL Editor untuk memverifikasi apakah seluruh tabel, kolom, indeks, dan RLS policy sudah terpasang dengan benar di lingkungan aktif Anda.

