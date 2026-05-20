from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.project import Project
from app.schemas.project import ProjectCreate, ProjectUpdate


class ProjectServiceError(Exception):
    pass


class ProjectNotFoundError(ProjectServiceError):
    pass


class ProjectConflictError(ProjectServiceError):
    pass


def create_project(db: Session, payload: ProjectCreate) -> Project:
    project = Project(
        name=payload.name,
        code=payload.code.strip().upper(),
        description=payload.description,
    )
    db.add(project)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ProjectConflictError(f"Project code {payload.code} already exists.") from exc
    db.refresh(project)
    return project


def list_projects(db: Session) -> list[Project]:
    return list(db.execute(select(Project).order_by(Project.id)).scalars())


def get_project(db: Session, project_id: int) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(f"Project {project_id} does not exist.")
    return project


def update_project(db: Session, project_id: int, payload: ProjectUpdate) -> Project:
    project = get_project(db, project_id)
    updates = payload.model_dump(exclude_unset=True)
    if "code" in updates and updates["code"] is not None:
        updates["code"] = updates["code"].strip().upper()
    for field, value in updates.items():
        setattr(project, field, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ProjectConflictError("Project code already exists.") from exc
    db.refresh(project)
    return project


def delete_project(db: Session, project_id: int) -> None:
    project = get_project(db, project_id)
    db.delete(project)
    db.commit()
