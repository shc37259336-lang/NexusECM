# NexusECM

Nexus Engineering Configuration Management Platform.

Phase 1A contains the backend domain foundation for project drawings and drawing revisions.

## Double-click launch

Windows:

1. Start Docker Desktop.
2. Double-click `Start-NexusECM-Windows.bat`.
3. The launcher starts PostgreSQL and the backend, applies Alembic migrations, and opens `http://localhost:8000/docs`.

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

## Phase 1B API workflow

Open the API console:

```text
http://localhost:8000/docs
```

Basic daily test flow:

1. Use `POST /api/projects` to create a project.
2. Use `POST /api/projects/{project_id}/drawings` to upload the first DWG/PDF revision for a drawing.
3. Use `GET /api/projects/{project_id}/drawings` to see the drawing register for the project.
4. Use `POST /api/drawings/{drawing_id}/revisions` to upload a new revision.
5. Use `GET /api/drawings/{drawing_id}/revisions/current` to check the current revision.
6. Use `POST /api/revisions/{revision_id}/void` to void a revision.
7. Use `GET /api/revisions/{revision_id}/download` to download the stored file.

This is still an API console, not the final engineering UI.
