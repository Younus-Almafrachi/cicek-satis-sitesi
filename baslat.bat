@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================
echo    43Cicek Sunucusu Baslatiliyor...
echo ========================================
echo.

if not exist "node_modules" (
  echo Gerekli paketler yukleniyor...
  call npm.cmd install
  echo.
)

echo Magaza Adresi : http://localhost:4343
echo Yonetici Paneli: http://localhost:4343/admin.html
echo (Kapatmak icin bu pencereyi kapatin veya Ctrl+C basin)
echo.

start "" http://localhost:4343
node server.js

echo.
pause
