@echo off
set SCRIPT_DIR=%~dp0
echo ==========================================================
echo   FASTPRAVA.UZ - LMS PLATFORMASI ISHGA TUSHIRILMOQDA...
echo ==========================================================

rem Start the project-local PostgreSQL first (creates it on the first run)
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%scripts\local_postgres.ps1"
if errorlevel 1 (
  echo PostgreSQL ishga tushmadi - yuqoridagi xabarni o'qing.
  pause
  exit /b 1
)

start "FastPrava Backend (Django)" cmd /k "set DEBUG=True && cd /d %SCRIPT_DIR%backend && .venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000"
start "FastPrava Frontend (Vite React)" cmd /k "cd /d %SCRIPT_DIR%frontend && npm run dev -- --host"

echo Platforma yangi oynalarda ishga tushirildi!
echo Frontend: http://localhost:5173
echo Backend:  http://localhost:8000/api
pause
