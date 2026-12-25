@echo off
setlocal
cd /d "%~dp0"
node scripts\desktop.mjs
if errorlevel 1 (
  pause
  exit /b 1
)
start "" "%LOCALAPPDATA%\Programs\DeepSeek Harness\DeepSeek Harness.exe"
