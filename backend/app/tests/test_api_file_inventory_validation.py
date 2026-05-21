from pathlib import Path

from fastapi.testclient import TestClient
from openpyxl import Workbook

from app.tests.test_api_phase_1b import create_project
from app.tests.test_api_register_imports import upload_register


def write_file(path: Path, content: bytes) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
    return path


def make_register_bytes(rows: list[list[object]]) -> bytes:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Drawing Register"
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
        ]
    )
    for row in rows:
        sheet.append(row)
    target = Path("/tmp/register-test.xlsx")
    workbook.save(target)
    return target.read_bytes()


def scan_files(client: TestClient, project_id: int, root_path: Path) -> dict:
    response = client.post(
        f"/api/projects/{project_id}/file-scans",
        json={
            "scan_name": "Repository Scan",
            "root_path": str(root_path),
            "scanned_by": "tester",
            "remark": "Phase 3 scan",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_file_scan_batch_inventory_matching_duplicates_and_unmatched(
    client: TestClient, tmp_path: Path
):
    project = create_project(client)
    upload_register(client, project["id"])
    root = tmp_path / "repository"
    write_file(root / "D01A-L0100_Cleanroom Layout.dwg", b"registered")
    write_file(root / "D01A-L0100_duplicate.pdf", b"registered")
    write_file(root / "orphan-file.pdf", b"unregistered")
    write_file(root / "notes.txt", b"ignored")

    payload = scan_files(client, project["id"], root)

    assert payload["file_count"] == 3
    assert payload["matched_count"] == 1
    assert payload["unmatched_count"] == 1
    assert payload["duplicate_hash_count"] == 2
    statuses = {item["file_name"]: item["match_status"] for item in payload["inventory"]}
    assert statuses["D01A-L0100_Cleanroom Layout.dwg"] == "DUPLICATE_HASH"
    assert statuses["D01A-L0100_duplicate.pdf"] == "DUPLICATE_HASH"
    assert statuses["orphan-file.pdf"] == "UNMATCHED"

    history = client.get(f"/api/projects/{project['id']}/file-scans")
    assert history.status_code == 200
    assert history.json()[0]["id"] == payload["id"]

    detail = client.get(f"/api/file-scans/{payload['id']}")
    assert detail.status_code == 200
    assert len(detail.json()["inventory"]) == 3


def test_file_scan_matches_exact_file_name_and_drawing_no(client: TestClient, tmp_path: Path):
    project = create_project(client)
    upload_register(client, project["id"])
    root = tmp_path / "repository"
    write_file(root / "D01A-L0100_Cleanroom Layout.dwg", b"exact")
    scan = scan_files(client, project["id"], root)
    assert scan["inventory"][0]["match_status"] == "MATCHED"
    assert scan["inventory"][0]["matched_drawing_id"] is not None

    second_root = tmp_path / "repository-2"
    write_file(second_root / "D01A-L0100.pdf", b"drawing-no")
    second_scan = scan_files(client, project["id"], second_root)
    assert second_scan["inventory"][0]["match_status"] == "MATCHED"
    assert second_scan["inventory"][0]["detected_drawing_no"] == "D01A-L0100"


def test_file_scan_marks_ambiguous_matches(client: TestClient, tmp_path: Path):
    project = create_project(client)
    content = make_register_bytes(
        [
            [1, "ARCH", "D01A", "A100", "Plan A", "S01", "A", "Main Contractor", "A100.dwg", "A", "20260520", "IFB"],
            [2, "ARCH", "D01A", "A100-1", "Plan A1", "S02", "A", "Main Contractor", "A100-1.dwg", "A", "20260520", "IFB"],
        ]
    )
    upload_register(client, project["id"], content)
    root = tmp_path / "repository"
    write_file(root / "coord-A100-A100-1.pdf", b"ambiguous")

    payload = scan_files(client, project["id"], root)

    assert payload["inventory"][0]["match_status"] == "AMBIGUOUS"
    assert payload["inventory"][0]["matched_drawing_id"] is None


def test_validation_reports_register_vs_files_package_set_and_import_diff(
    client: TestClient, tmp_path: Path
):
    project = create_project(client)
    first_import = upload_register(client, project["id"], make_register_bytes([
        [1, "ARCH", "D01A", "D01A-L0100", "Cleanroom Layout", "S01", "A", "Main Contractor", "D01A-L0100_A.dwg", "A", "20260520", "IFB"],
    ]))
    second_import = upload_register(client, project["id"], make_register_bytes([
        [1, "ARCH", "D01A", "D01A-L0100", "Cleanroom Layout Updated", "S01", "B", "Main Contractor;Cleanroom Package", "D01A-L0100_B.dwg", "A", "20260520", "IFB", "B", "20260620", "IFC"],
        [2, "MECH", "D01A", "M200", "Mechanical Plan", "S02", "A", "Cleanroom Package", "M200_A.pdf", "A", "20260521", "IFB"],
    ]))
    root = tmp_path / "repository"
    write_file(root / "D01A-L0100_B.dwg", b"current file")
    write_file(root / "unregistered.pdf", b"orphan")
    scan_files(client, project["id"], root)

    validation = client.get(f"/api/projects/{project['id']}/validation/register-vs-files")
    assert validation.status_code == 200
    body = validation.json()
    assert body["registered_drawings_total"] == 2
    assert body["matched_files"] == 1
    assert body["missing_files"] == 1
    assert body["unregistered_files"] == 1
    assert any(row["drawing_no"] == "M200" and row["match_status"] == "MISSING" for row in body["rows"])

    packages = client.get(f"/api/projects/{project['id']}/packages").json()
    cleanroom = next(package for package in packages if package["name"] == "Cleanroom Package")
    package_set = client.get(
        f"/api/projects/{project['id']}/packages/{cleanroom['id']}/current-drawing-set"
    )
    assert package_set.status_code == 200
    package_rows = package_set.json()["drawings"]
    assert [row["drawing_no"] for row in package_rows] == ["D01A-L0100", "M200"]
    assert package_rows[0]["latest_revision"] == "B"
    assert package_rows[0]["matched_file_status"] == "MATCHED"

    diff = client.get(
        f"/api/projects/{project['id']}/register-imports/diff"
        f"?from_import_id={first_import['id']}&to_import_id={second_import['id']}"
    )
    assert diff.status_code == 200
    diff_body = diff.json()
    assert diff_body["new_drawings"] == ["M200"]
    assert diff_body["removed_drawings"] == []
    assert diff_body["title_changes"][0]["drawing_no"] == "D01A-L0100"
    assert diff_body["latest_revision_changes"][0]["from_revision"] == "A"
    assert diff_body["latest_revision_changes"][0]["to_revision"] == "B"
    assert diff_body["package_ownership_changes"][0]["to_packages"] == "Main Contractor;Cleanroom Package"
    assert diff_body["issue_history_additions"][0]["issue_revision"] == "B"
