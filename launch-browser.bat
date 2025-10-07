@echo off
echo.
echo ====================================================
echo    Meet Your Age - Quick Browser Launcher
echo ====================================================
echo.

echo Opening Meet Your Age in your default browser...
echo.

REM Try to open with different browsers
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    echo Using Google Chrome...
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "file:///%CD%/index.html"
) else if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    echo Using Google Chrome...
    start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "file:///%CD%/index.html"
) else if exist "%ProgramFiles%\Mozilla Firefox\firefox.exe" (
    echo Using Firefox...
    start "" "%ProgramFiles%\Mozilla Firefox\firefox.exe" "file:///%CD%/index.html"
) else if exist "%ProgramFiles(x86)%\Mozilla Firefox\firefox.exe" (
    echo Using Firefox...
    start "" "%ProgramFiles(x86)%\Mozilla Firefox\firefox.exe" "file:///%CD%/index.html"
) else (
    echo Opening with default browser...
    start "" "file:///%CD%/index.html"
)

echo.
echo ====================================================
echo    IMPORTANT NOTES:
echo ====================================================
echo.
echo 1. Backend Server Status: Currently Offline
echo    - The Node.js backend is not running
echo    - App will use offline/demo mode
echo.
echo 2. Demo Mode Features:
echo    - ✅ Frontend UI fully functional
echo    - ✅ Demo login/signup (any email + password)
echo    - ✅ Sample profiles from RandomUser API
echo    - ✅ Local storage for demo data
echo    - ❌ Real-time messaging (requires backend)
echo    - ❌ Persistent data (requires MongoDB)
echo.
echo 3. To Enable Full Features:
echo    - Install and start MongoDB
echo    - Run: cd backend ^&^& npm start
echo    - Refresh the browser
echo.
echo ====================================================
echo.

pause