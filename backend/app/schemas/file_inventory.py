from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.drawing_file_inventory import FileMatchStatus


class FileScanCreate(BaseModel):
    scan_name: str
    root_path: str
    scanned_by: str | None = None
    remark: str | None = None


class DrawingFileInventoryRead(BaseModel):
    id: int
    project_id: int
    scan_batch_id: int
    file_name: str
    file_path: str
    file_ext: str
    file_size: int
    file_hash: str
    detected_drawing_no: str | None
    matched_drawing_id: int | None
    matched_revision_id: int | None
    match_status: FileMatchStatus

    model_config = ConfigDict(from_attributes=True)


class FileScanBatchRead(BaseModel):
    id: int
    project_id: int
    scan_name: str
    scanned_at: datetime
    scanned_by: str | None
    root_path: str
    file_count: int
    matched_count: int
    unmatched_count: int
    duplicate_hash_count: int
    remark: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FileScanBatchDetailRead(FileScanBatchRead):
    inventory: list[DrawingFileInventoryRead]
