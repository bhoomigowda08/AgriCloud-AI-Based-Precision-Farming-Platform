@echo off
title AgriCloud Precision Farming Platform
echo ================================================================================
echo   AgriCloud: AI-Based Precision Farming Platform for Crop Disease Prediction
echo   New Horizon College of Engineering, Bengaluru
echo ================================================================================
echo.

cd /d "%~dp0crop-diseases-detection"

set PYTHON_EXE=python
where python >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    if exist "C:\Users\lenovo\anaconda3\python.exe" (
        set PYTHON_EXE=C:\Users\lenovo\anaconda3\python.exe
    )
set "GEMINI_MODEL=gemini-3-flash-preview"
)
set "GEMINI_MODEL=gemini-3-flash-preview"

echo [1/2] Starting AgriCloud-ViT Backend API Server on http://localhost:5000 ...
start "AgriCloud Backend API (Port 5000)" cmd /k ""%PYTHON_EXE%" api_server.py"

echo [2/2] Starting AgriCloud Frontend Web App on http://localhost:5173 ...
start "AgriCloud Frontend (Port 5173)" cmd /k "npm run dev"

echo.
echo ================================================================================
echo   Both services started!
echo   Frontend Dashboard: http://localhost:5173
echo   Backend API Health: http://localhost:5000/api/health
echo ================================================================================
