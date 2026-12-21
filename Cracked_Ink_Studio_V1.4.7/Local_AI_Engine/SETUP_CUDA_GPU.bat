@echo off
setlocal EnableExtensions
title Cracked Ink Studio - NVIDIA CUDA Setup
set "AI_HOME=%LOCALAPPDATA%\CrackedInkStudio\AI_Engine"
set "PY=%AI_HOME%\.venv\Scripts\python.exe"
echo =====================================================
echo  CRACKED INK STUDIO V1.4.7 - NVIDIA GPU SETUP
echo =====================================================
if not exist "%PY%" (
 echo AI virtual environment not found. Run SETUP_PERMANENT_AI.bat first.
 pause
 exit /b 1
)
echo.
echo This installs the CUDA-enabled PyTorch build for NVIDIA GPUs.
echo GTX 1650 4GB will use conservative 64/48/32 pixel tiles.
echo CPU fallback is intentionally disabled for AI upscaling.
echo.
"%PY%" -m pip uninstall -y torch torchvision
if errorlevel 1 goto failed
for /f %%V in ('"%PY%" -c "import sys; print(sys.version_info.minor)"') do set "PY_MINOR=%%V"
if "%PY_MINOR%"=="13" (
 "%PY%" -m pip install torch==2.7.1+cu128 torchvision==0.22.1+cu128 --index-url https://download.pytorch.org/whl/cu128
) else (
 "%PY%" -m pip install torch==2.6.0+cu124 torchvision==0.21.0+cu124 --index-url https://download.pytorch.org/whl/cu124
)
if errorlevel 1 goto failed
copy /y "%~dp0server.py" "%AI_HOME%\server.py" >nul
echo.
echo CUDA PyTorch installation completed.
echo Restart Cracked Ink Studio AI, then check /health for cuda_available true.
pause
exit /b 0
:failed
echo.
echo CUDA installation failed. Check Python version and NVIDIA driver.
pause
exit /b 1
