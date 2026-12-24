@echo off
setlocal
cd /d "%~dp0" || exit /b 1
node "%~dp0run.mjs" %*
set "result=%errorlevel%"
if not "%result%"=="0" if /i not "%~1"=="--no-browser" pause
exit /b %result%
