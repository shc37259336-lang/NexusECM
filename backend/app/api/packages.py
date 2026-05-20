from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.package import (
    DrawingPackageRead,
    PackageCreate,
    PackageDrawingRead,
    PackageRead,
    PackageUpdate,
)
from app.services import drawing_service, package_service, project_service

router = APIRouter(tags=["packages"])


def package_drawing_payload(drawing) -> dict:
    return {
        "id": drawing.id,
        "project_id": drawing.project_id,
        "drawing_no": drawing.drawing_no,
        "title": drawing.title,
        "discipline": drawing.discipline,
        "area": drawing.area,
        "system": drawing.system,
        "current_revision_id": drawing.current_revision_id,
        "current_revision": drawing.current_revision,
        "current_revision_warning": package_service.current_revision_warning(drawing),
    }


@router.post(
    "/api/projects/{project_id}/packages",
    response_model=PackageRead,
    status_code=status.HTTP_201_CREATED,
)
def create_package(project_id: int, payload: PackageCreate, db: Session = Depends(get_db)):
    try:
        return package_service.create_package(db, project_id=project_id, payload=payload)
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except package_service.PackageConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.get("/api/projects/{project_id}/packages", response_model=list[PackageRead])
def list_packages(project_id: int, db: Session = Depends(get_db)):
    try:
        return package_service.list_packages(db, project_id=project_id)
    except project_service.ProjectNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/api/packages/{package_id}", response_model=PackageRead)
def get_package(package_id: int, db: Session = Depends(get_db)):
    try:
        return package_service.get_package(db, package_id)
    except package_service.PackageNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.patch("/api/packages/{package_id}", response_model=PackageRead)
def update_package(package_id: int, payload: PackageUpdate, db: Session = Depends(get_db)):
    try:
        return package_service.update_package(db, package_id=package_id, payload=payload)
    except package_service.PackageNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except package_service.PackageConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.delete("/api/packages/{package_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_package(package_id: int, db: Session = Depends(get_db)):
    try:
        package_service.delete_package(db, package_id=package_id)
    except package_service.PackageNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/api/packages/{package_id}/drawings/{drawing_id}",
    response_model=DrawingPackageRead,
    status_code=status.HTTP_201_CREATED,
)
def bind_drawing(package_id: int, drawing_id: int, db: Session = Depends(get_db)):
    try:
        return package_service.bind_drawing(db, package_id=package_id, drawing_id=drawing_id)
    except (package_service.PackageNotFoundError, drawing_service.DrawingNotFoundError) as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except package_service.PackageBindingError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.delete(
    "/api/packages/{package_id}/drawings/{drawing_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_drawing_binding(package_id: int, drawing_id: int, db: Session = Depends(get_db)):
    package_service.remove_drawing_binding(db, package_id=package_id, drawing_id=drawing_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/api/packages/{package_id}/drawings", response_model=list[PackageDrawingRead])
def list_package_drawings(package_id: int, db: Session = Depends(get_db)):
    try:
        drawings = package_service.list_drawings_by_package(db, package_id=package_id)
    except package_service.PackageNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return [package_drawing_payload(drawing) for drawing in drawings]
