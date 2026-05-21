from datetime import date, datetime

from pydantic import BaseModel, ConfigDict

from app.models.drawing_revision import LifecycleStatus


class DrawingRevisionRead(BaseModel):
    id: int
    drawing_id: int
    revision_no: str
    lifecycle_status: LifecycleStatus
    file_name: str
    file_path: str
    file_hash: str
    issue_revision: str | None
    issue_date: date | None
    issue_purpose: str | None
    issue_order: int | None
    title_block_summary: str | None
    change_note: str | None
    is_current: bool
    is_void: bool
    void_reason: str | None
    void_at: datetime | None
    void_by: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class VoidRevisionRequest(BaseModel):
    reason: str | None = None
    void_by: str | None = None
