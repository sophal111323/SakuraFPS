@echo off
setlocal
cd /d "%~dp0" || exit /b 1
node --env-file-if-exists=.env connect.mjs
if errorlevel 1 pause
