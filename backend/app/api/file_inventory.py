from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.file_inventory import FileScanBatchDetailRead, FileScanBatchRead, FileScanCreate
from app.services import file_inventory_service, project_service

router = APIRouter(tags=["file-inventory"])


@router.post(
    "/api/projects/{project_id}/file-scans",
    response_model=FileScanBatchDetailRead,
    status_code=status.HTTP_201_CREATED,
)
def create_file_scan(project_id: int, payload: FileScanCreate, db: Session = Depends(get_db)):
    try:
        return file_inventory_service.scan_project_files(
            db,
            project_id=project_id,
            root_path=Path(payload.root_path),
            scan_name=payload.scan_name,
            scanned_by=payload.scanned_by,
            remark=payload.remark,
        )
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except file_inventory_service.FileScanError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/api/projects/{project_id}/file-scans", response_model=list[FileScanBatchRead])
def list_file_scans(project_id: int, db: Session = Depends(get_db)):
    try:
        return file_inventory_service.list_scan_batches(db, project_id=project_id)
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/api/file-scans/{scan_id}", response_model=FileScanBatchDetailRead)
def get_file_scan(scan_id: int, db: Session = Depends(get_db)):
    scan = file_inventory_service.get_scan_batch(db, scan_id)
    if scan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"File scan {scan_id} was not found.",
        )
    return scan
