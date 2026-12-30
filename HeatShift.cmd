@echo off
cd /d "%~dp0"
if not exist "frontend\dist\index.html" goto setup
if not exist ".venv\Scripts\python.exe" goto setup
setlocal
set "port=8137"
if "%~1"=="--test" set "port=8138"
echo Open HeatShift at http://127.0.0.1:%port%
".venv\Scripts\python.exe" -m uvicorn backend.app.main:app --host 127.0.0.1 --port %port%
if errorlevel 1 pause
exit /b
:setup
echo Follow the installation steps in README.md before starting the demo.
pause
