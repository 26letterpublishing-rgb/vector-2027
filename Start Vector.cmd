@echo off
title VECTOR - local server
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install it from https://nodejs.org ^(LTS^), then try again.
  pause
  exit /b 1
)
node server.js
echo.
echo VECTOR has stopped.
pause
