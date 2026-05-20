from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.database.base import Base
from app.database.session import get_db
from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    engine = create_engine(f"sqlite:///{tmp_path / 'api.db'}", future=True)
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)

    monkeypatch.setattr(settings, "upload_root", tmp_path / "uploads")

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=engine)


def write_upload(tmp_path: Path, name: str, content: bytes) -> Path:
    file_path = tmp_path / name
    file_path.write_bytes(content)
    return file_path


def create_project(client: TestClient) -> dict:
    response = client.post(
        "/api/projects",
        json={"name": "AMOLED Fab", "code": "P001", "description": "Phase 1B"},
    )
    assert response.status_code == 201
    return response.json()


def create_drawing(client: TestClient, tmp_path: Path, project_id: int) -> dict:
    file_path = write_upload(tmp_path, "A101_R01_IFA.dwg", b"revision one")
    with file_path.open("rb") as handle:
        response = client.post(
            f"/api/projects/{project_id}/drawings",
            data={
                "drawing_no": "A101",
                "title": "Cleanroom Plan",
                "discipline": "ARCH",
                "area": "FAB",
                "system": "CR",
                "revision_no": "R01",
                "lifecycle_status": "IFA",
                "change_note": "Initial issue",
            },
            files={"file": ("A101_R01_IFA.dwg", handle, "application/acad")},
        )
    assert response.status_code == 201
    return response.json()


def test_project_crud_api(client: TestClient):
    created = create_project(client)

    list_response = client.get("/api/projects")
    assert list_response.status_code == 200
    assert list_response.json()[0]["code"] == "P001"

    detail_response = client.get(f"/api/projects/{created['id']}")
    assert detail_response.status_code == 200
    assert detail_response.json()["name"] == "AMOLED Fab"

    update_response = client.patch(
        f"/api/projects/{created['id']}",
        json={"description": "Updated description"},
    )
    assert update_response.status_code == 200
    assert update_response.json()["description"] == "Updated description"

    delete_response = client.delete(f"/api/projects/{created['id']}")
    assert delete_response.status_code == 204
    assert client.get(f"/api/projects/{created['id']}").status_code == 404


def test_drawing_create_list_detail_update_and_safe_delete_api(client: TestClient, tmp_path: Path):
    project = create_project(client)
    created = create_drawing(client, tmp_path, project["id"])

    list_response = client.get(f"/api/projects/{project['id']}/drawings")
    assert list_response.status_code == 200
    assert list_response.json()[0]["drawing_no"] == "A101"

    detail_response = client.get(f"/api/drawings/{created['drawing']['id']}")
    assert detail_response.status_code == 200
    assert detail_response.json()["current_revision"]["revision_no"] == "R01"

    update_response = client.patch(
        f"/api/drawings/{created['drawing']['id']}",
        json={"title": "Updated Cleanroom Plan", "area": "SUBFAB"},
    )
    assert update_response.status_code == 200
    assert update_response.json()["title"] == "Updated Cleanroom Plan"
    assert update_response.json()["area"] == "SUBFAB"

    delete_response = client.delete(f"/api/drawings/{created['drawing']['id']}")
    assert delete_response.status_code == 409
    assert "has revisions" in delete_response.json()["detail"]


def test_revision_add_list_current_void_and_download_api(
    client: TestClient, tmp_path: Path
):
    project = create_project(client)
    created = create_drawing(client, tmp_path, project["id"])
    drawing_id = created["drawing"]["id"]

    r02_file = write_upload(tmp_path, "A101_R02_IFC.dwg", b"revision two")
    with r02_file.open("rb") as handle:
        add_response = client.post(
            f"/api/drawings/{drawing_id}/revisions",
            data={
                "revision_no": "R02",
                "lifecycle_status": "IFC",
                "change_note": "Approved for construction",
            },
            files={"file": ("A101_R02_IFC.dwg", handle, "application/acad")},
        )
    assert add_response.status_code == 201
    assert add_response.json()["revision_no"] == "R02"
    r02_id = add_response.json()["id"]

    revisions_response = client.get(f"/api/drawings/{drawing_id}/revisions")
    assert revisions_response.status_code == 200
    revisions = revisions_response.json()
    assert [revision["revision_no"] for revision in revisions] == ["R01", "R02"]
    assert revisions[0]["lifecycle_status"] == "SUPERSEDED"

    current_response = client.get(f"/api/drawings/{drawing_id}/revisions/current")
    assert current_response.status_code == 200
    assert current_response.json()["revision_no"] == "R02"

    download_response = client.get(f"/api/revisions/{r02_id}/download")
    assert download_response.status_code == 200
    assert download_response.content == b"revision two"

    void_response = client.post(
        f"/api/revisions/{r02_id}/void",
        json={"reason": "Issued by mistake", "void_by": "tester"},
    )
    assert void_response.status_code == 200
    assert void_response.json()["lifecycle_status"] == "VOID"
    assert void_response.json()["is_current"] is False

    assert client.get(f"/api/drawings/{drawing_id}/revisions/current").status_code == 404


def test_duplicate_revision_hash_returns_clear_error(client: TestClient, tmp_path: Path):
    project = create_project(client)
    created = create_drawing(client, tmp_path, project["id"])

    duplicate_file = write_upload(tmp_path, "A101_R02_IFC.dwg", b"revision one")
    with duplicate_file.open("rb") as handle:
        response = client.post(
            f"/api/drawings/{created['drawing']['id']}/revisions",
            data={"revision_no": "R02", "lifecycle_status": "IFC"},
            files={"file": ("A101_R02_IFC.dwg", handle, "application/acad")},
        )

    assert response.status_code == 409
    assert "same SHA-256 hash" in response.json()["detail"]
