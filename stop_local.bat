@echo off
title Hentikan Server Lokal Webdagang.id
echo Menghentikan proses node di port 3000 dan 5000...

for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000" ^| findstr "LISTENING"') do taskkill /F /PID %%a 2>nul
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5000" ^| findstr "LISTENING"') do taskkill /F /PID %%a 2>nul

echo Server lokal berhasil dihentikan.
pause
