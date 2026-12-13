# Archive / Arsip File Webdagang (HatiTiga)

Direktori ini menyimpan file-file lama, artefak eksperimen, atau skrip patch manual yang sudah tidak digunakan secara aktif dalam alur runtime utama, namun disimpan untuk catatan historis dan audit keamanan.

**Tanggal Pengarsipan:** 31 Oktober 2026 (Restrukturisasi Repositori - Batch 2)

---

## Daftar File yang Diarsipkan

### 1. `generate_thumbnails.js`
- **Lokasi Asal:** `/generate_thumbnails.js` (root)
- **Status/Ukuran:** 0 byte (kosong).
- **Alasan Pengarsipan:** File placeholder kosong yang tidak sengaja terbuat saat eksperimen pembuatan thumbnail. Di Nginx telah diblokir secara eksplisit (`location = /generate_thumbnails.js { return 404; }`). Dipindahkan ke arsip agar root bersih.

### 2. `backend-prisma.config.ts`
- **Lokasi Asal:** `/backend/prisma.config.ts`
- **Alasan Pengarsipan:** Proyek Webdagang menggunakan `@supabase/supabase-js` sebagai client database PostgreSQL terpusat dan tidak menggunakan Prisma ORM. File konfigurasi ini merupakan residu inisialisasi awal.

### 3. `Background.png`
- **Lokasi Asal:** `/Background.png` (root)
- **Status/Ukuran:** ~425 KB (uncompressed raster image).
- **Alasan Pengarsipan:** File gambar statis yang tertinggal di root direktori tanpa referensi di HTML/CSS mana pun. Aset visual resmi sistem berada di direktori aset web.

### 4. `fix_rls_projects.sql` & `fix_rls_reviews.sql` (Analisis Perbandingan Keamanan)

File ini sebelumnya berada di root repo sebagai skrip SQL perbaikan cepat (hotfix) manual untuk Supabase.

#### Perbandingan `fix_rls_projects.sql` vs `backend/migrations/001_rls_policies.sql`:
1. **Nama & Filosofi Policy:**
   - `001_rls_policies.sql` menerapkan policy standar:
     - `"Users can view own projects"`
     - `"Users can update own projects"`
     - `"Anon can insert projects (checkout)"`
     - `"Public can read directory listings"` (berdasarkan `lat IS NOT NULL AND lng IS NOT NULL`)
   - `fix_rls_projects.sql` menerapkan kontrol akses yang lebih ketat:
     - `"Admin Full Access"` (memeriksa `app_metadata->>'role' = 'admin'`)
     - `"Public and Owner Read Projects"` (hanya mengizinkan baca jika `status IN ('live_active', 'approved_for_deploy')` ATAU email pemilik cocok)
     - `"Customer Update Own Drafts"` (hanya mengizinkan pemilik memperbarui status sebelum approval/live: `pending_payment`, `setup`, `payment_review`, `draft`, `pending_deploy`)
     - **TIDAK** membuka insert bebas untuk anon di tabel langsung (karena checkout diarahkan via Backend Service Role).
2. **Status:**
   - `fix_rls_projects.sql` adalah skrip hardening manual yang dieksekusi di Supabase console saat audit keamanan auth. Skrip ini disimpan di sini sebagai rujukan verifikasi melalui `docs/migrations-check.sql`.

#### Perbandingan `fix_rls_reviews.sql` vs `backend/migrations/002_reviews_schema.sql`:
1. **Struktur Kolom & Tipe Data:**
   - `002_reviews_schema.sql`:
     - `project_id UUID REFERENCES projects(id) ON DELETE CASCADE`
     - `photo_urls TEXT[] DEFAULT '{}'`
     - Memiliki index performa (`idx_reviews_project_id`, `idx_reviews_reviewer_email`, `idx_reviews_status`) dan trigger otomatis `update_reviews_updated_at`.
   - `fix_rls_reviews.sql`:
     - `project_id TEXT NOT NULL`
     - `photo_urls JSONB DEFAULT '[]'::jsonb`
     - Tidak memiliki trigger `updated_at` atau foreign key constraint langsung.
2. **Status:**
   - `fix_rls_reviews.sql` adalah patch ad-hoc yang menyederhanakan tipe `photo_urls` ke JSONB dan `project_id` ke TEXT. Query di `docs/migrations-check.sql` akan memverifikasi skema aktual yang aktif di Supabase produksi.

