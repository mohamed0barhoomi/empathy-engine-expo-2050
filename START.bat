@echo off
title Empathy Engine - Future Expo 2050
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo First start: installing, this takes a minute...
  call npm install
)
echo.
echo   Empathy Engine is starting at http://localhost:5210
echo   Keep this window open during the presentation. Close it to stop.
echo.
start "" http://localhost:5210
call npm run dev
pause
