@echo off
setlocal
title NexusECM Stop

cd /d "%~dp0"

echo Stopping NexusECM containers...
docker compose down
echo.
echo NexusECM containers stopped.
pause
