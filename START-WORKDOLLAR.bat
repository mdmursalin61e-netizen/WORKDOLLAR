@echo off
cd /d "%~dp0"
echo =======================================
echo   WorkDollar - Local Demo Marketplace
echo =======================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 20 or later first.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing project packages for the first run...
  call npm install
  if errorlevel 1 (
    echo Package installation failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)
echo Starting WorkDollar at http://localhost:3000
call npm run dev
pause
