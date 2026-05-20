import shutil
import tempfile
from datetime import date
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import get_db
from app.models.drawing_revision import LifecycleStatus
from app.schemas.drawing import (
    DrawingCreateWithRevisionRead,
    DrawingDetailRead,
    DrawingRead,
    DrawingUpdate,
)
from app.schemas.drawing_revision import DrawingRevisionRead
from app.services import drawing_service, project_service

router = APIRouter(tags=["drawings"])


def save_upload_to_temp(upload: UploadFile) -> Path:
    suffix = Path(upload.filename or "upload").suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
        shutil.copyfileobj(upload.file, temp_file)
        return Path(temp_file.name)


def remove_temp_file(path: Path) -> None:
    try:
        path.unlink(missing_ok=True)
    except OSError:
        pass


@router.post(
    "/api/projects/{project_id}/drawings",
    response_model=DrawingCreateWithRevisionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_drawing_with_first_revision(
    project_id: int,
    drawing_no: str = Form(...),
    title: str = Form(...),
    revision_no: str = Form(...),
    lifecycle_status: LifecycleStatus = Form(...),
    file: UploadFile = File(...),
    discipline: str | None = Form(None),
    area: str | None = Form(None),
    system: str | None = Form(None),
    issue_date: date | None = Form(None),
    change_note: str | None = Form(None),
    db: Session = Depends(get_db),
):
    try:
        project_service.get_project(db, project_id)
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    temp_path = save_upload_to_temp(file)
    try:
        revision = drawing_service.create_drawing_with_revision(
            db,
            project_id=project_id,
            drawing_no=drawing_no,
            title=title,
            revision_no=revision_no,
            lifecycle_status=lifecycle_status,
            source_file_path=temp_path,
            upload_root=settings.upload_root,
            discipline=discipline,
            area=area,
            system=system,
            issue_date=issue_date,
            change_note=change_note,
        )
        return {"drawing": revision.drawing, "revision": revision}
    except drawing_service.DuplicateRevisionFileError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except drawing_service.RevisionStateError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    finally:
        remove_temp_file(temp_path)


@router.get("/api/projects/{project_id}/drawings", response_model=list[DrawingRead])
def list_drawings(project_id: int, db: Session = Depends(get_db)):
    try:
        project_service.get_project(db, project_id)
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return drawing_service.list_drawings_by_project(db, project_id)


@router.get("/api/drawings/{drawing_id}", response_model=DrawingDetailRead)
def get_drawing(drawing_id: int, db: Session = Depends(get_db)):
    try:
        return drawing_service.get_drawing(db, drawing_id)
    except drawing_service.DrawingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.patch("/api/drawings/{drawing_id}", response_model=DrawingRead)
def update_drawing(
    drawing_id: int, payload: DrawingUpdate, db: Session = Depends(get_db)
):
    try:
        return drawing_service.update_drawing_metadata(
            db, drawing_id=drawing_id, payload=payload
        )
    except drawing_service.DrawingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.delete("/api/drawings/{drawing_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_drawing(drawing_id: int, db: Session = Depends(get_db)):
    try:
        drawing_service.delete_drawing_if_safe(db, drawing_id=drawing_id)
    except drawing_service.DrawingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except drawing_service.DrawingDeleteNotAllowedError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return None


@router.post(
    "/api/drawings/{drawing_id}/revisions",
    response_model=DrawingRevisionRead,
    status_code=status.HTTP_201_CREATED,
)
def add_revision(
    drawing_id: int,
    revision_no: str = Form(...),
    lifecycle_status: LifecycleStatus = Form(...),
    file: UploadFile = File(...),
    issue_date: date | None = Form(None),
    change_note: str | None = Form(None),
    db: Session = Depends(get_db),
):
    try:
        drawing = drawing_service.get_drawing(db, drawing_id)
    except drawing_service.DrawingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    temp_path = save_upload_to_temp(file)
    try:
        return drawing_service.add_revision_to_existing_drawing(
            db,
            drawing=drawing,
            revision_no=revision_no,
            lifecycle_status=lifecycle_status,
            source_file_path=temp_path,
            upload_root=settings.upload_root,
            issue_date=issue_date,
            change_note=change_note,
        )
    except drawing_service.DuplicateRevisionFileError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except drawing_service.RevisionStateError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    finally:
        remove_temp_file(temp_path)


@router.get(
    "/api/drawings/{drawing_id}/revisions", response_model=list[DrawingRevisionRead]
)
def list_revisions(drawing_id: int, db: Session = Depends(get_db)):
    try:
        return drawing_service.list_revisions_by_drawing(db, drawing_id=drawing_id)
    except drawing_service.DrawingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get(
    "/api/drawings/{drawing_id}/revisions/current",
    response_model=DrawingRevisionRead,
)
def get_current_revision(drawing_id: int, db: Session = Depends(get_db)):
    try:
        return drawing_service.get_current_revision(db, drawing_id=drawing_id)
    except drawing_service.DrawingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except drawing_service.RevisionStateError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
