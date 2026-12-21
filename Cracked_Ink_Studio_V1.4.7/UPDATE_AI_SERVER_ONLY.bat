@echo off
setlocal EnableExtensions
title Cracked Ink Studio V1.4.5 - Update AI Server Only
set "AI_HOME=%LOCALAPPDATA%\CrackedInkStudio\AI_Engine"
echo ==========================================================
echo  CRACKED INK STUDIO V1.4.5 - SERVER-ONLY UPDATE
echo ==========================================================
echo.
if not exist "%AI_HOME%\.venv\Scripts\python.exe" (
  echo ERROR: Existing permanent AI environment was not found:
  echo %AI_HOME%\.venv\Scripts\python.exe
  echo.
  echo Nothing was changed. Do not reinstall; send this screen.
  pause
  exit /b 1
)
echo IMPORTANT:
echo 1. Close the currently running black AI server window first.
echo 2. Do NOT delete the permanent AI Engine folder.
echo 3. This update copies server files only. It does not reinstall packages.
echo.
pause
copy /y "%~dp0Local_AI_Engine\server.py" "%AI_HOME%\server.py" >nul
if errorlevel 1 (
  echo ERROR: Could not copy updated server.py.
  pause
  exit /b 1
)
copy /y "%~dp0Local_AI_Engine\GPU_DIAGNOSTIC.py" "%AI_HOME%\GPU_DIAGNOSTIC.py" >nul
if errorlevel 1 (
  echo WARNING: Diagnostic script could not be copied.
)
(
 echo @echo off
 echo title Cracked Ink Studio V1.4.5 - Local AI Engine
 echo cd /d "%AI_HOME%"
 echo ".venv\Scripts\python.exe" server.py
 echo echo.
 echo echo AI server stopped. Read any error above.
 echo pause
) > "%AI_HOME%\RUN_AI_VISIBLE.bat"
echo.
echo Server files updated. Existing Python packages and model weights were preserved.
echo Starting updated AI server...
start "Cracked Ink Studio V1.4.5 AI" "%AI_HOME%\RUN_AI_VISIBLE.bat"
echo.
echo After the server starts, open:
echo http://127.0.0.1:8765/health
echo.
echo Then run GPU_DIAGNOSTIC.bat from this extracted folder and send its output.
pause
endlocal
