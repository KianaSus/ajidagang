---
name: webdagang-payment-ongkir-umkm
description: Gunakan skill ini saat mengembangkan atau memperbaiki integrasi pembayaran langganan (Midtrans/Xendit/QRIS), kalkulasi harga paket/kupon, modul cek ongkir (RajaOngkir/Biteship), dan checkout WhatsApp toko online UMKM.
---

# Webdagang Payment, Pricing & UMKM Shipping (Ongkir) Skill

## 1. Kepatuhan Regulasi Pembayaran (PBI 10/2025) & Pemisahan Alur Dana
1. **Alur 1 — Langganan SaaS (UMKM $\rightarrow$ Webdagang):**
   - Menggunakan Midtrans Snap / Core API QRIS atau Xendit (`backend/routes/payment.js`).
   - Dana masuk ke rekening perusahaan Webdagang sebagai pendapatan penjualan layanan SaaS & domain.
2. **Alur 2 — Transaksi Toko Online Pelanggan (Pembeli Akhir $\rightarrow$ UMKM):**
   - Untuk menghindari klasifikasi sebagai Penyelenggara Jasa Pembayaran (PJP) tanpa izin Bank Indonesia, Webdagang **DILARANG menampung uang hasil penjualan barang UMKM**.
   - Seluruh tombol checkout pada template toko online (`templates/lokalonlineshop/v1.html`, dll.) WAJIB merangkum keranjang belanja + estimasi ongkir dan mengarahkan pembeli langsung ke WhatsApp pemilik UMKM (`https://wa.me/<nomor_wa_umkm>?text=...`) atau QRIS statis milik UMKM sendiri.

## 2. Keamanan Harga & Webhook Pembayaran (`backend/routes/payment.js` & `orders.js`)
1. **Single Pricing Engine (`backend/services/pricing-service.js`):**
   - Baik `POST /api/orders/checkout` (manual/transfer) maupun `POST /api/payment/create-qris` WAJIB menghitung harga menggunakan `calculateOrderTotal(tier, years, coupon)` dari `pricing-service.js`. Hapus semua angka harga hardcoded di file route atau scheduler.
2. **Verifikasi Webhook Ketat:**
   - Verifikasi signature SHA512 Midtrans (`SHA512(order_id + status_code + gross_amount + ServerKey)`).
   - Verifikasi nominal: `Math.round(Number(payload.gross_amount)) >= Math.round(Number(project.live_content.amount))`.
   - Tangani status `refund`, `partial_refund`, dan `chargeback` dengan mengubah status project menjadi `payment_disputed` dan membatalkan antrean deploy.
3. **Proteksi Endpoint Sandbox:**
   - Pada `POST /api/payment/simulate-sandbox-pay`, blokir akses jika `process.env.NODE_ENV === 'production' || process.env.MIDTRANS_IS_PRODUCTION === 'true'`.

## 3. Arsitektur Modul Ongkir Multi-Tenant (`backend/routes/shipping.js` & Template Toko)
1. **Masalah yang Harus Diatasi:**
   - Akun RajaOngkir Starter hanya mendukung JNE, POS, TIKI pada level Kota/Kabupaten (`city_id`), memiliki batas kuota request harian, dan respons API dapat lambat (2–5 detik).
2. **Solusi Caching & Resiliensi di Backend (`backend/routes/shipping.js`):**
   - **2-Tier Caching (Memory LRU + Supabase Cache Table):** Simpan hasil query ongkir dengan key `${origin_city_id}:${destination_city_id}:${courier}:${Math.ceil(weight_grams/1000)}` selama **72 jam (TTL)**. Ini memangkas >85% panggilan keluar ke API RajaOngkir/Biteship dan membuat respon cek ongkir di bawah 50ms.
   - **Timeout & Graceful Fallback:** Gunakan `AbortController` dengan timeout 4.500ms saat memanggil API eksternal. Jika API RajaOngkir down/limit habis, kembalikan HTTP 200 dengan flag `is_fallback: true` dan opsi pengiriman `"Konfirmasi Ongkir via WhatsApp Admin"` (`cost: 0`), sehingga pembeli tetap bisa menyelesaikan checkout ke WhatsApp pemilik toko tanpa terblokir.
3. **Integrasi di Template Toko UMKM (`templates/lokalonlineshop/v1.html`):**
   - Simpan `origin_city_id`, `origin_city_name`, dan daftar kurir aktif milik merchant di dalam `site_overrides._store_settings`.
   - Di modal checkout pembeli: sediakan dropdown pencarian Kota/Kabupaten tujuan (terhubung ke `/api/shipping/cities`), hitung total berat keranjang (`qty * default_weight_grams`), panggil `/api/shipping/cost`, tampilkan pilihan layanan kurir (mis. JNE REG, POS Kilat), tambahkan ongkir ke total belanja, dan sertakan rincian ongkir + alamat lengkap di format pesan WhatsApp.

