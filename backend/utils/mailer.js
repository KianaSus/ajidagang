const { Resend } = require('resend');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config();

const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;
// Sender default menggunakan onboarding@resend.dev untuk testing, atau domain resmi Anda
const SENDER_EMAIL = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

function escapeMailHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function stripCrlf(str) {
    return String(str || '').replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Kirim email kustom via Resend SDK
 * @param {Object} options
 * @param {string} options.to - Email penerima
 * @param {string} options.subject - Subjek email
 * @param {string} options.html - Konten HTML
 * @param {string} [options.from] - Pengirim kustom
 */
async function sendEmail({ to, subject, html, from = SENDER_EMAIL }) {
    if (process.env.NODE_ENV === 'test') {
        return { success: true, skippedInTest: true };
    }
    if (!resend) {
        console.warn(`⚠️ [MAILER] RESEND_API_KEY belum dikonfigurasi di .env. Email ke ${to} di-skip.`);
        return { success: false, message: 'RESEND_API_KEY not configured' };
    }

    try {
        const { data, error } = await resend.emails.send({
            from: from,
            to: to,
            subject: subject,
            html: html
        });

        if (error) {
            console.error(`❌ [MAILER] Gagal mengirim email ke ${to}:`, error);
            return { success: false, error };
        }

        console.log(`📧 [MAILER] Email berhasil dikirim ke ${to} | Resend ID: ${data.id}`);
        return { success: true, data };
    } catch (err) {
        console.error(`❌ [MAILER] Exception saat mengirim email ke ${to}:`, err);
        return { success: false, error: err.message };
    }
}

/**
 * Template Helper: Notifikasi Konfirmasi Pesanan ke Pembeli
 */
async function sendOrderConfirmationEmail({ to, customerName, domainName, templateName, totalPrice }) {
    const formattedPrice = Number(totalPrice || 0).toLocaleString('id-ID');
    const safeName = escapeMailHtml(customerName || 'Pelanggan');
    const safeDomain = escapeMailHtml(domainName || '-');
    const safeTemplate = escapeMailHtml(templateName || '-');
    const safeSubjDomain = stripCrlf(domainName);
    const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <meta name="color-scheme" content="light dark">
      <meta name="supported-color-schemes" content="light dark">
      <title>Konfirmasi Pesanan Website - HatiTiga</title>
      <style>
        body { margin:0; padding:0; background-color:#f4f6f9; font-family:Arial,Helvetica,'Segoe UI',sans-serif; -webkit-text-size-adjust:100%; text-size-adjust:100%; }
        table { border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }
        @media only screen and (max-width:620px) {
          .email-container { width:100% !important; margin:0 !important; border-radius:0 !important; }
          .content-cell { padding:24px 20px !important; }
          .header-cell { padding:16px 20px !important; }
          .footer-cell { padding:20px 20px !important; }
        }
      </style>
    </head>
    <body style="margin:0;padding:0;background-color:#f4f6f9;font-family:Arial,Helvetica,'Segoe UI',sans-serif;color:#1e293b;">
      <div style="display:none;font-size:1px;color:#f4f6f9;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
        Konfirmasi rincian pesanan website untuk domain ${safeDomain} di HatiTiga.
        &#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
      </div>

      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#f4f6f9" style="background-color:#f4f6f9;table-layout:fixed;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" class="email-container" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;text-align:left;">
              <tr>
                <td class="header-cell" style="padding:20px 32px;border-bottom:1px solid #f1f5f9;background-color:#ffffff;">
                  <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="vertical-align:middle;padding-right:10px;">
                        <img src="https://f005.backblazeb2.com/file/webdagang-client/email-assets/hatitiga-logo-square.png" alt="Logo HatiTiga" width="32" height="32" style="display:block;width:32px;height:32px;border:0;border-radius:6px;" onerror="this.style.display='none'" />
                      </td>
                      <td style="vertical-align:middle;">
                        <span style="font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:17px;font-weight:700;color:#001361;letter-spacing:-0.02em;">HatiTiga</span>
                        <span style="font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:13px;font-weight:500;color:#64748b;margin-left:6px;">| Webdagang.id</span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td class="content-cell" style="padding:32px 32px 28px 32px;background-color:#ffffff;">
                  <h1 style="margin:0 0 16px 0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:20px;font-weight:700;color:#0f172a;line-height:1.35;">
                    Konfirmasi Pesanan Website
                  </h1>
                  <p style="margin:0 0 16px 0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:15px;line-height:1.6;color:#334155;">
                    Halo <strong>${safeName}</strong>, pesanan pembuatan website Anda untuk domain <strong>${safeDomain}</strong> telah kami terima. Tim kami sedang memverifikasi rincian pesanan dan status pembayaran Anda.
                  </p>

                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:20px 0;border:1px solid #e2e8f0;border-radius:6px;background-color:#f8fafc;">
                    <tr>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#64748b;width:36%;">Nama Pemesan</td>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:700;color:#0f172a;">${escapeMailHtml(customerName || '-')}</td>
                    </tr>
                    <tr>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#64748b;">Nama Domain</td>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:700;color:#001361;">${safeDomain}</td>
                    </tr>
                    <tr>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#64748b;">Pilihan Desain/Template</td>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;">${safeTemplate}</td>
                    </tr>
                    <tr>
                      <td style="padding:12px 16px;font-size:14px;color:#64748b;">Total Biaya</td>
                      <td style="padding:12px 16px;font-size:15px;font-weight:700;color:#0f172a;">Rp ${formattedPrice}</td>
                    </tr>
                  </table>

                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:20px 0;border-left:3px solid #94a3b8;background-color:#f8fafc;border-radius:0 4px 4px 0;">
                    <tr>
                      <td style="padding:12px 16px;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:13px;line-height:1.5;color:#475569;">
                        <strong style="color:#1e293b;">Tahap Selanjutnya:</strong> Setelah verifikasi pembayaran selesai, Anda akan menerima email undangan untuk mengaktifkan akun dan mengatur kata sandi dasbor website Anda.
                      </td>
                    </tr>
                  </table>

                  <p style="margin:20px 0 16px 0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:14px;line-height:1.6;color:#475569;">
                    Jika ada data pesanan yang perlu disesuaikan, silakan balas email ini secara langsung.
                  </p>

                  <p style="margin:0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:14px;line-height:1.5;color:#0f172a;">
                    Salam hangat,<br>
                    <strong style="color:#001361;">Tim HatiTiga</strong><br>
                    <a href="https://webdagang.id" target="_blank" style="color:#64748b;font-size:13px;text-decoration:none;">webdagang.id</a>
                  </p>
                </td>
              </tr>
              <tr>
                <td class="footer-cell" style="padding:24px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;">
                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                    <tr>
                      <td style="font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:12px;line-height:1.6;color:#64748b;">
                        <strong style="color:#334155;">HatiTiga</strong> &bull; Platform Website &amp; Solusi Digital UMKM Indonesia<br>
                        Bantuan: <a href="mailto:halo@webdagang.id" style="color:#001361;text-decoration:none;">halo@webdagang.id</a> &bull; <a href="https://webdagang.id" target="_blank" style="color:#001361;text-decoration:none;">https://webdagang.id</a>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding-top:12px;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:11px;color:#94a3b8;">
                        &copy; 2026 HatiTiga (Webdagang.id). Hak cipta dilindungi.
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    `;

    return sendEmail({
        to,
        subject: `[HatiTiga] Konfirmasi Pesanan Website - ${safeSubjDomain}`,
        html
    });
}

/**
 * Template Helper: Notifikasi Alert ke Admin saat ada Pesanan Baru
 */
async function sendAdminNewOrderAlert({ adminEmail, customerEmail, customerName, domainName, totalPrice }) {
    const formattedPrice = Number(totalPrice || 0).toLocaleString('id-ID');
    const safeName = escapeMailHtml(customerName || '-');
    const safeCustEmail = escapeMailHtml(customerEmail || '-');
    const safeDomain = escapeMailHtml(domainName || '-');
    const safeSubjDomain = stripCrlf(domainName);
    const safeSubjName = stripCrlf(customerName);
    const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Pesanan Baru Masuk - Admin HatiTiga</title>
      <style>
        body { margin:0; padding:0; background-color:#f4f6f9; font-family:Arial,Helvetica,'Segoe UI',sans-serif; }
        table { border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }
      </style>
    </head>
    <body style="margin:0;padding:0;background-color:#f4f6f9;font-family:Arial,Helvetica,'Segoe UI',sans-serif;color:#1e293b;">
      <div style="display:none;font-size:1px;color:#f4f6f9;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
        Pesanan website baru untuk domain ${safeDomain} (${safeName}) memerlukan verifikasi admin.
      </div>

      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#f4f6f9" style="background-color:#f4f6f9;table-layout:fixed;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;text-align:left;">
              <tr>
                <td style="padding:20px 32px;border-bottom:1px solid #f1f5f9;background-color:#ffffff;">
                  <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="vertical-align:middle;padding-right:10px;">
                        <img src="https://f005.backblazeb2.com/file/webdagang-client/email-assets/hatitiga-logo-square.png" alt="Logo HatiTiga" width="32" height="32" style="display:block;width:32px;height:32px;border:0;border-radius:6px;" onerror="this.style.display='none'" />
                      </td>
                      <td style="vertical-align:middle;">
                        <span style="font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:17px;font-weight:700;color:#001361;">HatiTiga</span>
                        <span style="font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:13px;color:#64748b;margin-left:6px;">| Notifikasi Admin</span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:32px 32px 28px 32px;background-color:#ffffff;">
                  <h1 style="margin:0 0 16px 0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:20px;font-weight:700;color:#0f172a;line-height:1.35;">
                    Pesanan Website Baru Masuk
                  </h1>
                  <p style="margin:0 0 16px 0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:15px;line-height:1.6;color:#334155;">
                    Terdapat transaksi pemesanan website baru yang memerlukan verifikasi pembayaran dan persetujuan di dasbor admin:
                  </p>

                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:20px 0;border:1px solid #e2e8f0;border-radius:6px;background-color:#f8fafc;">
                    <tr>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#64748b;width:36%;">Nama Pemesan</td>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:700;color:#0f172a;">${safeName}</td>
                    </tr>
                    <tr>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#64748b;">Email Pemesan</td>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;">${safeCustEmail}</td>
                    </tr>
                    <tr>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#64748b;">Domain Dipesan</td>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:700;color:#001361;">${safeDomain}</td>
                    </tr>
                    <tr>
                      <td style="padding:12px 16px;font-size:14px;color:#64748b;">Total Tagihan</td>
                      <td style="padding:12px 16px;font-size:15px;font-weight:700;color:#0f172a;">Rp ${formattedPrice}</td>
                    </tr>
                  </table>

                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin:26px 0 20px 0;">
                    <tr>
                      <td align="center" bgcolor="#001361" style="border-radius:6px;background-color:#001361;">
                        <a href="https://webdagang.id/admin_panel.html" target="_blank" style="display:inline-block;padding:13px 28px;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:6px;background-color:#001361;border:1px solid #001361;line-height:1.2;">
                          Buka Panel Admin
                        </a>
                      </td>
                    </tr>
                  </table>

                  <p style="margin:0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:13px;line-height:1.5;color:#64748b;">
                    Panel Admin HatiTiga &bull; Sistem Pemantauan Transaksi Internal
                  </p>
                </td>
              </tr>
              <tr>
                <td style="padding:18px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;">
                  <span style="font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:12px;color:#94a3b8;">
                    &copy; 2026 HatiTiga Internal System.
                  </span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    `;

    return sendEmail({
        to: adminEmail || 'suskiana0@gmail.com',
        subject: `[Pesanan Baru] ${safeSubjDomain} - ${safeSubjName}`,
        html
    });
}

/**
 * Template Helper: Notifikasi Website Siap & Sudah Live ke Pembeli
 */
async function sendWebsiteLiveEmail({ to, customerName, domainName, liveUrl, dashboardUrl = 'https://webdagang.id/login.html' }) {
    const rawUrl = liveUrl || `https://${domainName}`;
    const safeUrl = /^https?:\/\//i.test(rawUrl) ? escapeMailHtml(rawUrl) : `https://${escapeMailHtml(domainName)}`;
    const safeDashboardUrl = /^https?:\/\//i.test(dashboardUrl) ? escapeMailHtml(dashboardUrl) : 'https://webdagang.id/login.html';
    const safeName = escapeMailHtml(customerName || 'Pelanggan');
    const safeDomain = escapeMailHtml(domainName || '-');
    const safeSubjDomain = stripCrlf(domainName);
    const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <meta name="color-scheme" content="light dark">
      <meta name="supported-color-schemes" content="light dark">
      <title>Website Anda Telah Aktif - HatiTiga</title>
      <style>
        body { margin:0; padding:0; background-color:#f4f6f9; font-family:Arial,Helvetica,'Segoe UI',sans-serif; -webkit-text-size-adjust:100%; text-size-adjust:100%; }
        table { border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }
        @media only screen and (max-width:620px) {
          .email-container { width:100% !important; margin:0 !important; border-radius:0 !important; }
          .content-cell { padding:24px 20px !important; }
          .header-cell { padding:16px 20px !important; }
          .footer-cell { padding:20px 20px !important; }
        }
      </style>
    </head>
    <body style="margin:0;padding:0;background-color:#f4f6f9;font-family:Arial,Helvetica,'Segoe UI',sans-serif;color:#1e293b;">
      <div style="display:none;font-size:1px;color:#f4f6f9;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
        Website untuk domain ${safeDomain} telah selesai dikonfigurasi dan siap diakses publik.
        &#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
      </div>

      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#f4f6f9" style="background-color:#f4f6f9;table-layout:fixed;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" class="email-container" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;text-align:left;">
              <tr>
                <td class="header-cell" style="padding:20px 32px;border-bottom:1px solid #f1f5f9;background-color:#ffffff;">
                  <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="vertical-align:middle;padding-right:10px;">
                        <img src="https://f005.backblazeb2.com/file/webdagang-client/email-assets/hatitiga-logo-square.png" alt="Logo HatiTiga" width="32" height="32" style="display:block;width:32px;height:32px;border:0;border-radius:6px;" onerror="this.style.display='none'" />
                      </td>
                      <td style="vertical-align:middle;">
                        <span style="font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:17px;font-weight:700;color:#001361;letter-spacing:-0.02em;">HatiTiga</span>
                        <span style="font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:13px;font-weight:500;color:#64748b;margin-left:6px;">| Webdagang.id</span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td class="content-cell" style="padding:32px 32px 28px 32px;background-color:#ffffff;">
                  <h1 style="margin:0 0 16px 0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:20px;font-weight:700;color:#0f172a;line-height:1.35;">
                    Website Anda Telah Aktif
                  </h1>
                  <p style="margin:0 0 16px 0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:15px;line-height:1.6;color:#334155;">
                    Halo <strong>${safeName}</strong>, konfigurasi dan proses publikasi website bisnis Anda untuk domain <strong>${safeDomain}</strong> telah selesai dan saat ini sudah dapat diakses online.
                  </p>

                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:20px 0;border:1px solid #e2e8f0;border-radius:6px;background-color:#f8fafc;">
                    <tr>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#64748b;width:36%;">Alamat Website</td>
                      <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:700;color:#001361;">
                        <a href="${safeUrl}" target="_blank" style="color:#001361;text-decoration:underline;">${safeUrl}</a>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:12px 16px;font-size:14px;color:#64748b;">Status Publikasi</td>
                      <td style="padding:12px 16px;font-size:14px;font-weight:700;color:#059669;">Aktif &bull; Terhubung ke Server</td>
                    </tr>
                  </table>

                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin:26px 0 20px 0;">
                    <tr>
                      <td align="center" bgcolor="#001361" style="border-radius:6px;background-color:#001361;">
                        <a href="${safeDashboardUrl}" target="_blank" style="display:inline-block;padding:13px 28px;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:6px;background-color:#001361;border:1px solid #001361;line-height:1.2;">
                          Kelola Website di Dasbor
                        </a>
                      </td>
                    </tr>
                  </table>

                  <p style="margin:20px 0 16px 0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:14px;line-height:1.6;color:#475569;">
                    Untuk memperbarui data produk, artikel, atau informasi kontak toko Anda, silakan masuk ke dasbor akun. Tim dukungan HatiTiga juga siap membantu jika Anda memerlukan penyesuaian konten.
                  </p>

                  <p style="margin:0;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:14px;line-height:1.5;color:#0f172a;">
                    Salam hangat,<br>
                    <strong style="color:#001361;">Tim HatiTiga</strong><br>
                    <a href="https://webdagang.id" target="_blank" style="color:#64748b;font-size:13px;text-decoration:none;">webdagang.id</a>
                  </p>
                </td>
              </tr>
              <tr>
                <td class="footer-cell" style="padding:24px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;">
                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                    <tr>
                      <td style="font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:12px;line-height:1.6;color:#64748b;">
                        <strong style="color:#334155;">HatiTiga</strong> &bull; Platform Website &amp; Solusi Digital UMKM Indonesia<br>
                        Bantuan: <a href="mailto:halo@webdagang.id" style="color:#001361;text-decoration:none;">halo@webdagang.id</a> &bull; <a href="https://webdagang.id" target="_blank" style="color:#001361;text-decoration:none;">https://webdagang.id</a>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding-top:12px;font-family:Arial,Helvetica,'Segoe UI',sans-serif;font-size:11px;color:#94a3b8;">
                        &copy; 2026 HatiTiga (Webdagang.id). Hak cipta dilindungi.
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    `;

    return sendEmail({
        to,
        subject: `[HatiTiga] Website Anda Telah Aktif - ${safeSubjDomain}`,
        html
    });
}

/**
 * Template Helper: Pengingat Pembayaran Pending (> 24 Jam)
 */
async function sendPendingPaymentReminderEmail({ to, customerName, domainName, totalPrice }) {
    const formattedPrice = Number(totalPrice || 499000).toLocaleString('id-ID');
    const dashboardUrl = escapeMailHtml(process.env.APP_URL || 'https://webdagang.id');
    const safeName = escapeMailHtml(customerName || 'Pelanggan');
    const safeDomain = escapeMailHtml(domainName || '-');
    const safeSubjDomain = stripCrlf(domainName);

    const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Pengingat Pembayaran Website - HatiTiga</title>
      <style>
        body { margin:0; padding:0; background-color:#f8fafc; font-family:Arial,Helvetica,'Segoe UI',sans-serif; color:#1e293b; }
        table { border-collapse:collapse; }
      </style>
    </head>
    <body style="margin:0;padding:0;background-color:#f8fafc;font-family:Arial,Helvetica,'Segoe UI',sans-serif;color:#1e293b;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#f8fafc" style="table-layout:fixed;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;text-align:left;">
              <tr>
                <td style="padding:24px 32px;background-color:#001361;color:#ffffff;">
                  <h2 style="margin:0;font-size:20px;font-weight:700;">HatiTiga <span style="font-size:14px;font-weight:400;opacity:0.8;">| Webdagang.id</span></h2>
                </td>
              </tr>
              <tr>
                <td style="padding:32px;">
                  <h1 style="margin:0 0 16px 0;font-size:18px;font-weight:700;color:#0f172a;">
                    Halo ${safeName}, Selesaikan Pembayaran Website Anda
                  </h1>
                  <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#475569;">
                    Kami melihat Anda telah memesan pembuatan website untuk domain <strong>${safeDomain}</strong>, namun status pembayaran saat ini masih menunggu penyelesaian.
                  </p>
                  <div style="background-color:#f1f5f9;border-left:4px solid #001361;padding:16px;border-radius:6px;margin:20px 0;">
                    <p style="margin:0 0 8px 0;font-size:13px;color:#64748b;">Rincian Pesanan:</p>
                    <p style="margin:0 0 4px 0;font-size:14px;font-weight:700;color:#0f172a;">Domain: ${safeDomain}</p>
                    <p style="margin:0;font-size:15px;font-weight:700;color:#059669;">Total Tagihan: Rp ${formattedPrice}</p>
                  </div>
                  <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#475569;">
                    Segera lakukan konfirmasi transfer atau selesaikan pembayaran agar tim teknis kami dapat langsung merakit dan menerbitkan website bisnis Anda ke internet.
                  </p>
                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin:24px 0;">
                    <tr>
                      <td align="center" bgcolor="#001361" style="border-radius:6px;">
                        <a href="${dashboardUrl}/customer_dashboard.html" target="_blank" style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                          Konfirmasi Pembayaran di Dasbor &rarr;
                        </a>
                      </td>
                    </tr>
                  </table>
                  <p style="margin:20px 0 0 0;font-size:13px;color:#94a3b8;">
                    Butuh bantuan atau ingin membayar lewat metode lain? Hubungi WhatsApp kami di 0878-8888-0000.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    `;

    return sendEmail({
        to,
        subject: `[Pengingat Pembayaran] Website Anda Menunggu Konfirmasi - ${safeSubjDomain}`,
        html
    });
}

/**
 * Template Helper: Peringatan Masa Aktif Layanan / Domain Mendekati Kedaluwarsa
 */
async function sendDomainExpiryReminderEmail({ to, customerName, domainName, daysRemaining, expiryDate }) {
    const dashboardUrl = escapeMailHtml(process.env.APP_URL || 'https://webdagang.id');
    const safeName = escapeMailHtml(customerName || 'Pelanggan');
    const safeDomain = escapeMailHtml(domainName || '-');
    const safeSubjDomain = stripCrlf(domainName);
    const safeDays = escapeMailHtml(daysRemaining);
    const formattedDate = escapeMailHtml(new Date(expiryDate).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }));

    const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Peringatan Masa Aktif Website - HatiTiga</title>
      <style>
        body { margin:0; padding:0; background-color:#f8fafc; font-family:Arial,Helvetica,'Segoe UI',sans-serif; color:#1e293b; }
        table { border-collapse:collapse; }
      </style>
    </head>
    <body style="margin:0;padding:0;background-color:#f8fafc;font-family:Arial,Helvetica,'Segoe UI',sans-serif;color:#1e293b;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#f8fafc" style="table-layout:fixed;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;text-align:left;">
              <tr>
                <td style="padding:24px 32px;background-color:#b91c1c;color:#ffffff;">
                  <h2 style="margin:0;font-size:20px;font-weight:700;">HatiTiga <span style="font-size:14px;font-weight:400;opacity:0.8;">| Webdagang.id</span></h2>
                </td>
              </tr>
              <tr>
                <td style="padding:32px;">
                  <h1 style="margin:0 0 16px 0;font-size:18px;font-weight:700;color:#0f172a;">
                    Penting: Masa Aktif Website ${safeDomain} Tersisa ${safeDays} Hari
                  </h1>
                  <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#475569;">
                    Halo ${safeName}, layanan domain dan hosting website bisnis Anda untuk <strong>${safeDomain}</strong> akan kedaluwarsa pada tanggal <strong>${formattedDate}</strong> (${safeDays} hari lagi).
                  </p>
                  <div style="background-color:#fef2f2;border-left:4px solid #ef4444;padding:16px;border-radius:6px;margin:20px 0;">
                    <p style="margin:0 0 6px 0;font-size:14px;font-weight:700;color:#991b1b;">Hindari Situs Bisnis Offline</p>
                    <p style="margin:0;font-size:13px;line-height:1.5;color:#7f1d1d;">
                      Jika masa aktif berakhir, website Anda tidak dapat diakses oleh calon pembeli dan nama domain Anda berisiko dilepas ke publik.
                    </p>
                  </div>
                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin:24px 0;">
                    <tr>
                      <td align="center" bgcolor="#b91c1c" style="border-radius:6px;">
                        <a href="${dashboardUrl}/customer_dashboard.html" target="_blank" style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                          Perpanjang Layanan Sekarang &rarr;
                        </a>
                      </td>
                    </tr>
                  </table>
                  <p style="margin:20px 0 0 0;font-size:13px;color:#94a3b8;">
                    Perpanjangan tahunan sudah mencakup perpanjangan Domain TLD, Cloud VPS Hosting, dan Sertifikat Keamanan SSL.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    `;

    return sendEmail({
        to,
        subject: `[PENTING] Masa Aktif Website ${safeSubjDomain} Akan Berakhir Dalam ${safeDays} Hari`,
        html
    });
}

module.exports = {
    resend,
    sendEmail,
    sendOrderConfirmationEmail,
    sendAdminNewOrderAlert,
    sendWebsiteLiveEmail,
    sendPendingPaymentReminderEmail,
    sendDomainExpiryReminderEmail
};

