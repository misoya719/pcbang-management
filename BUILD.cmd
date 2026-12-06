@echo off
cd /d "%~dp0"
where npm >nul 2>nul || (echo Install Node.js LTS first. & pause & exit /b 1)
call npm install || (pause & exit /b 1)
call npm run build
pause
