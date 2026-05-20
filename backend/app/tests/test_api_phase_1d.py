from pathlib import Path

from fastapi.testclient import TestClient

from app.tests.test_api_phase_1b import create_drawing, create_project, write_upload


def create_second_drawing(client: TestClient, tmp_path: Path, project_id: int) -> dict:
    file_path = write_upload(tmp_path, "M201_R01_IFC.dwg", b"mechanical revision one")
    with file_path.open("rb") as handle:
        response = client.post(
            f"/api/projects/{project_id}/drawings",
            data={
                "drawing_no": "M201",
                "title": "Mechanical Hookup Plan",
                "discipline": "MECH",
                "area": "SUBFAB",
                "system": "HVAC",
                "revision_no": "R01",
                "lifecycle_status": "IFC",
            },
            files={"file": ("M201_R01_IFC.dwg", handle, "application/acad")},
        )
    assert response.status_code == 201
    return response.json()


def test_package_crud_api(client: TestClient):
    project = create_project(client)

    created = client.post(
        f"/api/projects/{project['id']}/packages",
        json={"name": "Cleanroom Contract", "code": "CR-PKG", "description": "Cleanroom scope"},
    )
    assert created.status_code == 201
    package = created.json()
    assert package["code"] == "CR-PKG"

    listed = client.get(f"/api/projects/{project['id']}/packages")
    assert listed.status_code == 200
    assert listed.json()[0]["name"] == "Cleanroom Contract"

    detail = client.get(f"/api/packages/{package['id']}")
    assert detail.status_code == 200
    assert detail.json()["code"] == "CR-PKG"

    updated = client.patch(f"/api/packages/{package['id']}", json={"description": "Updated"})
    assert updated.status_code == 200
    assert updated.json()["description"] == "Updated"

    deleted = client.delete(f"/api/packages/{package['id']}")
    assert deleted.status_code == 204
    assert client.get(f"/api/packages/{package['id']}").status_code == 404


def test_bind_remove_and_query_drawings_by_package(client: TestClient, tmp_path: Path):
    project = create_project(client)
    first = create_drawing(client, tmp_path, project["id"])
    second = create_second_drawing(client, tmp_path, project["id"])

    package = client.post(
        f"/api/projects/{project['id']}/packages",
        json={"name": "Cleanroom Contract", "code": "CR-PKG"},
    ).json()

    bind_first = client.post(
        f"/api/packages/{package['id']}/drawings/{first['drawing']['id']}"
    )
    assert bind_first.status_code == 201
    assert bind_first.json()["drawing_id"] == first["drawing"]["id"]

    bind_second = client.post(
        f"/api/packages/{package['id']}/drawings/{second['drawing']['id']}"
    )
    assert bind_second.status_code == 201

    drawings = client.get(f"/api/packages/{package['id']}/drawings")
    assert drawings.status_code == 200
    rows = drawings.json()
    assert [row["drawing_no"] for row in rows] == ["A101", "M201"]
    assert rows[0]["current_revision"]["revision_no"] == "R01"
    assert rows[0]["current_revision"]["lifecycle_status"] == "IFA"

    removed = client.delete(
        f"/api/packages/{package['id']}/drawings/{first['drawing']['id']}"
    )
    assert removed.status_code == 204

    drawings_after_remove = client.get(f"/api/packages/{package['id']}/drawings")
    assert [row["drawing_no"] for row in drawings_after_remove.json()] == ["M201"]


def test_package_view_warns_when_drawing_has_no_current_revision(
    client: TestClient, tmp_path: Path
):
    project = create_project(client)
    created = create_drawing(client, tmp_path, project["id"])
    package = client.post(
        f"/api/projects/{project['id']}/packages",
        json={"name": "Cleanroom Contract", "code": "CR-PKG"},
    ).json()
    client.post(f"/api/packages/{package['id']}/drawings/{created['drawing']['id']}")

    current = client.get(
        f"/api/drawings/{created['drawing']['id']}/revisions/current"
    ).json()
    client.post(
        f"/api/revisions/{current['id']}/void",
        json={"reason": "Wrong issue", "void_by": "tester"},
    )

    rows = client.get(f"/api/packages/{package['id']}/drawings").json()
    assert rows[0]["drawing_no"] == "A101"
    assert rows[0]["current_revision"] is None
    assert rows[0]["current_revision_warning"] == "NO_CURRENT_REVISION"


def test_global_search_by_drawing_no(client: TestClient, tmp_path: Path):
    project = create_project(client)
    create_drawing(client, tmp_path, project["id"])
    create_second_drawing(client, tmp_path, project["id"])

    response = client.get("/api/search/drawings?drawing_no=A10")
    assert response.status_code == 200
    rows = response.json()
    assert len(rows) == 1
    assert rows[0]["drawing_no"] == "A101"
    assert rows[0]["project"]["code"] == "P001"
    assert rows[0]["current_revision"]["lifecycle_status"] == "IFA"
