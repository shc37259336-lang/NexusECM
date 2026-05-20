from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.drawing_revision import DrawingRevisionRead, VoidRevisionRequest
from app.services import drawing_service

router = APIRouter(prefix="/api/revisions", tags=["revisions"])


@router.post("/{revision_id}/void", response_model=DrawingRevisionRead)
def void_revision(
    revision_id: int, payload: VoidRevisionRequest, db: Session = Depends(get_db)
):
    try:
        return drawing_service.void_revision(
            db,
            revision_id=revision_id,
            reason=payload.reason,
            void_by=payload.void_by,
        )
    except drawing_service.RevisionStateError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/{revision_id}/download")
def download_revision_file(revision_id: int, db: Session = Depends(get_db)):
    try:
        revision = drawing_service.get_revision(db, revision_id)
    except drawing_service.RevisionStateError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    file_path = Path(revision.file_path)
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Stored file for revision {revision_id} was not found.",
        )
    return FileResponse(path=file_path, filename=revision.file_name)
