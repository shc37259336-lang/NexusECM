from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.drawing_revision import DrawingRevisionRead


class DrawingUpdate(BaseModel):
    title: str | None = None
    discipline: str | None = None
    area: str | None = None
    system: str | None = None


class DrawingRead(BaseModel):
    id: int
    project_id: int
    drawing_no: str
    title: str
    discipline: str | None
    area: str | None
    system: str | None
    current_revision_id: int | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DrawingDetailRead(DrawingRead):
    current_revision: DrawingRevisionRead | None = None
    revisions: list[DrawingRevisionRead] = []


class DrawingCreateWithRevisionRead(BaseModel):
    drawing: DrawingRead
    revision: DrawingRevisionRead
