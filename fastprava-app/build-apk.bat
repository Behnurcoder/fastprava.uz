@echo off
cd /d "%~dp0android"
echo APK yigilmoqda...
call gradlew.bat assembleDebug
if %errorlevel% neq 0 (
  echo Xatolik yuz berdi!
  pause
  exit /b %errorlevel%
)
copy /Y "app\build\outputs\apk\debug\app-debug.apk" "%~dp0fastprava-debug.apk"
echo Tayyor! APK fayli: %~dp0fastprava-debug.apk
pause
