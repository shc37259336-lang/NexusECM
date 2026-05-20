from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.drawing import Drawing
from app.models.drawing_package import DrawingPackage
from app.models.package import Package
from app.schemas.package import PackageCreate, PackageUpdate
from app.services import drawing_service, project_service
from app.services.drawing_service import normalize_code


class PackageServiceError(Exception):
    pass


class PackageNotFoundError(PackageServiceError):
    pass


class PackageConflictError(PackageServiceError):
    pass


class PackageBindingError(PackageServiceError):
    pass


def create_package(db: Session, *, project_id: int, payload: PackageCreate) -> Package:
    project_service.get_project(db, project_id)
    package = Package(
        project_id=project_id,
        name=payload.name,
        code=normalize_code(payload.code),
        description=payload.description,
    )
    db.add(package)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise PackageConflictError(
            f"Package code {payload.code} already exists in this project."
        ) from exc
    db.refresh(package)
    return package


def list_packages(db: Session, *, project_id: int) -> list[Package]:
    project_service.get_project(db, project_id)
    return list(
        db.execute(
            select(Package).where(Package.project_id == project_id).order_by(Package.code)
        ).scalars()
    )


def get_package(db: Session, package_id: int) -> Package:
    package = db.get(Package, package_id)
    if package is None:
        raise PackageNotFoundError(f"Package {package_id} does not exist.")
    return package


def update_package(db: Session, *, package_id: int, payload: PackageUpdate) -> Package:
    package = get_package(db, package_id)
    updates = payload.model_dump(exclude_unset=True)
    if "code" in updates and updates["code"] is not None:
        updates["code"] = normalize_code(updates["code"])
    for field, value in updates.items():
        setattr(package, field, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise PackageConflictError("Package code already exists in this project.") from exc
    db.refresh(package)
    return package


def delete_package(db: Session, *, package_id: int) -> None:
    package = get_package(db, package_id)
    db.delete(package)
    db.commit()


def bind_drawing(db: Session, *, package_id: int, drawing_id: int) -> DrawingPackage:
    package = get_package(db, package_id)
    drawing = drawing_service.get_drawing(db, drawing_id)
    if drawing.project_id != package.project_id:
        raise PackageBindingError("Drawing and package must belong to the same project.")

    existing = db.get(DrawingPackage, {"drawing_id": drawing_id, "package_id": package_id})
    if existing is not None:
        return existing

    link = DrawingPackage(drawing_id=drawing_id, package_id=package_id)
    db.add(link)
    db.commit()
    db.refresh(link)
    return link


def remove_drawing_binding(db: Session, *, package_id: int, drawing_id: int) -> None:
    link = db.get(DrawingPackage, {"drawing_id": drawing_id, "package_id": package_id})
    if link is not None:
        db.delete(link)
        db.commit()


def list_drawings_by_package(db: Session, *, package_id: int) -> list[Drawing]:
    get_package(db, package_id)
    return list(
        db.execute(
            select(Drawing)
            .join(DrawingPackage, DrawingPackage.drawing_id == Drawing.id)
            .where(DrawingPackage.package_id == package_id)
            .order_by(Drawing.drawing_no)
        ).scalars()
    )


def search_drawings_by_no(db: Session, *, drawing_no: str) -> list[Drawing]:
    needle = normalize_code(drawing_no)
    if not needle:
        return []
    return list(
        db.execute(
            select(Drawing)
            .where(func.lower(Drawing.drawing_no).contains(needle.lower()))
            .order_by(Drawing.project_id, Drawing.drawing_no)
        ).scalars()
    )


def current_revision_warning(drawing: Drawing) -> str | None:
    if drawing.current_revision_id is None:
        return "NO_CURRENT_REVISION"
    return None
