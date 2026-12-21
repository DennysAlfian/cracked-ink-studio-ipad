@echo off
setlocal
title Cracked Ink Studio - GPU Diagnostic
set "AI_HOME=%LOCALAPPDATA%\CrackedInkStudio\AI_Engine"
set "PY=%AI_HOME%\.venv\Scripts\python.exe"
if not exist "%PY%" (
  echo Permanent AI Python environment not found:
  echo %PY%
  echo.
  echo Do not reinstall yet. Send this screen.
  pause
  exit /b 1
)
echo Running diagnostics with the EXISTING permanent AI environment...
echo No packages will be installed, removed, or changed.
echo.
"%PY%" "%~dp0GPU_DIAGNOSTIC.py"
endlocal
