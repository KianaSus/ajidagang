# 🚀 Performance & UX Audit Checklist — HatiTiga

Checklist ini digunakan untuk memastikan website HatiTiga memenuhi standar performa dan user experience sebelum go-live.

---

## 1. Loading Speed

### Critical Issues
- [ ] **Tailwind CDN** — Saat ini menggunakan `cdn.tailwindcss.com` (runtime JIT). Untuk production, ganti ke build Tailwind yang di-compile (PostCSS). CDN menambahkan ~300ms+ waktu parse.
- [ ] **Font loading** — Inter font dari Google Fonts sudah pakai `preconnect` ✅. Pertimbangkan `font-display: swap` untuk menghindari FOIT (Flash of Invisible Text).
- [ ] **Supabase JS CDN** — Sudah menggunakan CDN ✅. Pastikan menggunakan versi spesifik (bukan `@latest`) untuk cache yang konsisten.
- [ ] **Font Awesome CDN** — Pertimbangkan subset (hanya icon yang dipakai) atau ganti ke SVG icon inline.

### Optimizations
- [ ] Aktifkan GZIP compression di Nginx (`gzip on;` di `nginx.conf`)
- [ ] Set cache headers untuk aset statis (JS, CSS, gambar) — minimal `Cache-Control: max-age=604800`
- [ ] Minify HTML, CSS, dan JS untuk production build
- [ ] Lazy load gambar di bawah fold (`loading="lazy"` pada `<img>`)

---

## 2. Mobile Responsiveness

### Critical Pages to Test
- [ ] **index.html** — Hero section, template cards, order wizard
- [ ] **customer_dashboard.html** — Dashboard layout, project cards, editor
- [ ] **admin_panel.html** — Admin tables, order management
- [ ] **login.html** — Login form centering
- [ ] **kebijakan-privasi.html** — Table of contents sidebar → harus collapse di mobile
- [ ] **syarat-ketentuan.html** — Same as above
- [ ] **kebijakan-pengembalian.html** — Segment cards responsive grid

### Test Breakpoints
- [ ] 320px (iPhone SE)
- [ ] 375px (iPhone 12/13)
- [ ] 390px (iPhone 14)
- [ ] 768px (iPad)
- [ ] 1024px (iPad Landscape / small laptop)
- [ ] 1440px (Desktop)

### Known Issue — Bottom Sheet Filter (Sinkronisasi)
- [ ] Koordinasikan dengan fitur bottom-sheet filter mobile yang sedang dikerjakan
- [ ] Pastikan filter mobile tidak overlap dengan trust footer
- [ ] Test interaksi swipe/scroll pada bottom sheet

---

## 3. Broken UI & Visual Bugs

### General
- [ ] Semua link di navigation bar berfungsi
- [ ] Semua link di trust footer mengarah ke halaman yang benar
- [ ] Badge PSE/NIB tersembunyi ketika config kosong (tidak ada placeholder kosong)
- [ ] Consent checkbox properly toggles button state
- [ ] File upload validation (type + size) berfungsi dengan error message yang jelas

### Checkout Flow
- [ ] Step 1 → Step 5 bisa dilalui tanpa error
- [ ] Domain check tidak hang (timeout 1.2s sudah ada)
- [ ] Consent checkbox di Step 3 block progress
- [ ] Consent checkbox di Step 5 block submit
- [ ] Proof upload hanya menerima JPG/PNG/WEBP/PDF ≤5MB
- [ ] Draft auto-save & restore berfungsi (close tab, reopen)
- [ ] Success screen menampilkan kredensial dengan benar

---

## 4. Image Optimization

- [ ] Semua gambar produk menggunakan format WebP (atau AVIF)
- [ ] Thumbnail gambar di-generate untuk listing (jangan serve gambar full-res untuk card)
- [ ] `HatiTiga_Logo.png` (93KB) — pertimbangkan SVG atau kompresi WebP
- [ ] `Background.png` (425KB) — terlalu besar untuk background; kompres atau lazy load

---

## 5. SEO & Accessibility

- [ ] Setiap halaman punya `<title>` unik ✅
- [ ] Setiap halaman punya `<meta name="description">` ✅
- [ ] Heading hierarchy benar (satu `<h1>` per halaman)
- [ ] Semua gambar punya `alt` attribute
- [ ] Form inputs punya `<label>` yang sesuai
- [ ] Warna teks memenuhi contrast ratio WCAG 2.1 AA (minimal 4.5:1)
- [ ] Navigasi keyboard berfungsi (Tab, Enter, Escape)

---

## 6. Security Headers (Production)

- [ ] `X-Content-Type-Options: nosniff`
- [ ] `X-Frame-Options: DENY` (atau `SAMEORIGIN` jika perlu iframe)
- [ ] `X-XSS-Protection: 1; mode=block`
- [ ] `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- [ ] `Content-Security-Policy` — setidaknya basic policy
- [ ] Cek dengan [securityheaders.com](https://securityheaders.com)

---

## 7. Lighthouse Score Targets

| Metric | Target | Status |
|--------|--------|--------|
| Performance | ≥ 80 | ⬜ |
| Accessibility | ≥ 90 | ⬜ |
| Best Practices | ≥ 90 | ⬜ |
| SEO | ≥ 90 | ⬜ |

Jalankan: Chrome DevTools → Lighthouse → Generate report

---

## 8. Pre-Launch Final Checks

- [ ] `.env` production menggunakan Supabase Auth & Service Role Key resmi
- [ ] `.env` production menggunakan `NODE_ENV=production`
- [ ] JWT_SECRET diganti ke string random ≥32 karakter
- [ ] CORS whitelist sudah benar untuk domain production
- [ ] SSL certificate aktif dan valid
- [ ] DNS pointing ke server yang benar
- [ ] Backup database Supabase sudah di-enable
- [ ] Monitoring/alerting sudah di-setup (Vercel analytics, UptimeRobot, dll.)
