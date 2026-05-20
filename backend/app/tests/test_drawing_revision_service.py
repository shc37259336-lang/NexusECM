import pytest
from sqlalchemy.exc import IntegrityError

from app.models.drawing_revision import LifecycleStatus
from app.models.project import Project
from app.models.drawing import Drawing
from app.services.drawing_service import (
    DuplicateRevisionFileError,
    create_drawing_with_revision,
    void_revision,
)


def create_project(db_session, code: str = "P001") -> Project:
    project = Project(name="AMOLED Fab", code=code, description="Phase 1 test project")
    db_session.add(project)
    db_session.commit()
    db_session.refresh(project)
    return project


def make_file(tmp_path, name: str, content: bytes):
    file_path = tmp_path / name
    file_path.write_bytes(content)
    return file_path


def test_duplicate_drawing_no_in_same_project_fails_at_database_level(db_session):
    project = create_project(db_session)
    first = Drawing(project_id=project.id, drawing_no="A101", title="Cleanroom Plan")
    duplicate = Drawing(project_id=project.id, drawing_no="A101", title="Duplicate Plan")

    db_session.add(first)
    db_session.commit()
    db_session.add(duplicate)

    with pytest.raises(IntegrityError):
        db_session.commit()


def test_same_drawing_no_new_revision_appends_to_existing_drawing(db_session, upload_root, tmp_path):
    project = create_project(db_session)
    r01_file = make_file(tmp_path, "A101_R01.pdf", b"revision one")
    r02_file = make_file(tmp_path, "A101_R02.pdf", b"revision two")

    r01 = create_drawing_with_revision(
        db_session,
        project_id=project.id,
        drawing_no="A101",
        title="Cleanroom Plan",
        revision_no="R01",
        lifecycle_status=LifecycleStatus.IFA,
        source_file_path=r01_file,
        upload_root=upload_root,
    )
    r02 = create_drawing_with_revision(
        db_session,
        project_id=project.id,
        drawing_no="A101",
        title="Cleanroom Plan",
        revision_no="R02",
        lifecycle_status=LifecycleStatus.IFC,
        source_file_path=r02_file,
        upload_root=upload_root,
    )

    drawings = db_session.query(Drawing).filter_by(project_id=project.id, drawing_no="A101").all()
    assert len(drawings) == 1
    assert r01.drawing_id == r02.drawing_id == drawings[0].id
    assert len(drawings[0].revisions) == 2


def test_only_one_revision_can_be_current_for_same_drawing(db_session, upload_root, tmp_path):
    project = create_project(db_session)
    create_drawing_with_revision(
        db_session,
        project_id=project.id,
        drawing_no="A101",
        title="Cleanroom Plan",
        revision_no="R01",
        lifecycle_status=LifecycleStatus.IFA,
        source_file_path=make_file(tmp_path, "A101_R01.pdf", b"revision one"),
        upload_root=upload_root,
    )
    create_drawing_with_revision(
        db_session,
        project_id=project.id,
        drawing_no="A101",
        title="Cleanroom Plan",
        revision_no="R02",
        lifecycle_status=LifecycleStatus.IFC,
        source_file_path=make_file(tmp_path, "A101_R02.pdf", b"revision two"),
        upload_root=upload_root,
    )

    drawing = db_session.query(Drawing).filter_by(project_id=project.id, drawing_no="A101").one()
    current_revisions = [revision for revision in drawing.revisions if revision.is_current]
    assert len(current_revisions) == 1
    assert current_revisions[0].revision_no == "R02"


def test_r02_current_switch_supersedes_r01(db_session, upload_root, tmp_path):
    project = create_project(db_session)
    r01 = create_drawing_with_revision(
        db_session,
        project_id=project.id,
        drawing_no="A101",
        title="Cleanroom Plan",
        revision_no="R01",
        lifecycle_status=LifecycleStatus.IFA,
        source_file_path=make_file(tmp_path, "A101_R01.pdf", b"revision one"),
        upload_root=upload_root,
    )
    r02 = create_drawing_with_revision(
        db_session,
        project_id=project.id,
        drawing_no="A101",
        title="Cleanroom Plan",
        revision_no="R02",
        lifecycle_status=LifecycleStatus.IFC,
        source_file_path=make_file(tmp_path, "A101_R02.pdf", b"revision two"),
        upload_root=upload_root,
    )

    db_session.refresh(r01)
    db_session.refresh(r02)
    db_session.refresh(r02.drawing)

    assert r01.is_current is False
    assert r01.lifecycle_status == LifecycleStatus.SUPERSEDED
    assert r02.is_current is True
    assert r02.drawing.current_revision_id == r02.id


def test_voiding_current_revision_does_not_restore_previous_revision(db_session, upload_root, tmp_path):
    project = create_project(db_session)
    r01 = create_drawing_with_revision(
        db_session,
        project_id=project.id,
        drawing_no="A101",
        title="Cleanroom Plan",
        revision_no="R01",
        lifecycle_status=LifecycleStatus.IFA,
        source_file_path=make_file(tmp_path, "A101_R01.pdf", b"revision one"),
        upload_root=upload_root,
    )
    r02 = create_drawing_with_revision(
        db_session,
        project_id=project.id,
        drawing_no="A101",
        title="Cleanroom Plan",
        revision_no="R02",
        lifecycle_status=LifecycleStatus.IFC,
        source_file_path=make_file(tmp_path, "A101_R02.pdf", b"revision two"),
        upload_root=upload_root,
    )

    voided = void_revision(db_session, revision_id=r02.id, reason="Issued by mistake", void_by="tester")
    db_session.refresh(r01)
    db_session.refresh(voided)
    db_session.refresh(voided.drawing)

    assert voided.is_void is True
    assert voided.lifecycle_status == LifecycleStatus.VOID
    assert voided.is_current is False
    assert voided.drawing.current_revision_id is None
    assert r01.is_current is False


def test_duplicate_file_hash_under_same_drawing_fails_without_creating_revision(
    db_session, upload_root, tmp_path
):
    project = create_project(db_session)
    first_file = make_file(tmp_path, "A101_R01.pdf", b"same file content")
    second_file = make_file(tmp_path, "A101_R02.pdf", b"same file content")
    create_drawing_with_revision(
        db_session,
        project_id=project.id,
        drawing_no="A101",
        title="Cleanroom Plan",
        revision_no="R01",
        lifecycle_status=LifecycleStatus.IFA,
        source_file_path=first_file,
        upload_root=upload_root,
    )

    with pytest.raises(DuplicateRevisionFileError):
        create_drawing_with_revision(
            db_session,
            project_id=project.id,
            drawing_no="A101",
            title="Cleanroom Plan",
            revision_no="R02",
            lifecycle_status=LifecycleStatus.IFC,
            source_file_path=second_file,
            upload_root=upload_root,
        )

    drawing = db_session.query(Drawing).filter_by(project_id=project.id, drawing_no="A101").one()
    assert len(drawing.revisions) == 1
