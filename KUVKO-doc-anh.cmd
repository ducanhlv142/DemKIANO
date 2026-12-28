@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Máy chưa có Node.js. Cài bản LTS tại https://nodejs.org rồi bấm đúp lại tệp này.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo Lần đầu chạy từ mã nguồn, đang dựng app...
  call npm install || (pause & exit /b 1)
  call npm run build || (pause & exit /b 1)
)
node omr\server.mjs --open %*
if errorlevel 1 pause
