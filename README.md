# NexusECM

Nexus Engineering Configuration Management Platform.

Phase 1A contains the backend domain foundation for project drawings and drawing revisions.

## Double-click launch

Windows:

1. Start Docker Desktop.
2. Double-click `Start-NexusECM-Windows.bat`.
3. The launcher starts PostgreSQL, the backend, and the frontend, applies Alembic migrations, and opens `http://localhost:3000`.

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

Frontend:

```text
http://localhost:3000
```

Backend health check:

```text
http://localhost:8000/health
```

## Phase 1C frontend workflow

Open the frontend:

```text
http://localhost:3000
```

Basic daily test flow:

1. Create or select a project on the project list page.
2. Open the project and enter the drawing repository.
3. Upload the first DWG/PDF revision from the upload page.
4. Review drawings in the repository table.
5. Open a drawing detail page to edit metadata, add revisions, inspect revision history, void revisions, and download stored files.

## Phase 1D package workflow

Packages are tag/view relationships, not folders. Binding a drawing to a package does not copy the DWG/PDF file.

Basic package flow:

1. Open a project detail page.
2. Create package tags from the right panel.
3. Open a drawing detail page.
4. Bind or remove the drawing from available project packages.
5. Open a package view to see drawings tagged to that package.
6. Use the global header search to find drawings by `drawing_no`.

Package views show the drawing's current revision only. Drawings without a current revision are kept in the package view but marked with a warning.

## Register import domain upgrade

The Excel drawing register is treated as the authoritative metadata source. DWG/PDF files remain physical attachments and are not used to infer issue purpose, package ownership, issue date, or current revision.

Implemented backend domain foundation:

1. `DrawingRegisterImport` tracks imported Excel register batches.
2. `DrawingPackageSnapshot` preserves package ownership per import batch.
3. `drawing_revisions` now carries DrawingIssue-compatible fields: `issue_revision`, `issue_date`, `issue_purpose`, `issue_order`, and `title_block_summary`.
4. `register_import_service` parses wide-format Excel registers and dynamic issue triplets.
5. Register import processing creates/updates drawings, creates issue records without duplicating issues, updates current formal issue from `latest_revision`, updates current package tags, and preserves historical package snapshots.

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
