from pathlib import Path

from openpyxl import Workbook
from sqlalchemy import select

from app.models.drawing import Drawing
from app.models.drawing_package import DrawingPackage
from app.models.drawing_revision import DrawingRevision
from app.models.package import Package
from app.models.drawing_package_snapshot import DrawingPackageSnapshot
from app.models.drawing_register_import import DrawingRegisterImport
from app.models.project import Project
from app.services.register_import_service import (
    find_matching_physical_file,
    parse_register_workbook,
    process_register_import,
)


def make_project(db_session) -> Project:
    project = Project(name="EPC Fab", code="FAB01", description="Register import tests")
    db_session.add(project)
    db_session.commit()
    db_session.refresh(project)
    return project


def write_register(path: Path, packages: str = "Main Contractor") -> Path:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Register"
    sheet.append(
        [
            "sequence_no",
            "discipline",
            "building_no",
            "drawing_no",
            "drawing_title",
            "sheet_no",
            "latest_revision",
            "packages",
            "file_name",
            "版本1",
            "日期1",
            "摘要1",
            "版本2",
            "日期2",
            "摘要2",
            "版本3",
            "日期3",
            "摘要3",
        ]
    )
    sheet.append(
        [
            1,
            "ARCH",
            "D01A",
            "D01A-L0100",
            "Cleanroom Layout",
            "S01",
            "B",
            packages,
            "D01A-L0100_Cleanroom Layout.dwg",
            "A",
            "20260520",
            "IFB",
            "B",
            "20260620",
            "IFB",
            None,
            None,
            None,
        ]
    )
    workbook.save(path)
    return path


def test_wide_format_excel_parser_extracts_dynamic_issue_triplets(tmp_path: Path):
    register_path = write_register(tmp_path / "register.xlsx")

    parsed = parse_register_workbook(register_path)

    assert len(parsed.rows) == 1
    row = parsed.rows[0]
    assert row.drawing_no == "D01A-L0100"
    assert row.latest_revision == "B"
    assert [issue.issue_revision for issue in row.issues] == ["A", "B"]
    assert [issue.issue_date.isoformat() for issue in row.issues] == [
        "2026-05-20",
        "2026-06-20",
    ]
    assert [issue.issue_purpose for issue in row.issues] == ["IFB", "IFB"]


def test_register_import_persists_batch_drawings_issues_and_current_packages(
    db_session, tmp_path: Path
):
    project = make_project(db_session)
    register_path = write_register(tmp_path / "register.xlsx", packages="Main Contractor;Cleanroom Package")

    result = process_register_import(
        db_session,
        project_id=project.id,
        register_path=register_path,
        register_name="Master Drawing Register",
        imported_by="tester",
    )

    assert result.import_batch.id is not None
    assert result.created_drawings == 1
    assert result.created_issues == 2
    assert result.current_package_bindings == 2

    drawing = db_session.execute(select(Drawing).where(Drawing.drawing_no == "D01A-L0100")).scalar_one()
    assert drawing.title == "Cleanroom Layout"
    assert drawing.discipline == "ARCH"
    assert drawing.current_revision.issue_revision == "B"
    assert drawing.current_revision.issue_purpose == "IFB"
    assert drawing.current_revision.issue_order == 2

    packages = db_session.execute(select(Package).order_by(Package.code)).scalars().all()
    assert [package.code for package in packages] == ["CLEANROOM PACKAGE", "MAIN CONTRACTOR"]
    links = db_session.execute(select(DrawingPackage)).scalars().all()
    assert len(links) == 2

    snapshot = db_session.execute(select(DrawingPackageSnapshot)).scalar_one()
    assert snapshot.packages_raw == "Main Contractor;Cleanroom Package"
    assert snapshot.register_import_id == result.import_batch.id


def test_reimport_preserves_package_snapshots_and_prevents_duplicate_issues(
    db_session, tmp_path: Path
):
    project = make_project(db_session)
    first_path = write_register(tmp_path / "register-1.xlsx", packages="Main Contractor")
    second_path = write_register(tmp_path / "register-2.xlsx", packages="Main Contractor;Cleanroom Package")

    first = process_register_import(
        db_session,
        project_id=project.id,
        register_path=first_path,
        register_name="Register 1",
    )
    second = process_register_import(
        db_session,
        project_id=project.id,
        register_path=second_path,
        register_name="Register 2",
    )

    assert first.created_issues == 2
    assert second.created_issues == 0

    snapshots = db_session.execute(
        select(DrawingPackageSnapshot).order_by(DrawingPackageSnapshot.id)
    ).scalars().all()
    assert [snapshot.packages_raw for snapshot in snapshots] == [
        "Main Contractor",
        "Main Contractor;Cleanroom Package",
    ]

    current_packages = db_session.execute(select(Package).join(DrawingPackage)).scalars().all()
    assert sorted(package.code for package in current_packages) == [
        "CLEANROOM PACKAGE",
        "MAIN CONTRACTOR",
    ]
    assert db_session.query(DrawingRegisterImport).count() == 2
    assert db_session.query(DrawingRevision).count() == 2


def test_file_matching_uses_excel_file_name_and_drawing_no(tmp_path: Path):
    exact = tmp_path / "D01A-L0100_Cleanroom Layout.dwg"
    fallback = tmp_path / "D01A-L0200 - Other Drawing.pdf"
    exact.write_bytes(b"dwg")
    fallback.write_bytes(b"pdf")

    assert find_matching_physical_file(
        search_roots=[tmp_path],
        excel_file_name="D01A-L0100_Cleanroom Layout.dwg",
        drawing_no="D01A-L0100",
    ) == exact
    assert find_matching_physical_file(
        search_roots=[tmp_path],
        excel_file_name="not-strict-name.dwg",
        drawing_no="D01A-L0200",
    ) == fallback
