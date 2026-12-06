@echo off
title PracticeHelperBot — Stop
cd /d "%~dp0"

if not exist "bot.pid" (
    echo [!] No PID file found. Bot may not be running.
    pause
    exit /b
)

set /p PID=<bot.pid
if "%PID%"=="" (
    echo [!] PID file is empty.
    pause
    exit /b
)

echo [.] Stopping bot (PID %PID%)...
node cli.js stop

timeout /t 3 /nobreak >nul

if exist "bot.pid" (
    echo [!] Bot still running, force killing...
    taskkill /F /PID %PID% >nul 2>&1
    echo [+] Force killed.
) else (
    echo [+] Bot stopped gracefully.
)

pause