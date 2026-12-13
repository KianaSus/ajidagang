// =========================================================================
// ⏰ WEBDAGANG.ID — AUTONOMOUS REMINDER & SRE HEALTHCHECK SCHEDULER
// =========================================================================
// 1. Pengingat Pembayaran Pending (> 24 Jam)
// 2. Pengingat Masa Aktif Domain & Layanan Klien (H-30, H-7, H-1)
// 3. Heartbeat Watcher: Monitoring Uptime VPS Deploy Agent dengan Alert Otomatis
// =========================================================================

const cron = require('node-cron');
const { 
    sendPendingPaymentReminderEmail, 
    sendDomainExpiryReminderEmail,
    sendAdminNewOrderAlert
} = require('../utils/mailer');
const { calculateOrderTotal } = require('./pricing-service');

let isAgentCurrentlyOffline = false;

/**
 * 1. Pengecekan & Pengiriman Email Pengingat Pembayaran Pending (> 24 Jam)
 */
async function processPendingPaymentReminders(supabaseAdmin) {
    try {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { data: pendingProjects, error } = await supabaseAdmin
            .from('projects')
            .select('*')
            .in('status', ['payment_review', 'pending'])
            .lt('created_at', twentyFourHoursAgo);

        if (error) {
            console.error('[SCHEDULER] Gagal mengambil data pesanan pending:', error.message);
            return { success: false, error: error.message };
        }

        if (!pendingProjects || pendingProjects.length === 0) {
            console.log('[SCHEDULER] Tidak ada pesanan pending > 24 jam yang memerlukan pengingat.');
            return { success: true, count: 0 };
        }

        let sentCount = 0;
        const now = Date.now();

        for (const project of pendingProjects) {
            if (!project.owner_email || !project.owner_email.includes('@')) continue;

            const liveContent = project.live_content || {};
            const lastSent = liveContent.payment_reminder_sent_at ? new Date(liveContent.payment_reminder_sent_at).getTime() : 0;
            
            // Hindari spam: jangan kirim pengingat jika sudah dikirim dalam 72 jam terakhir
            if (now - lastSent < 72 * 60 * 60 * 1000) {
                continue;
            }

            console.log(`[SCHEDULER] Mengirim email pengingat pembayaran ke: ${project.owner_email} (${project.domain_name})`);

            try {
                await sendPendingPaymentReminderEmail({
                    to: project.owner_email,
                    customerName: project.business_name || 'Pelanggan',
                    domainName: project.domain_name,
                    totalPrice: liveContent.amount || calculateOrderTotal({ domainExt: '.' + (project.domain_name || 'site.com').split('.').slice(1).join('.'), durationYears: liveContent.durationYears || 1 }).amount
                });

                // Catat timestamp pengiriman di live_content agar schema-resilient
                liveContent.payment_reminder_sent_at = new Date().toISOString();
                await supabaseAdmin
                    .from('projects')
                    .update({ live_content: liveContent })
                    .eq('id', project.id);

                sentCount++;
            } catch (mailErr) {
                console.error(`[SCHEDULER] Gagal kirim email pengingat ke ${project.owner_email}:`, mailErr.message);
            }
        }

        console.log(`[SCHEDULER] Selesai: ${sentCount} email pengingat pembayaran berhasil diproses.`);
        return { success: true, count: sentCount };
    } catch (err) {
        console.error('[SCHEDULER] Exception processPendingPaymentReminders:', err);
        return { success: false, error: err.message };
    }
}

/**
 * 1b. Auto-Cancel / Expire Pesanan Transfer Manual Melewati Batas Waktu (ToS Pasal 5.3: 2x24 Jam)
 */
async function expireOverdueManualTransfers(supabaseAdmin) {
    try {
        const nowIso = new Date().toISOString();
        const nowMs = Date.now();
        const q = supabaseAdmin
            .from('projects')
            .select('id, domain_name, owner_email, status, payment_deadline, live_content, created_at');
        const res = (q && typeof q.eq === 'function')
            ? await q.eq('status', 'awaiting_transfer')
            : await q;

        if (res && res.error) {
            return { success: false, error: res.error.message, expiredCount: 0 };
        }

        const rows = (res && Array.isArray(res.data)) ? res.data : [];
        let expiredCount = 0;

        for (const p of rows) {
            if (!p || p.status !== 'awaiting_transfer') continue;
            const rawDeadline = p.payment_deadline || p.live_content?.paymentDeadline || null;
            let deadlineMs = rawDeadline ? Date.parse(rawDeadline) : NaN;
            if (Number.isNaN(deadlineMs) && p.created_at) {
                deadlineMs = Date.parse(p.created_at) + (48 * 60 * 60 * 1000);
            }
            if (!Number.isNaN(deadlineMs) && deadlineMs < nowMs) {
                const { error: upErr } = await supabaseAdmin
                    .from('projects')
                    .update({
                        status: 'payment_expired',
                        updated_at: nowIso
                    })
                    .eq('id', p.id);
                if (!upErr) {
                    expiredCount++;
                }
            }
        }

        return { success: true, expiredCount };
    } catch (err) {
        console.error('[SCHEDULER] Exception expireOverdueManualTransfers:', err);
        return { success: false, error: err.message, expiredCount: 0 };
    }
}

/**
 * 2. Pengecekan & Pengiriman Peringatan Masa Aktif Domain Klien (H-30, H-7, H-1)
 */
async function processDomainExpiryReminders(supabaseAdmin) {
    try {
        const { data: liveProjects, error } = await supabaseAdmin
            .from('projects')
            .select('*')
            .eq('status', 'live_active');

        if (error) {
            console.error('[SCHEDULER] Gagal mengambil data live projects:', error.message);
            return { success: false, error: error.message };
        }

        if (!liveProjects || liveProjects.length === 0) {
            return { success: true, count: 0 };
        }

        let sentCount = 0;
        const now = Date.now();

        for (const project of liveProjects) {
            if (!project.owner_email || !project.owner_email.includes('@')) continue;

            // Hitung tanggal kedaluwarsa: expires_at, live_content.serviceExpiresAt, atau created_at + durationYears
            let expiryDate;
            if (project.expires_at || project.live_content?.serviceExpiresAt) {
                expiryDate = new Date(project.expires_at || project.live_content.serviceExpiresAt);
            } else {
                const durYears = parseInt(project.live_content?.durationYears, 10) || 1;
                expiryDate = new Date(project.created_at);
                expiryDate.setFullYear(expiryDate.getFullYear() + durYears);
            }

            const diffTime = expiryDate.getTime() - now;
            const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            const liveContent = project.live_content || {};

            let shouldSend = false;
            let reminderType = '';

            // Tahap H-30 (Tersisa antara 21 s/d 30 hari)
            if (daysRemaining <= 30 && daysRemaining > 20 && !liveContent.reminder_30d_sent) {
                shouldSend = true;
                reminderType = 'reminder_30d_sent';
            } 
            // Tahap H-7 (Tersisa antara 2 s/d 7 hari)
            else if (daysRemaining <= 7 && daysRemaining > 2 && !liveContent.reminder_7d_sent) {
                shouldSend = true;
                reminderType = 'reminder_7d_sent';
            } 
            // Tahap H-1 (Tersisa 0 s/d 1 hari)
            else if (daysRemaining <= 1 && daysRemaining >= 0 && !liveContent.reminder_1d_sent) {
                shouldSend = true;
                reminderType = 'reminder_1d_sent';
            }

            if (shouldSend) {
                console.log(`[SCHEDULER] Mengirim peringatan perpanjangan (${daysRemaining} hari lagi) ke: ${project.owner_email} (${project.domain_name})`);

                try {
                    await sendDomainExpiryReminderEmail({
                        to: project.owner_email,
                        customerName: project.business_name || 'Pelanggan',
                        domainName: project.domain_name,
                        daysRemaining: daysRemaining,
                        expiryDate: expiryDate.toISOString()
                    });

                    liveContent[reminderType] = new Date().toISOString();
                    await supabaseAdmin
                        .from('projects')
                        .update({ live_content: liveContent })
                        .eq('id', project.id);

                    sentCount++;
                } catch (mailErr) {
                    console.error(`[SCHEDULER] Gagal kirim email perpanjangan ke ${project.owner_email}:`, mailErr.message);
                }
            }
        }

        return { success: true, count: sentCount };
    } catch (err) {
        console.error('[SCHEDULER] Exception processDomainExpiryReminders:', err);
        return { success: false, error: err.message };
    }
}

/**
 * 3. Watcher Telemetri: Cek Heartbeat VPS Deploy Agent & Log ke Console jika Down
 */
async function checkAgentHeartbeat(supabaseAdmin) {
    try {
        const { data: heartbeat, error } = await supabaseAdmin
            .from('agent_heartbeat')
            .select('*')
            .eq('agent_id', 'linux-mint-vps-01')
            .maybeSingle();

        if (error || !heartbeat) {
            return;
        }

        const lastPing = new Date(heartbeat.last_ping_at).getTime();
        const diffMs = Date.now() - lastPing;
        const THREE_MINUTES = 3 * 60 * 1000;

        if (diffMs > THREE_MINUTES) {
            const minutesLate = Math.floor(diffMs / 60000);
            if (!isAgentCurrentlyOffline) {
                isAgentCurrentlyOffline = true;
                console.warn(`⚠️ [SRE WATCHER] VPS Deploy Agent (${heartbeat.agent_id}) terdeteksi OFFLINE / Terputus selama ${minutesLate} menit.`);
                if (typeof sendAdminNewOrderAlert === 'function') {
                    sendAdminNewOrderAlert({
                        adminEmail: process.env.ADMIN_ALERT_EMAIL || 'admin@webdagang.id',
                        customerEmail: 'sre-monitor@webdagang.id',
                        customerName: `[SRE ALERT] VPS Deploy Agent OFFLINE (${minutesLate}m)`,
                        domainName: heartbeat.agent_id,
                        totalPrice: 0
                    }).catch(() => {});
                }
            }
        } else if (isAgentCurrentlyOffline) {
            isAgentCurrentlyOffline = false;
            console.log(`✅ [SRE WATCHER] VPS Deploy Agent (${heartbeat.agent_id}) kembali ONLINE.`);
        }
    } catch (err) {
        console.warn('[SCHEDULER] Heartbeat watcher warning:', err.message);
    }
}

/**
 * Inisialisasi Seluruh Scheduler Latar Belakang
 */
function initScheduler(supabaseAdmin) {
    if (!supabaseAdmin) {
        console.warn('⚠️ [SCHEDULER] Supabase client tidak tersedia, scheduler dilewati.');
        return;
    }

    // 1. Cron Job Harian Pukul 09:00 WIB (02:00 UTC): Pengingat Pembayaran & Perpanjangan
    // Pola cron: '0 2 * * *' (Setiap hari pukul 02:00 UTC / 09:00 WIB)
    cron.schedule('0 2 * * *', async () => {
        console.log('⏰ [CRON DAILY] Menjalankan pengecekan pengingat harian...');
        await processPendingPaymentReminders(supabaseAdmin);
        await processDomainExpiryReminders(supabaseAdmin);
    });

    // 1b. Cron Job Setiap Jam: Pembatalan otomatis pesanan transfer melewati deadline 48 jam
    cron.schedule('0 * * * *', async () => {
        await expireOverdueManualTransfers(supabaseAdmin);
    });

    // 2. Cron Job Setiap 2 Menit: Healthcheck Uptime Agent VPS
    cron.schedule('*/2 * * * *', async () => {
        await checkAgentHeartbeat(supabaseAdmin);
    });

    console.log('⚡ [SCHEDULER] Background Worker Aktif:');
    console.log('   - Pengingat Pembayaran (>24h) & Perpanjangan Domain: Setiap Hari 09:00 WIB');
    console.log('   - Kedaluwarsa Pesanan Transfer Manual (48h): Setiap Jam');
    console.log('   - Uptime Heartbeat Watcher (Console Telemetry): Setiap 2 Menit');
}

module.exports = {
    initScheduler,
    processPendingPaymentReminders,
    processDomainExpiryReminders,
    expireOverdueManualTransfers,
    checkAgentHeartbeat
};
