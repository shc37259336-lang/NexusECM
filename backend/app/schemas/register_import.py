import json
from datetime import datetime

from pydantic import BaseModel, ConfigDict, computed_field


def load_json_list(value: str | None) -> list[str]:
    if not value:
        return []
    parsed = json.loads(value)
    if isinstance(parsed, list):
        return [str(item) for item in parsed]
    return []


class RegisterImportSummary(BaseModel):
    total_rows: int
    drawings_created: int
    drawings_updated: int
    issues_created: int
    issues_skipped_as_duplicates: int
    packages_created: int
    package_snapshots_created: int
    files_matched: int
    files_unmatched: int
    warnings: list[str]
    errors: list[str]
    drawings_processed: int | None = None
    issues_parsed: int | None = None


class RegisterImportRead(BaseModel):
    id: int
    project_id: int
    register_name: str
    register_version: str | None
    imported_at: datetime
    imported_by: str | None
    file_name: str
    file_path: str
    file_hash: str
    remark: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RegisterImportResultRead(RegisterImportRead):
    summary: RegisterImportSummary


class PackageSnapshotRead(BaseModel):
    id: int
    drawing_id: int
    register_import_id: int
    packages_raw: str | None
    imported_at: datetime
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
