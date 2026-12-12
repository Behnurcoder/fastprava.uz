@echo off
set SCRIPT_DIR=%~dp0
echo ==========================================================
echo   FASTPRAVA.UZ - LMS PLATFORMASI ISHGA TUSHIRILMOQDA...
echo ==========================================================

rem Database: MongoDB Atlas (MONGODB_URI in .env). Apply migrations first.
pushd "%SCRIPT_DIR%backend"
.venv\Scripts\python.exe manage.py migrate --noinput
if errorlevel 1 (
  echo MongoDB Atlas'ga ulanib bo'lmadi - .env dagi MONGODB_URI ni tekshiring.
  popd
  pause
  exit /b 1
)
popd

start "FastPrava Backend (Django)" cmd /k "set DEBUG=True && cd /d %SCRIPT_DIR%backend && .venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000"
start "FastPrava Frontend (Vite React)" cmd /k "cd /d %SCRIPT_DIR%frontend && npm run dev -- --host"

echo Platforma yangi oynalarda ishga tushirildi!
echo Frontend: http://localhost:5173
echo Backend:  http://localhost:8000/api
pause
