# NexusECM

Nexus Engineering Configuration Management Platform.

Phase 1A contains the backend domain foundation for project drawings and drawing revisions.

## Double-click launch

Windows:

1. Start Docker Desktop.
2. Double-click `Start-NexusECM-Windows.bat`.
3. The launcher starts PostgreSQL and the backend, applies Alembic migrations, and opens `http://localhost:8000/health`.

macOS:

1. Start Docker Desktop.
2. In Terminal, run once: `chmod +x Start-NexusECM-macOS.command Stop-NexusECM-macOS.command`
3. Double-click `Start-NexusECM-macOS.command`.

Stop scripts are provided as `Stop-NexusECM-Windows.bat` and `Stop-NexusECM-macOS.command`.

## Manual commands

```bash
docker compose up -d --build
docker compose exec -T backend alembic upgrade head
```

Backend health check:

```text
http://localhost:8000/health
```
