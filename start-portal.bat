@echo off
title UpVolt CFO Portal
echo ========================================================
echo   Starting UpVolt CFO and Financial Operations Portal
echo ========================================================
echo.

set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"

echo Checking node environment...
node -v
if %ERRORLEVEL% NEQ 0 (
    echo Error: Node.js was not found in PATH or %LOCALAPPDATA%\Programs\nodejs.
    pause
    exit /b 1
)

echo.
echo Launching UpVolt CFO Portal on http://localhost:3000 (API on :5000)...
echo.
npm run dev
pause
