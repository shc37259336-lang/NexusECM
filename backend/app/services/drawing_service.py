from datetime import UTC, date, datetime
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.drawing import Drawing
from app.models.drawing_revision import DrawingRevision, LifecycleStatus
from app.schemas.drawing import DrawingUpdate
from app.services.file_storage import calculate_sha256, store_revision_file


class DrawingDomainError(Exception):
    pass


class DuplicateRevisionFileError(DrawingDomainError):
    pass


class RevisionStateError(DrawingDomainError):
    pass


class DrawingNotFoundError(DrawingDomainError):
    pass


class DrawingDeleteNotAllowedError(DrawingDomainError):
    pass


def normalize_code(value: str) -> str:
    return value.strip().upper()


def create_drawing_with_revision(
    db: Session,
    *,
    project_id: int,
    drawing_no: str,
    title: str,
    revision_no: str,
    lifecycle_status: LifecycleStatus,
    source_file_path: Path,
    upload_root: Path,
    discipline: str | None = None,
    area: str | None = None,
    system: str | None = None,
    issue_date: date | None = None,
    change_note: str | None = None,
) -> DrawingRevision:
    normalized_drawing_no = normalize_code(drawing_no)
    normalized_revision_no = normalize_code(revision_no)

    drawing = db.execute(
        select(Drawing).where(
            Drawing.project_id == project_id,
            func.lower(Drawing.drawing_no) == normalized_drawing_no.lower(),
        )
    ).scalar_one_or_none()

    if drawing is None:
        drawing = Drawing(
            project_id=project_id,
            drawing_no=normalized_drawing_no,
            title=title,
            discipline=discipline,
            area=area,
            system=system,
        )
        db.add(drawing)
        db.flush()

    return add_revision_to_existing_drawing(
        db,
        drawing=drawing,
        revision_no=normalized_revision_no,
        lifecycle_status=lifecycle_status,
        source_file_path=source_file_path,
        upload_root=upload_root,
        issue_date=issue_date,
        change_note=change_note,
    )


def add_revision_to_existing_drawing(
    db: Session,
    *,
    drawing: Drawing,
    revision_no: str,
    lifecycle_status: LifecycleStatus,
    source_file_path: Path,
    upload_root: Path,
    issue_date: date | None = None,
    change_note: str | None = None,
) -> DrawingRevision:
    if lifecycle_status in {LifecycleStatus.SUPERSEDED, LifecycleStatus.VOID}:
        raise RevisionStateError("New current revision cannot be SUPERSEDED or VOID.")

    file_hash = calculate_sha256(source_file_path)
    duplicate_hash = db.execute(
        select(DrawingRevision).where(
            DrawingRevision.drawing_id == drawing.id,
            DrawingRevision.file_hash == file_hash,
        )
    ).scalar_one_or_none()
    if duplicate_hash is not None:
        raise DuplicateRevisionFileError(
            f"Drawing {drawing.drawing_no} already has a revision with the same SHA-256 hash."
        )

    old_current = None
    if drawing.current_revision_id is not None:
        old_current = db.get(DrawingRevision, drawing.current_revision_id)

    if old_current is not None:
        old_current.is_current = False
        if not old_current.is_void and old_current.lifecycle_status != LifecycleStatus.VOID:
            old_current.lifecycle_status = LifecycleStatus.SUPERSEDED

    file_name, file_path = store_revision_file(
        source_file_path=source_file_path,
        upload_root=upload_root,
        project_id=drawing.project_id,
        drawing_no=drawing.drawing_no,
        revision_no=revision_no,
    )
    revision = DrawingRevision(
        drawing_id=drawing.id,
        revision_no=normalize_code(revision_no),
        issue_revision=normalize_code(revision_no),
        issue_purpose=lifecycle_status.value,
        issue_order=None,
        lifecycle_status=lifecycle_status,
        file_name=file_name,
        file_path=file_path,
        file_hash=file_hash,
        issue_date=issue_date,
        change_note=change_note,
        is_current=True,
        is_void=False,
    )
    db.add(revision)
    db.flush()

    drawing.current_revision_id = revision.id
    db.add(drawing)
    db.commit()
    db.refresh(revision)
    return revision


def void_revision(
    db: Session,
    *,
    revision_id: int,
    reason: str | None = None,
    void_by: str | None = None,
) -> DrawingRevision:
    revision = db.get(DrawingRevision, revision_id)
    if revision is None:
        raise RevisionStateError(f"Revision {revision_id} does not exist.")

    revision.is_void = True
    revision.lifecycle_status = LifecycleStatus.VOID
    revision.is_current = False
    revision.void_reason = reason
    revision.void_by = void_by
    revision.void_at = datetime.now(UTC).replace(tzinfo=None)

    if revision.drawing.current_revision_id == revision.id:
        revision.drawing.current_revision_id = None

    db.add(revision)
    db.commit()
    db.refresh(revision)
    return revision


def list_drawings_by_project(db: Session, project_id: int) -> list[Drawing]:
    return list(
        db.execute(
            select(Drawing)
            .where(Drawing.project_id == project_id)
            .order_by(Drawing.drawing_no)
        ).scalars()
    )


def get_drawing(db: Session, drawing_id: int) -> Drawing:
    drawing = db.get(Drawing, drawing_id)
    if drawing is None:
        raise DrawingNotFoundError(f"Drawing {drawing_id} does not exist.")
    return drawing


def update_drawing_metadata(
    db: Session, *, drawing_id: int, payload: DrawingUpdate
) -> Drawing:
    drawing = get_drawing(db, drawing_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(drawing, field, value)
    db.commit()
    db.refresh(drawing)
    return drawing


def delete_drawing_if_safe(db: Session, *, drawing_id: int) -> None:
    drawing = get_drawing(db, drawing_id)
    if drawing.revisions:
        raise DrawingDeleteNotAllowedError(
            f"Drawing {drawing.drawing_no} has revisions and cannot be deleted safely."
        )
    db.delete(drawing)
    db.commit()


def get_revision(db: Session, revision_id: int) -> DrawingRevision:
    revision = db.get(DrawingRevision, revision_id)
    if revision is None:
        raise RevisionStateError(f"Revision {revision_id} does not exist.")
    return revision


def list_revisions_by_drawing(db: Session, *, drawing_id: int) -> list[DrawingRevision]:
    get_drawing(db, drawing_id)
    return list(
        db.execute(
            select(DrawingRevision)
            .where(DrawingRevision.drawing_id == drawing_id)
            .order_by(DrawingRevision.id)
        ).scalars()
    )


def get_current_revision(db: Session, *, drawing_id: int) -> DrawingRevision:
    drawing = get_drawing(db, drawing_id)
    if drawing.current_revision_id is None:
        raise RevisionStateError(f"Drawing {drawing.drawing_no} has no current revision.")
    return get_revision(db, drawing.current_revision_id)
