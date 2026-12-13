#!/bin/bash
# ==============================================================================
# HatiTiga Web Solutions (Webdagang.id) — Automated Daily Webroot Backup
# 
# Usage via crontab (Run daily at 02:00 AM):
#   0 2 * * * /bin/bash /www/server/hatitiga/vps-deploy-agent/scripts/backup_sites.sh >> /www/backup/sites/backup.log 2>&1
# ==============================================================================

set -euo pipefail

# Konfigurasi Direktori
WWWROOT_DIR="/www/wwwroot"
BACKUP_DIR="/www/backup/sites"
LOG_FILE="${BACKUP_DIR}/backup.log"
RETENTION_DAYS=3

# Buat direktori backup jika belum ada
mkdir -p "${BACKUP_DIR}"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
ARCHIVE_NAME="sites_backup_${TIMESTAMP}.tar.gz"
TARGET_FILE="${BACKUP_DIR}/${ARCHIVE_NAME}"

echo "========================================================"
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Memulai proses backup webroot..."
echo "Sumber Direktori : ${WWWROOT_DIR}"
echo "Target Berkas    : ${TARGET_FILE}"

if [ ! -d "${WWWROOT_DIR}" ]; then
    echo "[ERROR] Direktori ${WWWROOT_DIR} tidak ditemukan! Backup dibatalkan."
    exit 1
fi

# Hitung jumlah domain kustomer
DOMAIN_COUNT=$(find "${WWWROOT_DIR}" -mindepth 1 -maxdepth 1 -type d | grep '\.' | wc -l || true)
echo "Terdeteksi ${DOMAIN_COUNT} domain klien di webroot."

# Mengompresi seluruh isi wwwroot dengan gzip
tar -czf "${TARGET_FILE}" -C "${WWWROOT_DIR}" .

FILE_SIZE=$(du -h "${TARGET_FILE}" | cut -f1)
echo "[SUCCESS] Backup berhasil dibuat! Ukuran arsip: ${FILE_SIZE}"

# Unggah salinan offsite ke Backblaze B2 (jika dikonfigurasi)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if command -v node >/dev/null 2>&1 && [ -f "${SCRIPT_DIR}/upload-backup-b2.js" ]; then
    node "${SCRIPT_DIR}/upload-backup-b2.js" "${TARGET_FILE}" || true
fi

# Rotasi pembersihan backup lawas (> 3 hari)
echo "Membersihkan arsip backup yang berusia lebih dari ${RETENTION_DAYS} hari..."
DELETED_COUNT=$(find "${BACKUP_DIR}" -name "sites_backup_*.tar.gz" -type f -mtime +${RETENTION_DAYS} | wc -l || true)
find "${BACKUP_DIR}" -name "sites_backup_*.tar.gz" -type f -mtime +${RETENTION_DAYS} -delete
echo "Selesai. ${DELETED_COUNT} arsip lama dibersihkan."
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Selesai dengan sukses."
echo "========================================================"
