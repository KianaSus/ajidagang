# 📜 Webdagang.id — Template Contract & Developer Guidelines

Dokumen ini merupakan panduan resmi (*specification standard*) untuk pembuatan dan penyesuaian template website di ekosistem **Webdagang.id (HatiTiga)**.

Template dapat dibuat secara manual atau digenerate menggunakan AI (seperti Google Gemini / Claude). Setiap template wajib mematuhi kontrak atribut data semantik di bawah ini agar dapat diedit secara visual oleh klien tanpa merusak desain aslinya.

---

## 1. Atribut Wajib Kontrak Template

Setiap elemen yang dapat dikustomisasi oleh klien wajib menyertakan atribut:
1. `data-edit="{section}.{element}"` (Kunci Pengenal Unik)
2. `data-edit-type="{type}"` (Tipe Data & Sanitasi)

### Aturan Format Kunci (`data-edit`)
* Gunakan huruf kecil (*lowercase*).
* Gunakan titik (`.`) sebagai pemisah antara bagian (*section*) dan nama elemen.
* Gunakan underscore (`_`) jika nama elemen terdiri dari lebih dari satu kata.
* Contoh:
  - `hero.title`
  - `hero.subtitle`
  - `hero.banner_img`
  - `about.heading`
  - `about.description`
  - `contact.whatsapp_number`
  - `contact.office_address`

---

## 2. Tabel Tipe Data (`data-edit-type`)

| Tipe Data | Target Elemen | Aturan & Contoh Nilai | Perlakuan Sanitasi Compiler |
| :--- | :--- | :--- | :--- |
| `text` *(default)* | `<h1>`-`<h6>`, `<p>`, `<span>`, `<li>` | Teks judul, paragraf, deskripsi. | Disuntikkan via `.textContent` (kebal dari injeksi tag `<script>`). |
| `image` | `<img>` | URL foto produk, banner, avatar. | Divalidasi via `new URL()`. Hanya mengizinkan protokol `https:` atau path lokal `/uploads/*`. |
| `whatsapp` | `<a>` | Nomor telepon WhatsApp: `"08123456789"`. | Digit non-angka dibersihkan, otomatis menghasilkan `href="https://wa.me/628123456789"`. |
| `link` | `<a>` | Tautan navigasi, medsos, dokumen. | Divalidasi via `new URL()`. Hanya mengizinkan `https:` atau `http:`. Menolak `javascript:`. |
| `email` | `<a>`, `<p>` | Alamat email bisnis: `"halo@domain.com"`. | Sanitasi email regex. Jika tag `<a>`, diset `href="mailto:email"`. |
| `phone` | `<a>`, `<p>` | Nomor telepon kantor: `"021-5551234"`. | Sanitasi karakter telepon. Jika tag `<a>`, diset `href="tel:phone"`. |

---

## 3. Konfigurasi Variabel Tema CSS (`:root`)

Semua warna utama, warna aksen, dan background template wajib dideklarasikan di dalam `:root` pada tag `<style>` pertama di `<head>`:

```css
<style>
  :root {
    --brand: #f97316;
    --brand-dark: #c2410c;
    --bg-surface: #ffffff;
    --text-primary: #172033;
  }
</style>
```

Compiler akan membaca variabel ini dan memberikan kontrol color picker di sidebar editor klien.

---

## 4. Standar Tag SEO Terbina (Built-in SEO Fields)

Setiap template wajib menyertakan tag SEO di dalam blok `<head>` dengan penanda atribut `data-edit`:

```html
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  
  <!-- Tag SEO Terbina -->
  <title data-edit="seo.title" data-edit-type="text">Nama Bisnis — Kategori Layanan</title>
  <meta name="description" data-edit="seo.description" data-edit-type="text" content="Deskripsi ringkas profil bisnis untuk pencarian Google..." />
  <meta property="og:title" data-edit="seo.og_title" data-edit-type="text" content="Nama Bisnis — Kategori Layanan" />
  <meta property="og:description" data-edit="seo.og_description" data-edit-type="text" content="Deskripsi ringkas profil bisnis untuk pencarian Google..." />
  <meta property="og:image" data-edit="seo.og_image" data-edit-type="image" content="https://images.unsplash.com/photo-..." />
</head>
```

---

## 5. Fitur Sembunyikan/Tampilkan Bagian (`data-section`)

Jika suatu template memiliki bagian yang bersifat opsional (misal: bagian Testimoni, FAQ, atau Galeri Mitra), tandai elemen pembungkusnya dengan `data-section="{nama_section}"`:

```html
<section id="testimonials" data-section="testimonials">
  <div class="container">
    <h2 data-edit="testimonials.title">Apa Kata Klien Kami</h2>
    ...
  </div>
</section>

<section id="faq" data-section="faq">
  ...
</section>
```

Jika klien memilih untuk menyembunyikan bagian tersebut melalui sakelar di dashboard, compiler backend akan menghapus elemen tersebut dari DOM hasil render akhir.

---

## 6. Contoh Template Lengkap (Minimal Blueprint)

```html
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title data-edit="seo.title" data-edit-type="text">LokalBatik — Busana Tradisional Modern</title>
  <meta name="description" data-edit="seo.description" data-edit-type="text" content="Toko busana batik tulis premium..." />
  <meta property="og:image" data-edit="seo.og_image" data-edit-type="image" content="https://domain.com/hero.jpg" />

  <style>
    :root {
      --brand: #2563eb;
      --bg: #ffffff;
      --text: #1e293b;
    }
    body { font-family: Inter, sans-serif; background: var(--bg); color: var(--text); }
  </style>
</head>
<body>
  <!-- Header / Nav -->
  <header>
    <a href="/" data-edit="brand.name" data-edit-type="text">LokalBatik</a>
    <a href="#" data-edit="nav.cta_wa" data-edit-type="whatsapp">Hubungi Admin</a>
  </header>

  <!-- Hero Section -->
  <section id="hero" data-section="hero">
    <h1 data-edit="hero.title" data-edit-type="text">Batik Tulis Warisan Nusantara</h1>
    <p data-edit="hero.subtitle" data-edit-type="text">Koleksi eksklusif hasil karya pengrajin lokal bersertifikasi.</p>
    <img data-edit="hero.image" data-edit-type="image" src="https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da" alt="Hero Banner" />
    <a href="#" data-edit="hero.cta_wa" data-edit-type="whatsapp">Pesan via WhatsApp</a>
  </section>

  <!-- Testimonials Section (Opsional) -->
  <section id="testimonials" data-section="testimonials">
    <h2 data-edit="testimonials.title" data-edit-type="text">Testimoni Pembeli</h2>
    <p data-edit="testimonials.desc" data-edit-type="text">Kepuasan pelanggan adalah komitmen kami.</p>
  </section>

  <!-- Footer -->
  <footer>
    <p data-edit="footer.copyright" data-edit-type="text">&copy; 2026 LokalBatik. All rights reserved.</p>
    <p data-edit="footer.address" data-edit-type="text">Solo, Jawa Tengah, Indonesia</p>
  </footer>
</body>
</html>
```

---

## 7. Aturan Generator Template AI

Saat meminta AI untuk membuat template baru, selalu sertakan instruksi prompt berikut:

> *"Pastikan setiap elemen teks yang dapat diedit memiliki atribut `data-edit=\"{section}.{element}\"` dan `data-edit-type=\"text\"`. Untuk gambar sertakan `data-edit-type=\"image\"`. Untuk tombol WhatsApp gunakan `data-edit-type=\"whatsapp\"`. Sertakan tag SEO di `<head>` dan gunakan variabel warna di `:root`."*
