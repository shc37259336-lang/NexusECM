@echo off
setlocal
title NexusECM Launcher

cd /d "%~dp0"

echo ========================================
echo NexusECM - Local Docker Launcher
echo ========================================
echo.

where docker >nul 2>nul
if errorlevel 1 (
    echo Docker was not found. Please install and start Docker Desktop first.
    echo.
    pause
    exit /b 1
)

docker compose version >nul 2>nul
if errorlevel 1 (
    echo Docker Compose was not found. Please update Docker Desktop.
    echo.
    pause
    exit /b 1
)

echo Starting PostgreSQL, backend, and frontend...
docker compose up -d --build
if errorlevel 1 (
    echo.
    echo Failed to start NexusECM containers.
    pause
    exit /b 1
)

echo.
echo Applying database migrations...
docker compose exec -T backend alembic upgrade head
if errorlevel 1 (
    echo.
    echo Database migration failed.
    pause
    exit /b 1
)

echo.
echo NexusECM backend is running:
echo   http://localhost:8000/health
echo   http://localhost:8000/docs
echo NexusECM frontend is running:
echo   http://localhost:3000
echo.

start "" "http://localhost:3000"

echo Press any key to close this launcher window. Containers will keep running.
pause >nul
