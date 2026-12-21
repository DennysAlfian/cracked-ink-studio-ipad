@echo off
setlocal
set "AI_HOME=%LOCALAPPDATA%\CrackedInkStudio\AI_Engine"
if not exist "%AI_HOME%\launcher.vbs" (
  echo Permanent AI Engine has not been installed. Run SETUP_PERMANENT_AI.bat from the extracted package first.
  pause
  exit /b 1
)
start "" wscript.exe "%AI_HOME%\launcher.vbs"
endlocal
