@echo off
title Webdagang.id Local Launcher
echo ==================================================
echo   Memulai Webdagang.id di Lingkungan Lokal
echo ==================================================
echo.

REM Jalankan backend di window terpisah
start "Webdagang Backend API (Port 5000)" cmd /k "cd /d %~dp0backend && node index.js"

REM Jalankan frontend di window terpisah
start "Webdagang Frontend (Port 3000)" cmd /k "cd /d %~dp0 && node serve_frontend.js"

echo Server berhasil diluncurkan:
echo - Frontend Web : http://localhost:3000
echo - Backend API  : http://localhost:5000
echo.
timeout /t 2 >nul
start http://localhost:3000
