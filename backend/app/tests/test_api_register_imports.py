from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
from openpyxl import Workbook, load_workbook

from app.tests.test_api_phase_1b import create_project


def register_workbook_bytes(packages: str = "Main Contractor;Cleanroom Package") -> bytes:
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
    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def upload_register(client: TestClient, project_id: int, content: bytes | None = None) -> dict:
    response = client.post(
        f"/api/projects/{project_id}/register-imports",
        data={
            "register_name": "Master Drawing Register",
            "register_version": "2026-06",
            "imported_by": "planner",
            "remark": "API test import",
        },
        files={
            "file": (
                "master-register.xlsx",
                content or register_workbook_bytes(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_register_template_download_contains_required_sheets(client: TestClient):
    response = client.get("/api/register-imports/template")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    assert "NexusECM_Drawing_Register_Template.xlsx" in response.headers["content-disposition"]

    workbook = load_workbook(BytesIO(response.content), read_only=True)
    assert workbook.sheetnames == ["Drawing Register", "Package Dictionary", "Instructions"]
    headers = [cell.value for cell in next(workbook["Drawing Register"].iter_rows(max_row=1))]
    assert headers == [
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


def test_upload_register_creates_import_and_returns_summary(client: TestClient):
    project = create_project(client)

    payload = upload_register(client, project["id"])

    assert payload["register_name"] == "Master Drawing Register"
    assert payload["summary"]["total_rows"] == 1
    assert payload["summary"]["drawings_created"] == 1
    assert payload["summary"]["issues_created"] == 2
    assert payload["summary"]["packages_created"] == 2
    assert payload["summary"]["package_snapshots_created"] == 1
    assert payload["summary"]["errors"] == []


def test_import_history_and_detail_api(client: TestClient):
    project = create_project(client)
    uploaded = upload_register(client, project["id"])

    history = client.get(f"/api/projects/{project['id']}/register-imports")
    assert history.status_code == 200
    rows = history.json()
    assert len(rows) == 1
    assert rows[0]["id"] == uploaded["id"]
    assert rows[0]["file_hash"]

    detail = client.get(f"/api/register-imports/{uploaded['id']}")
    assert detail.status_code == 200
    body = detail.json()
    assert body["id"] == uploaded["id"]
    assert body["summary"]["drawings_processed"] == 1
    assert body["summary"]["issues_parsed"] == 2
    assert body["summary"]["package_snapshots_created"] == 1


def test_reprocess_register_is_idempotent_for_issues_and_snapshots(client: TestClient):
    project = create_project(client)
    uploaded = upload_register(client, project["id"], register_workbook_bytes("Main Contractor"))

    response = client.post(f"/api/register-imports/{uploaded['id']}/process")

    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["id"] == uploaded["id"]
    assert payload["summary"]["issues_created"] == 0
    assert payload["summary"]["issues_skipped_as_duplicates"] == 2
    assert payload["summary"]["package_snapshots_created"] == 1


def test_drawing_issue_history_package_history_and_current_packages_api(client: TestClient):
    project = create_project(client)
    upload_register(client, project["id"])
    drawing = client.get(f"/api/projects/{project['id']}/drawings").json()[0]

    issue_history = client.get(f"/api/drawings/{drawing['id']}/issue-history")
    assert issue_history.status_code == 200
    issues = issue_history.json()
    assert [issue["issue_revision"] for issue in issues] == ["A", "B"]
    assert issues[0]["issue_purpose"] == "IFB"
    assert issues[1]["is_current"] is True

    current_packages = client.get(f"/api/drawings/{drawing['id']}/current-packages")
    assert current_packages.status_code == 200
    assert [package["name"] for package in current_packages.json()] == [
        "Main Contractor",
        "Cleanroom Package",
    ]

    package_history = client.get(f"/api/drawings/{drawing['id']}/package-history")
    assert package_history.status_code == 200
    snapshots = package_history.json()
    assert len(snapshots) == 1
    assert snapshots[0]["register_import_id"] > 0
    assert snapshots[0]["packages_raw"] == "Main Contractor;Cleanroom Package"
