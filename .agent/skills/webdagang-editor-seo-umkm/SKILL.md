---
name: webdagang-editor-seo-umkm
description: Gunakan skill ini saat memodifikasi visual editor (customer_dashboard.js), template compiler (template-compiler.js), master templates (templates/*), fitur SEO otomatis, dan kepatuhan UU PDP.
---

# Webdagang Visual Editor, Template Engine & Auto-SEO Skill

## 1. Arsitektur `site_overrides` vs `custom_html`
1. **Single Source of Truth (`site_overrides`):**
   - Semua perubahan teks, gambar, produk, visibilitas seksi (`_hidden_sections`), dan pengaturan toko UMKM disimpan sebagai JSON di kolom `projects.site_overrides`.
   - Saat `compileSiteHtml(templateId, siteOverrides, customHtml)` (`backend/utils/template-compiler.js`) dijalankan, prioritaskan pembacaan file master template dari disk (`templates/<dir>/v1.html`) lalu terapkan `siteOverrides` menggunakan JSDOM.
   - Hanya gunakan `customHtml` jika flag `siteOverrides._is_legacy_detached === true` (untuk situs lama yang pernah diedit manual kode HTML-nya oleh admin).
2. **Keamanan Manipulasi DOM di Compiler:**
   - Untuk nilai teks di `siteOverrides`, gunakan `el.textContent = val` (bukan `innerHTML`).
   - Untuk atribut `href` dan `src`, sanitasi URL dengan memastikan hanya skema `http:`, `https:`, `mailto:`, `tel:`, `#`, atau `/` yang diizinkan.

## 2. Auto-SEO & Lokal Discovery untuk UMKM
Setiap kali `compileSiteHtml()` menghasilkan HTML final untuk dideploy oleh `vps-deploy-agent`, injeksikan secara otomatis ke dalam `<head>`:
1. **Meta & OpenGraph Dinamis:**
   - `<title>`, `<meta name="description">`, `<link rel="canonical" href="https://<domain>/">`, serta tag `og:title`, `og:description`, `og:image`, dan `og:url` berdasarkan data bisnis UMKM.
2. **Structured Data JSON-LD (`LocalBusiness` / `Store`):**
   - Injeksikan script `<script type="application/ld+json">` berisi skema `LocalBusiness` (nama bisnis, alamat, telepon, koordinat `lat`/`lng` jika tersedia, dan URL).
3. **File `sitemap.xml` dan `robots.txt`:**
   - Saat `vps-deploy-agent` menulis `index.html` ke `/www/wwwroot/<domain>/`, buat juga `robots.txt` dan `sitemap.xml` sederhana yang merujuk ke `https://<domain>/`.

## 3. Kepatuhan UU PDP (UU No. 27/2022 & PP 33/2026) & Anti Lock-In
1. **Pencatatan Bukti Persetujuan (Consent Audit Trail):**
   - Di `js/order_engine.js`, kirim timestamp `consent_privacy_at`, `consent_terms_at`, dan `consent_doc_version` (mis. `"v1.0-2026"`) di dalam payload `POST /api/orders/checkout` dan `POST /api/payment/create-qris`, lalu simpan ke database.
2. **Portabilitas Data (Export Situs):**
   - Sediakan fitur di `customer_dashboard.html` bagi pemilik UMKM untuk mengunduh hasil kompilasi HTML statis situs mereka (`index.html`) beserta daftar produk/konten dalam format JSON setiap saat.

