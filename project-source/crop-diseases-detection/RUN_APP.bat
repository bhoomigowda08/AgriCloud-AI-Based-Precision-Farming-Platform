@echo off
title AgriCloud Servers (Flask + Vite)
echo ================================================================================
echo Starting AgriCloud Services...
echo ================================================================================

cd /d "c:\Users\lenovo\OneDrive\Desktop\major project\crop-diseases-detection"

echo Starting Backend API on http://localhost:5000 ...
start "AgriCloud Backend (Port 5000)" cmd /k "C:\Users\lenovo\anaconda3\python.exe api_server.py"

timeout /t 2 /nobreak >nul

echo Starting Frontend Dev Server on http://localhost:5173 ...
start "AgriCloud Frontend (Port 5173)" cmd /k "npm run dev"

echo.
echo ================================================================================
echo Both servers started!
echo Frontend: http://localhost:5173
echo Backend API: http://localhost:5000
echo ================================================================================
pause
