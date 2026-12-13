---
name: webdagang-sre-preflight-testing
description: Gunakan skill ini setiap kali selesai melakukan perubahan kode atau sebelum melakukan deployment ke produksi untuk memverifikasi integritas modul, keamanan endpoint, dan kesiapan rilis.
---

# Webdagang SRE Pre-Flight & Automated Verification Skill

## 1. Standar Penamaan File & Resolusi Modul (`kebab-case`)
Seluruh file baru atau yang telah direfaktor di `backend/controllers/`, `backend/services/`, `backend/utils/`, dan `backend/tests/` menggunakan konvensi `kebab-case.js` (contoh: `project-controller.js`, `pricing-service.js`, `reminder-scheduler.js`, `template-compiler.js`).
- Sebelum menyelesaikan tugas apa pun, jalankan pemeriksaan resolusi modul agar server tidak crash (`MODULE_NOT_FOUND`) di Linux (case-sensitive filesystem):
  ```bash
  node -e "require('./backend/index.js')"
  ```

## 2. Suite Pengujian Otomatis (`npm test`)
Pastikan `backend/package.json` memiliki script `"test"` yang mengeksekusi pengujian inti:
1. `backend/tests/test-domain.js`: Menguji kalkulasi harga (`pricing-service.js`) dan logika `DomainService` (termasuk blokir domain premium & fail-closed).
2. `backend/tests/test-qris.js`: Menguji pembuatan invoice QRIS, validasi signature webhook Midtrans, nominal mismatch guard, dan pencegahan sandbox bypass di mode production.
3. `backend/tests/test-security-and-e2e.js`: Menguji:
   - Penolakan IDOR (`403 Forbidden`) saat user A mengakses `/api/projects/:id/revisions` atau `/overrides` milik user B.
   - Sanitasi XSS pada `compileSiteHtml()` (memastikan tag `<script>` atau `javascript:` di dalam `site_overrides` dinetralisir).
   - Path traversal guard pada validator domain `vps-deploy-agent`.
   - Caching & fallback pada modul ongkir (`backend/routes/shipping.js`).

