@echo off
setlocal
title Stop CyberTwin
call "%USERPROFILE%\OneDrive\Desktop\CyberWatch\scripts\stop_local.cmd" CyberTwin %*
if errorlevel 1 (
    echo Check the messages above.
    if "%~1"=="" pause
    exit /b 1
)
exit /b 0
