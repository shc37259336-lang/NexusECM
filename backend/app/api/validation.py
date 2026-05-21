from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.services import project_service, validation_service

router = APIRouter(tags=["validation"])


@router.get("/api/projects/{project_id}/validation/register-vs-files")
def get_register_vs_files(project_id: int, db: Session = Depends(get_db)):
    try:
        return validation_service.register_vs_files_report(db, project_id=project_id)
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/api/projects/{project_id}/packages/{package_id}/current-drawing-set")
def get_package_current_drawing_set(
    project_id: int, package_id: int, db: Session = Depends(get_db)
):
    try:
        return validation_service.package_current_drawing_set(
            db, project_id=project_id, package_id=package_id
        )
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/api/projects/{project_id}/register-imports/diff")
def get_register_import_diff(
    project_id: int,
    from_import_id: int = Query(...),
    to_import_id: int = Query(...),
    db: Session = Depends(get_db),
):
    try:
        return validation_service.import_diff_report(
            db,
            project_id=project_id,
            from_import_id=from_import_id,
            to_import_id=to_import_id,
        )
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
