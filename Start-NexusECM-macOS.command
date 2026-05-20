#!/bin/sh
set -u

cd "$(dirname "$0")" || exit 1

printf '%s\n' "========================================"
printf '%s\n' "NexusECM - Local Docker Launcher"
printf '%s\n' "========================================"
printf '\n'

if ! command -v docker >/dev/null 2>&1; then
    printf '%s\n' "Docker was not found. Please install and start Docker Desktop first."
    printf '\n'
    printf '%s' "Press Enter to close..."
    read _answer
    exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
    printf '%s\n' "Docker Compose was not found. Please update Docker Desktop."
    printf '\n'
    printf '%s' "Press Enter to close..."
    read _answer
    exit 1
fi

printf '%s\n' "Starting PostgreSQL and backend..."
if ! docker compose up -d --build; then
    printf '\n%s\n' "Failed to start NexusECM containers."
    printf '%s' "Press Enter to close..."
    read _answer
    exit 1
fi

printf '\n%s\n' "Applying database migrations..."
if ! docker compose exec -T backend alembic upgrade head; then
    printf '\n%s\n' "Database migration failed."
    printf '%s' "Press Enter to close..."
    read _answer
    exit 1
fi

printf '\n%s\n' "NexusECM backend is running:"
printf '%s\n' "  http://localhost:8000/health"
printf '%s\n' "  http://localhost:8000/docs"
printf '\n'

open "http://localhost:8000/health" >/dev/null 2>&1 || true

printf '%s' "Press Enter to close this launcher window. Containers will keep running."
read _answer
