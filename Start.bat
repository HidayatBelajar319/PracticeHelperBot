@echo off
title PracticeHelper Desktop
cd /d "%~dp0"

echo ============================================
echo   PracticeHelper Desktop (terminal mode)
echo   Config panel will open at:
echo   http://127.0.0.1:7788
echo   Close this window to stop the app.
echo ============================================
echo.

if exist "desktop\.running" (
    echo [!] Another instance appears to be running.
    echo     If no browser is open, delete desktop\.running and retry.
    echo.
)

type nul > "desktop\.running"
node desktop\server.js

del "desktop\.running" 2>nul
pause
