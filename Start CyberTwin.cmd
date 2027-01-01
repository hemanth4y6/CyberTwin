@echo off
setlocal
title CyberTwin - Local Dashboard
cd /d "%~dp0" || goto failed
if not defined CYBERTWIN_ENV set "CYBERTWIN_ENV=%LOCALAPPDATA%\CyberTwin\venv-314-v2"
set "PY=%CYBERTWIN_ENV%\Scripts\python.exe"
if not exist "%PY%" (
    echo Preparing CyberTwin with Python 3.14...
    py -3.14 -m venv "%CYBERTWIN_ENV%"
    if errorlevel 1 goto failed
)
if not exist "%CYBERTWIN_ENV%\ready-v2-companies.txt" (
    echo Installing bundled dependencies offline...
    "%PY%" -m pip install --disable-pip-version-check --no-index --find-links "scripts\offline" --no-compile -r backend\requirements.txt
    if errorlevel 1 goto failed
    echo ready>"%CYBERTWIN_ENV%\ready-v2-companies.txt"
)
if /i "%~1"=="--test" (
    "%PY%" -B -m pytest -q backend\tests -p no:cacheprovider
    if errorlevel 1 exit /b 1
    exit /b 0
)
if /i "%~1"=="--experiments" (
    "%PY%" -B -m experiments.run
    if errorlevel 1 exit /b 1
    exit /b 0
)
if /i "%~1"=="--serve" (
    "%PY%" -B -m backend.main --port 8765
    exit /b
)
"%PY%" -B -m backend.main --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check the message above. See README.md for setup instructions.
if /i "%~1"=="--test" exit /b 1
pause
exit /b 1
