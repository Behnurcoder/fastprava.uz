# FASTPRAVA.UZ - Local Development Server Launcher (PowerShell)
$ScriptDir = $PSScriptRoot

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  FASTPRAVA.UZ — LMS PLATFORMASI ISHGA TUSHIRILMOQDA...   " -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

# 0. Database: MongoDB Atlas (MONGODB_URI in .env). Apply migrations first.
Push-Location "$ScriptDir\backend"
.\.venv\Scripts\python.exe manage.py migrate --noinput
Pop-Location

# 1. Start Backend in separate window
Write-Host "[1/2] Django REST API server ishga tushirilmoqda (Port 8000)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:DEBUG='True'; cd '$ScriptDir\backend'; .\.venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000"

# 2. Start Frontend in separate window
Write-Host "[2/2] React Vite Frontend ishga tushirilmoqda (Port 5173)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ScriptDir\frontend'; npm run dev -- --host"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Platforma muvaffaqiyatli ishga tushirildi!             " -ForegroundColor Green
Write-Host "  • Frontend:   http://localhost:5173                    " -ForegroundColor White
Write-Host "  • Backend:    http://localhost:8000/api                " -ForegroundColor White
Write-Host "  • Django DB:  http://localhost:8000/django-admin       " -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Cyan
