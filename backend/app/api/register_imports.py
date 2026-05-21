import shutil
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import get_db
from app.models.drawing_package import DrawingPackage
from app.models.drawing_package_snapshot import DrawingPackageSnapshot
from app.models.drawing_register_import import DrawingRegisterImport
from app.models.drawing_revision import DrawingRevision
from app.models.package import Package
from app.schemas.drawing_revision import DrawingRevisionRead
from app.schemas.package import PackageRead
from app.schemas.register_import import (
    PackageSnapshotRead,
    RegisterImportRead,
    RegisterImportResultRead,
    RegisterImportSummary,
    load_json_list,
)
from app.services import drawing_service, project_service, register_import_service
from app.services.file_storage import sanitize_filename
from app.services.register_template_service import build_register_template

router = APIRouter(tags=["register-imports"])

EXCEL_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.get("/api/register-imports/template")
def download_register_template() -> Response:
    return Response(
        content=build_register_template(),
        media_type=EXCEL_CONTENT_TYPE,
        headers={
            "Content-Disposition": 'attachment; filename="NexusECM_Drawing_Register_Template.xlsx"'
        },
    )


@router.post(
    "/api/projects/{project_id}/register-imports",
    response_model=RegisterImportResultRead,
    status_code=status.HTTP_201_CREATED,
)
def upload_register_import(
    project_id: int,
    file: UploadFile = File(...),
    register_name: str | None = Form(None),
    register_version: str | None = Form(None),
    imported_by: str | None = Form(None),
    remark: str | None = Form(None),
    db: Session = Depends(get_db),
):
    try:
        project_service.get_project(db, project_id)
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    saved_path = save_register_upload(project_id=project_id, upload=file)
    try:
        result = register_import_service.process_register_import(
            db,
            project_id=project_id,
            register_path=saved_path,
            register_name=register_name or Path(file.filename or saved_path.name).stem,
            register_version=register_version,
            imported_by=imported_by,
            remark=remark,
            source_file_name=sanitize_filename(file.filename or saved_path.name),
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return register_result_payload(result.import_batch)


@router.get("/api/projects/{project_id}/register-imports", response_model=list[RegisterImportRead])
def list_register_imports(project_id: int, db: Session = Depends(get_db)):
    try:
        project_service.get_project(db, project_id)
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return db.execute(
        select(DrawingRegisterImport)
        .where(DrawingRegisterImport.project_id == project_id)
        .order_by(DrawingRegisterImport.imported_at.desc(), DrawingRegisterImport.id.desc())
    ).scalars().all()


@router.get("/api/register-imports/{import_id}", response_model=RegisterImportResultRead)
def get_register_import(import_id: int, db: Session = Depends(get_db)):
    return register_result_payload(get_import_or_404(db, import_id))


@router.post("/api/register-imports/{import_id}/process", response_model=RegisterImportResultRead)
def reprocess_register_import(import_id: int, db: Session = Depends(get_db)):
    import_batch = get_import_or_404(db, import_id)
    register_path = Path(import_batch.file_path)
    if not register_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Saved register file not found: {import_batch.file_path}",
        )
    result = register_import_service.process_register_import(
        db,
        project_id=import_batch.project_id,
        register_path=register_path,
        register_name=import_batch.register_name,
        register_version=import_batch.register_version,
        imported_by=import_batch.imported_by,
        remark=import_batch.remark,
        existing_import=import_batch,
        source_file_name=import_batch.file_name,
    )
    return register_result_payload(result.import_batch)


@router.get("/api/drawings/{drawing_id}/issue-history", response_model=list[DrawingRevisionRead])
def get_issue_history(drawing_id: int, db: Session = Depends(get_db)):
    try:
        drawing_service.get_drawing(db, drawing_id)
    except drawing_service.DrawingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return db.execute(
        select(DrawingRevision)
        .where(DrawingRevision.drawing_id == drawing_id)
        .order_by(
            DrawingRevision.issue_order.is_(None),
            DrawingRevision.issue_order.asc(),
            DrawingRevision.id.asc(),
        )
    ).scalars().all()


@router.get(
    "/api/drawings/{drawing_id}/package-history", response_model=list[PackageSnapshotRead]
)
def get_package_history(drawing_id: int, db: Session = Depends(get_db)):
    try:
        drawing_service.get_drawing(db, drawing_id)
    except drawing_service.DrawingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return db.execute(
        select(DrawingPackageSnapshot)
        .where(DrawingPackageSnapshot.drawing_id == drawing_id)
        .order_by(DrawingPackageSnapshot.imported_at.asc(), DrawingPackageSnapshot.id.asc())
    ).scalars().all()


@router.get("/api/drawings/{drawing_id}/current-packages", response_model=list[PackageRead])
def get_current_packages(drawing_id: int, db: Session = Depends(get_db)):
    try:
        drawing_service.get_drawing(db, drawing_id)
    except drawing_service.DrawingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return db.execute(
        select(Package)
        .join(DrawingPackage, DrawingPackage.package_id == Package.id)
        .where(DrawingPackage.drawing_id == drawing_id)
        .order_by(DrawingPackage.package_id.asc())
    ).scalars().all()


def save_register_upload(*, project_id: int, upload: UploadFile) -> Path:
    safe_name = sanitize_filename(upload.filename or "drawing-register.xlsx")
    timestamp = datetime.now(UTC).strftime("%Y%m%d%H%M%S%f")
    target_dir = settings.upload_root / str(project_id) / "register-imports"
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / f"{timestamp}_{safe_name}"
    with target_path.open("wb") as handle:
        shutil.copyfileobj(upload.file, handle)
    return target_path


def get_import_or_404(db: Session, import_id: int) -> DrawingRegisterImport:
    import_batch = db.get(DrawingRegisterImport, import_id)
    if import_batch is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Register import {import_id} was not found.",
        )
    return import_batch


def register_result_payload(import_batch: DrawingRegisterImport) -> dict:
    summary = RegisterImportSummary(
        total_rows=import_batch.total_rows,
        drawings_created=import_batch.drawings_created,
        drawings_updated=import_batch.drawings_updated,
        issues_created=import_batch.issues_created,
        issues_skipped_as_duplicates=import_batch.issues_skipped_as_duplicates,
        packages_created=import_batch.packages_created,
        package_snapshots_created=import_batch.package_snapshots_created,
        files_matched=import_batch.files_matched,
        files_unmatched=import_batch.files_unmatched,
        warnings=load_json_list(import_batch.warnings_json),
        errors=load_json_list(import_batch.errors_json),
        drawings_processed=import_batch.total_rows,
        issues_parsed=import_batch.issues_created + import_batch.issues_skipped_as_duplicates,
    )
    return {
        "id": import_batch.id,
        "project_id": import_batch.project_id,
        "register_name": import_batch.register_name,
        "register_version": import_batch.register_version,
        "imported_at": import_batch.imported_at,
        "imported_by": import_batch.imported_by,
        "file_name": import_batch.file_name,
        "file_path": import_batch.file_path,
        "file_hash": import_batch.file_hash,
        "remark": import_batch.remark,
        "created_at": import_batch.created_at,
        "updated_at": import_batch.updated_at,
        "summary": summary,
    }
