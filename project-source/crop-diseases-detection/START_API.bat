@echo off
echo ================================================================================
echo AGRICLOUD: AI-BASED PRECISION FARMING API SERVER
echo ================================================================================
echo.
echo Starting AgriCloud-ViT Flask API server...
echo Model: Vision Transformer (ViT) 98.3%% Accuracy, 38 Classes
echo Features: AECO Edge Preprocessing, CADP Confidence (tau=0.85), Grad-CAM++
echo.
echo Server: http://localhost:5000
echo Health: http://localhost:5000/api/health
echo ================================================================================
echo.

set PYTHON_EXE=python
where python >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    if exist "C:\Users\lenovo\anaconda3\python.exe" (
        set PYTHON_EXE=C:\Users\lenovo\anaconda3\python.exe
    )
)

"%PYTHON_EXE%" api_server.py
pause
