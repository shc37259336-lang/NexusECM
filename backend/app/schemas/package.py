from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.drawing_revision import DrawingRevisionRead
from app.schemas.project import ProjectRead


class PackageCreate(BaseModel):
    name: str
    code: str
    description: str | None = None


class PackageUpdate(BaseModel):
    name: str | None = None
    code: str | None = None
    description: str | None = None


class PackageRead(BaseModel):
    id: int
    project_id: int
    name: str
    code: str
    description: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DrawingPackageRead(BaseModel):
    drawing_id: int
    package_id: int

    model_config = ConfigDict(from_attributes=True)


class PackageDrawingRead(BaseModel):
    id: int
    project_id: int
    drawing_no: str
    title: str
    discipline: str | None
    area: str | None
    system: str | None
    current_revision_id: int | None
    current_revision: DrawingRevisionRead | None
    current_revision_warning: str | None = None

    model_config = ConfigDict(from_attributes=True)


class SearchDrawingRead(PackageDrawingRead):
    project: ProjectRead
