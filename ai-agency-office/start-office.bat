@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install it from https://nodejs.org/
  pause
  exit /b 1
)
start "" http://localhost:3456
:loop
node server.js
echo الخادم توقف. إعادة التشغيل خلال 5 ثوان...
timeout /t 5 /nobreak >nul
goto loop
