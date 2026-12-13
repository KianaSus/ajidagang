---
name: webdagang-security-multitenant
description: Gunakan skill ini saat mengaudit, membuat, atau memodifikasi route Express, controller project, middleware autentikasi, RLS Supabase, CORS, upload file, atau iframe editor untuk mencegah IDOR, privilege escalation, dan Stored XSS.
---

# Webdagang Multi-Tenant Security & Access Control Skill

## 1. Konteks Arsitektur
Backend Webdagang (`backend/config/supabase.js`) mengekspor `supabaseAdmin` yang menggunakan `SUPABASE_SERVICE_ROLE_KEY`. Klien ini **mem-bypass seluruh kebijakan Row Level Security (RLS)** di PostgreSQL. Oleh karena itu, keamanan penyewa (tenant isolation) sepenuhnya bergantung pada kode middleware dan controller Express.

## 2. Checklist Wajib untuk Setiap Endpoint (`backend/routes/*` & `backend/controllers/*`)
1. **Autentikasi JWT (`authenticateToken`):**
   - Semua endpoint yang memodifikasi data atau membaca data privat WAJIB melewati middleware `authenticateToken` (`backend/middleware/auth.js`).
   - Endpoint upload (`POST /api/upload`) WAJIB memerlukan `authenticateToken` dan membatasi ukuran file maksimal 5MB untuk pengguna reguler, atau menyediakan jalur khusus `/api/upload/proof` khusus gambar bukti bayar.
2. **Otorisasi Kepemilikan Project (Anti-IDOR):**
   - Sebelum melakukan `SELECT`, `UPDATE`, atau `DELETE` berdasarkan `:id` project (termasuk `GET /api/projects/:id/revisions`, `PUT /api/projects/:id/content`, `PUT /api/projects/:id/overrides`), WAJIB ambil `owner_email` dari database terlebih dahulu:
     ```javascript
     const { data: project, error } = await supabaseAdmin
         .from('projects')
         .select('id, owner_email')
         .eq('id', req.params.id)
         .single();

     if (error || !project) return res.status(404).json({ error: 'Project tidak ditemukan' });

     const isOwner = project.owner_email && req.user.email &&
                     project.owner_email.toLowerCase() === req.user.email.toLowerCase();
     const isUserAdmin = req.user?.app_metadata?.role === 'admin' ||
                         (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).includes((req.user?.email || '').toLowerCase());

     if (!isOwner && !isUserAdmin) {
         return res.status(403).json({ error: 'Akses ditolak: Anda bukan pemilik situs ini.' });
     }
     ```
3. **Verifikasi Peran Admin (`requireAdmin`):**
   - Jangan pernah mempercayai `user_metadata.role` karena dapat diubah oleh user dari client-side via `supabase.auth.updateUser()`.
   - Hanya percayai `req.user.app_metadata?.role === 'admin'` atau daftar eksplisit di `process.env.ADMIN_EMAILS`.
4. **Filter Data Publik (`getDirectory`):**
   - Endpoint direktori publik (`GET /api/projects/directory`) DILARANG menggunakan `.select('*')`.
   - Batasi hanya kolom publik non-PII: `.select('id, business_name, domain_name, business_type, address, product, phone, image_url, lat, lng, template_id, sub_category, tags')` dan filter `.eq('status', 'live_active')`.
5. **Isolasi Editor & Pencegahan Stored XSS:**
   - Endpoint `PUT /api/projects/:id/html` hanya boleh diakses oleh `requireAdmin` (atau dinonaktifkan bagi penyewa UMKM). Penyewa UMKM hanya boleh menyimpan perubahan melalui `PUT /api/projects/:id/overrides` (`site_overrides`).
   - Saat merender `site_overrides` ke dalam DOM/HTML (`backend/utils/template-compiler.js` dan `js/customer_dashboard.js`), selalu gunakan `.textContent` untuk teks dan validasi protokol URL (`http:`, `https:`, `mailto:`, `tel:`) untuk `href`/`src` guna memblokir payload `javascript:` atau `data:text/html`.
   - Di `backend/index.js`, hapus wildcard CORS `trycloudflare.com` dan `.vercel.app` saat `NODE_ENV === 'production'`.

