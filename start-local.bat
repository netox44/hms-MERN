@echo off
setlocal
set "ROOT=%~dp0"

if not exist "%ROOT%backend\node_modules" (
  echo Backend dependencies are missing. Run npm ci inside the backend folder first.
  pause
  exit /b 1
)
if not exist "%ROOT%frontend\node_modules" (
  echo Frontend dependencies are missing. Run npm ci inside the frontend folder first.
  pause
  exit /b 1
)

start "Grandelle Backend" /D "%ROOT%backend" cmd /k "npm run dev"
timeout /t 2 /nobreak >nul
start "Grandelle Frontend" /D "%ROOT%frontend" cmd /k "npm run dev"

echo.
echo Grandelle is starting locally.
echo Frontend: http://localhost:5173
echo API health: http://localhost:5000/api/health
echo.
endlocal
