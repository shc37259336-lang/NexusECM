from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.drawing import Drawing
from app.models.drawing_file_inventory import DrawingFileInventory, FileMatchStatus
from app.models.drawing_revision import DrawingRevision
from app.models.file_scan_batch import FileScanBatch
from app.services.drawing_service import normalize_code
from app.services.file_storage import calculate_sha256
from app.services.project_service import get_project


ALLOWED_EXTENSIONS = {".dwg", ".pdf", ".dxf"}


@dataclass(frozen=True)
class FileMatch:
    status: FileMatchStatus
    drawing: Drawing | None
    revision: DrawingRevision | None
    detected_drawing_no: str | None


class FileScanError(Exception):
    pass


def scan_project_files(
    db: Session,
    *,
    project_id: int,
    root_path: Path,
    scan_name: str,
    scanned_by: str | None = None,
    remark: str | None = None,
) -> FileScanBatch:
    get_project(db, project_id)
    if not root_path.exists() or not root_path.is_dir():
        raise FileScanError(f"Scan root does not exist or is not a directory: {root_path}")

    batch = FileScanBatch(
        project_id=project_id,
        scan_name=scan_name,
        scanned_by=scanned_by,
        root_path=root_path.as_posix(),
        remark=remark,
    )
    db.add(batch)
    db.flush()

    scanned_paths = sorted(
        path
        for path in root_path.rglob("*")
        if path.is_file() and path.suffix.lower() in ALLOWED_EXTENSIONS
    )
    inventories: list[DrawingFileInventory] = []
    for file_path in scanned_paths:
        file_hash = calculate_sha256(file_path)
        match = match_file_to_drawing(db, project_id=project_id, file_path=file_path)
        inventory = DrawingFileInventory(
            project_id=project_id,
            scan_batch_id=batch.id,
            file_name=file_path.name,
            file_path=file_path.as_posix(),
            file_ext=file_path.suffix.lower(),
            file_size=file_path.stat().st_size,
            file_hash=file_hash,
            detected_drawing_no=match.detected_drawing_no,
            matched_drawing_id=match.drawing.id if match.drawing else None,
            matched_revision_id=match.revision.id if match.revision else None,
            match_status=match.status,
        )
        db.add(inventory)
        inventories.append(inventory)

    db.flush()
    mark_duplicate_hashes(inventories)
    batch.file_count = len(inventories)
    batch.matched_count = len(
        {item.matched_drawing_id for item in inventories if item.matched_drawing_id is not None}
    )
    batch.unmatched_count = sum(1 for item in inventories if item.match_status == FileMatchStatus.UNMATCHED)
    batch.duplicate_hash_count = sum(
        1 for item in inventories if item.match_status == FileMatchStatus.DUPLICATE_HASH
    )
    db.commit()
    db.refresh(batch)
    return batch


def match_file_to_drawing(db: Session, *, project_id: int, file_path: Path) -> FileMatch:
    drawings = db.execute(
        select(Drawing).where(Drawing.project_id == project_id).order_by(Drawing.drawing_no.asc())
    ).scalars().all()
    revisions = db.execute(
        select(DrawingRevision)
        .join(Drawing, Drawing.id == DrawingRevision.drawing_id)
        .where(Drawing.project_id == project_id)
    ).scalars().all()

    file_name_lower = file_path.name.lower()
    stem_lower = file_path.stem.lower()

    exact_revision_matches = [
        revision for revision in revisions if revision.file_name and revision.file_name.lower() == file_name_lower
    ]
    if exact_revision_matches:
        revision = prefer_current_revision(exact_revision_matches)
        return FileMatch(
            status=FileMatchStatus.MATCHED,
            drawing=revision.drawing,
            revision=revision,
            detected_drawing_no=revision.drawing.drawing_no,
        )

    exact_drawings = [drawing for drawing in drawings if drawing.drawing_no.lower() == stem_lower]
    if len(exact_drawings) == 1:
        drawing = exact_drawings[0]
        return FileMatch(
            status=FileMatchStatus.MATCHED,
            drawing=drawing,
            revision=drawing.current_revision,
            detected_drawing_no=drawing.drawing_no,
        )
    if len(exact_drawings) > 1:
        return FileMatch(FileMatchStatus.AMBIGUOUS, None, None, None)

    starts_with = [
        drawing for drawing in drawings if stem_lower.startswith(drawing.drawing_no.lower())
    ]
    if len(starts_with) == 1:
        drawing = starts_with[0]
        return FileMatch(
            status=FileMatchStatus.MATCHED,
            drawing=drawing,
            revision=drawing.current_revision,
            detected_drawing_no=drawing.drawing_no,
        )
    if len(starts_with) > 1:
        return FileMatch(FileMatchStatus.AMBIGUOUS, None, None, None)

    contains = [drawing for drawing in drawings if drawing.drawing_no.lower() in stem_lower]
    if len(contains) == 1:
        drawing = contains[0]
        return FileMatch(
            status=FileMatchStatus.MATCHED,
            drawing=drawing,
            revision=drawing.current_revision,
            detected_drawing_no=drawing.drawing_no,
        )
    if len(contains) > 1:
        return FileMatch(FileMatchStatus.AMBIGUOUS, None, None, None)

    return FileMatch(FileMatchStatus.UNMATCHED, None, None, detect_drawing_no_from_name(file_path.stem))


def prefer_current_revision(revisions: list[DrawingRevision]) -> DrawingRevision:
    return next((revision for revision in revisions if revision.is_current), revisions[0])


def mark_duplicate_hashes(inventories: list[DrawingFileInventory]) -> None:
    hash_counts: dict[str, int] = {}
    for inventory in inventories:
        hash_counts[inventory.file_hash] = hash_counts.get(inventory.file_hash, 0) + 1
    for inventory in inventories:
        if hash_counts[inventory.file_hash] > 1:
            inventory.match_status = FileMatchStatus.DUPLICATE_HASH


def detect_drawing_no_from_name(stem: str) -> str | None:
    candidate = normalize_code(stem.split()[0].split("_")[0])
    return candidate or None


def list_scan_batches(db: Session, *, project_id: int) -> list[FileScanBatch]:
    get_project(db, project_id)
    return db.execute(
        select(FileScanBatch)
        .where(FileScanBatch.project_id == project_id)
        .order_by(FileScanBatch.scanned_at.desc(), FileScanBatch.id.desc())
    ).scalars().all()


def get_scan_batch(db: Session, scan_id: int) -> FileScanBatch | None:
    return db.get(FileScanBatch, scan_id)


def latest_scan_batch(db: Session, project_id: int) -> FileScanBatch | None:
    return db.execute(
        select(FileScanBatch)
        .where(FileScanBatch.project_id == project_id)
        .order_by(FileScanBatch.scanned_at.desc(), FileScanBatch.id.desc())
    ).scalar_one_or_none()


def latest_inventory_for_project(db: Session, project_id: int) -> list[DrawingFileInventory]:
    batch = latest_scan_batch(db, project_id)
    if batch is None:
        return []
    return db.execute(
        select(DrawingFileInventory)
        .where(DrawingFileInventory.scan_batch_id == batch.id)
        .order_by(DrawingFileInventory.file_name.asc())
    ).scalars().all()
