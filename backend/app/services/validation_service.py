from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.drawing import Drawing
from app.models.drawing_file_inventory import DrawingFileInventory, FileMatchStatus
from app.models.drawing_package import DrawingPackage
from app.models.drawing_register_import import DrawingRegisterImport
from app.models.drawing_revision import DrawingRevision
from app.models.package import Package
from app.services import file_inventory_service
from app.services.drawing_service import normalize_code
from app.services.project_service import get_project
from app.services.register_import_service import ParsedRegisterRow, parse_register_workbook


def register_vs_files_report(db: Session, *, project_id: int) -> dict[str, Any]:
    get_project(db, project_id)
    drawings = db.execute(
        select(Drawing).where(Drawing.project_id == project_id).order_by(Drawing.drawing_no.asc())
    ).scalars().all()
    inventories = file_inventory_service.latest_inventory_for_project(db, project_id)
    by_drawing_id: dict[int, DrawingFileInventory] = {}
    for inventory in inventories:
        if inventory.matched_drawing_id is not None and inventory.matched_drawing_id not in by_drawing_id:
            by_drawing_id[inventory.matched_drawing_id] = inventory

    rows: list[dict[str, Any]] = []
    matched_files = 0
    missing_files = 0
    for drawing in drawings:
        current = drawing.current_revision
        inventory = by_drawing_id.get(drawing.id)
        if inventory is None:
            status = "MISSING"
            missing_files += 1
        else:
            status = inventory.match_status.value
            if inventory.match_status in {FileMatchStatus.MATCHED, FileMatchStatus.DUPLICATE_HASH}:
                matched_files += 1
        rows.append(
            {
                "drawing_no": drawing.drawing_no,
                "latest_revision": current.issue_revision if current else None,
                "expected_file_name": current.file_name if current else None,
                "match_status": status,
                "matched_file_name": inventory.file_name if inventory else None,
                "matched_file_path": inventory.file_path if inventory else None,
                "warning": warning_for_row(status, current),
            }
        )

    unregistered_files = [
        inventory
        for inventory in inventories
        if inventory.match_status == FileMatchStatus.UNMATCHED and inventory.matched_drawing_id is None
    ]
    duplicate_files = [
        inventory for inventory in inventories if inventory.match_status == FileMatchStatus.DUPLICATE_HASH
    ]
    ambiguous_files = [
        inventory for inventory in inventories if inventory.match_status == FileMatchStatus.AMBIGUOUS
    ]
    return {
        "registered_drawings_total": len(drawings),
        "matched_files": matched_files,
        "missing_files": missing_files,
        "unregistered_files": len(unregistered_files),
        "duplicate_files": len(duplicate_files),
        "ambiguous_files": len(ambiguous_files),
        "rows": rows,
        "unregistered_file_details": inventory_details(unregistered_files),
        "duplicate_file_details": inventory_details(duplicate_files),
        "ambiguous_file_details": inventory_details(ambiguous_files),
    }


def package_current_drawing_set(db: Session, *, project_id: int, package_id: int) -> dict[str, Any]:
    get_project(db, project_id)
    package = db.get(Package, package_id)
    if package is None or package.project_id != project_id:
        raise ValueError(f"Package {package_id} was not found in project {project_id}.")

    inventories = file_inventory_service.latest_inventory_for_project(db, project_id)
    by_drawing_id: dict[int, DrawingFileInventory] = {}
    for inventory in inventories:
        if inventory.matched_drawing_id is not None and inventory.matched_drawing_id not in by_drawing_id:
            by_drawing_id[inventory.matched_drawing_id] = inventory

    drawings = db.execute(
        select(Drawing)
        .join(DrawingPackage, DrawingPackage.drawing_id == Drawing.id)
        .where(Drawing.project_id == project_id, DrawingPackage.package_id == package_id)
        .order_by(Drawing.drawing_no.asc())
    ).scalars().all()
    rows = []
    for drawing in drawings:
        current = drawing.current_revision
        inventory = by_drawing_id.get(drawing.id)
        rows.append(
            {
                "drawing_id": drawing.id,
                "drawing_no": drawing.drawing_no,
                "drawing_title": drawing.title,
                "latest_revision": current.issue_revision if current else None,
                "issue_date": current.issue_date.isoformat() if current and current.issue_date else None,
                "issue_purpose": current.issue_purpose if current else None,
                "matched_file_status": inventory.match_status.value if inventory else "MISSING",
                "file_path": inventory.file_path if inventory else None,
            }
        )
    return {"package": package, "drawings": rows}


def import_diff_report(
    db: Session, *, project_id: int, from_import_id: int, to_import_id: int
) -> dict[str, Any]:
    get_project(db, project_id)
    from_import = get_project_import(db, project_id, from_import_id)
    to_import = get_project_import(db, project_id, to_import_id)
    from_rows = parsed_rows_by_drawing(from_import)
    to_rows = parsed_rows_by_drawing(to_import)

    from_keys = set(from_rows)
    to_keys = set(to_rows)
    common = sorted(from_keys & to_keys)

    title_changes = []
    latest_revision_changes = []
    package_ownership_changes = []
    issue_history_additions = []
    for drawing_no in common:
        old = from_rows[drawing_no]
        new = to_rows[drawing_no]
        if old.drawing_title != new.drawing_title:
            title_changes.append(
                {
                    "drawing_no": drawing_no,
                    "from_title": old.drawing_title,
                    "to_title": new.drawing_title,
                }
            )
        if normalize_code(old.latest_revision or "") != normalize_code(new.latest_revision or ""):
            latest_revision_changes.append(
                {
                    "drawing_no": drawing_no,
                    "from_revision": old.latest_revision,
                    "to_revision": new.latest_revision,
                }
            )
        if (old.packages_raw or "") != (new.packages_raw or ""):
            package_ownership_changes.append(
                {
                    "drawing_no": drawing_no,
                    "from_packages": old.packages_raw,
                    "to_packages": new.packages_raw,
                }
            )
        old_issues = {issue.issue_revision for issue in old.issues}
        for issue in new.issues:
            if issue.issue_revision not in old_issues:
                issue_history_additions.append(
                    {
                        "drawing_no": drawing_no,
                        "issue_revision": issue.issue_revision,
                        "issue_date": issue.issue_date.isoformat() if issue.issue_date else None,
                        "issue_purpose": issue.issue_purpose,
                    }
                )

    return {
        "from_import_id": from_import_id,
        "to_import_id": to_import_id,
        "new_drawings": sorted(to_keys - from_keys),
        "removed_drawings": sorted(from_keys - to_keys),
        "title_changes": title_changes,
        "latest_revision_changes": latest_revision_changes,
        "package_ownership_changes": package_ownership_changes,
        "issue_history_additions": issue_history_additions,
    }


def parsed_rows_by_drawing(import_batch: DrawingRegisterImport) -> dict[str, ParsedRegisterRow]:
    parsed = parse_register_workbook(Path(import_batch.file_path))
    return {row.drawing_no: row for row in parsed.rows}


def get_project_import(db: Session, project_id: int, import_id: int) -> DrawingRegisterImport:
    import_batch = db.get(DrawingRegisterImport, import_id)
    if import_batch is None or import_batch.project_id != project_id:
        raise ValueError(f"Register import {import_id} was not found in project {project_id}.")
    return import_batch


def warning_for_row(status: str, current: DrawingRevision | None) -> str | None:
    if current is None:
        return "NO_CURRENT_REVISION"
    if status == "MISSING":
        return "REGISTERED_FILE_MISSING"
    if status == FileMatchStatus.DUPLICATE_HASH.value:
        return "DUPLICATE_FILE_HASH"
    if status == FileMatchStatus.AMBIGUOUS.value:
        return "AMBIGUOUS_FILE_MATCH"
    return None


def inventory_details(inventories: list[DrawingFileInventory]) -> list[dict[str, Any]]:
    return [
        {
            "file_name": inventory.file_name,
            "file_path": inventory.file_path,
            "file_hash": inventory.file_hash,
            "match_status": inventory.match_status.value,
            "detected_drawing_no": inventory.detected_drawing_no,
        }
        for inventory in inventories
    ]
