@echo off
setlocal EnableExtensions
 title Cracked Ink Studio - Repair Permanent AI Startup
set "PKG=%~dp0"
set "AI_HOME=%LOCALAPPDATA%\CrackedInkStudio\AI_Engine"
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
echo =====================================================
echo  CRACKED INK STUDIO - AI STARTUP REPAIR
echo =====================================================
echo.
if not exist "%AI_HOME%\.venv\Scripts\python.exe" (
  echo ERROR: Permanent Python environment was not found:
  echo %AI_HOME%\.venv\Scripts\python.exe
  echo.
  echo The previous setup may not have completed dependency installation.
  echo Please send this screen before reinstalling anything.
  pause
  exit /b 1
)
if not exist "%AI_HOME%\server.py" copy /y "%PKG%server.py" "%AI_HOME%\server.py" >nul
if not exist "%AI_HOME%\server.py" (
  echo ERROR: server.py is missing from the permanent AI folder.
  pause
  exit /b 1
)
copy /y "%PKG%server.py" "%AI_HOME%\server.py" >nul
copy /y "%PKG%launcher.vbs" "%AI_HOME%\launcher.vbs" >nul
(
 echo @echo off
 echo title Cracked Ink Studio - Local AI Engine
 echo cd /d "%AI_HOME%"
 echo if not exist ".venv\Scripts\python.exe" ^(
 echo   echo ERROR: Python environment missing.
 echo   pause
 echo   exit /b 1
 echo ^)
 echo ".venv\Scripts\python.exe" server.py
 echo echo.
 echo echo AI server stopped. Read any error above.
 echo pause
) > "%AI_HOME%\START_AI_NOW.bat"
if not exist "%AI_HOME%\launcher.vbs" (
  echo ERROR: launcher.vbs could not be installed.
  pause
  exit /b 1
)
(
 echo @echo off
 echo title Cracked Ink Studio - Local AI Engine
 echo cd /d "%AI_HOME%"
 echo ".venv\Scripts\python.exe" server.py
 echo echo.
 echo echo AI server stopped. Read any error above.
 echo pause
) > "%AI_HOME%\RUN_AI_VISIBLE.bat"
if not exist "%STARTUP%" mkdir "%STARTUP%"
if errorlevel 1 (
  echo ERROR: Cannot access the current user's Startup folder.
  pause
  exit /b 1
)
set "SHORTCUT=%STARTUP%\Cracked Ink Studio AI.lnk"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$w=New-Object -ComObject WScript.Shell; $s=$w.CreateShortcut($env:SHORTCUT); $s.TargetPath=$env:WINDIR+'\System32\wscript.exe'; $s.Arguments='"' + $env:AI_HOME + '\\launcher.vbs' + '"'; $s.WorkingDirectory=$env:AI_HOME; $s.WindowStyle=7; $s.Save()"
if errorlevel 1 (
  echo ERROR: Could not create the Startup shortcut.
  pause
  exit /b 1
)
echo.
echo Startup shortcut created for this Windows user.
echo Existing Python packages and model files were not reinstalled or deleted.
echo.
echo Starting AI server in a visible window for the first test...
start "Cracked Ink Studio AI" "%AI_HOME%\RUN_AI_VISIBLE.bat"
echo.
echo Wait 10-20 seconds, then open http://127.0.0.1:8765/health
 echo.
echo If health does not respond, send a screenshot of the AI server window.
pause
endlocal
