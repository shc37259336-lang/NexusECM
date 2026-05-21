import json
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Iterable

from openpyxl import load_workbook
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.models.drawing import Drawing
from app.models.drawing_package import DrawingPackage
from app.models.drawing_package_snapshot import DrawingPackageSnapshot
from app.models.drawing_register_import import DrawingRegisterImport
from app.models.drawing_revision import DrawingRevision, LifecycleStatus
from app.models.package import Package
from app.services.drawing_service import normalize_code
from app.services.file_storage import calculate_sha256
from app.services.project_service import get_project


@dataclass(frozen=True)
class ParsedIssue:
    issue_revision: str
    issue_date: date | None
    issue_purpose: str | None
    issue_order: int


@dataclass(frozen=True)
class ParsedRegisterRow:
    sequence_no: str | None
    discipline: str | None
    building_no: str | None
    drawing_no: str
    drawing_title: str
    sheet_no: str | None
    latest_revision: str | None
    packages_raw: str | None
    file_name: str | None
    issues: list[ParsedIssue]


@dataclass(frozen=True)
class ParsedRegister:
    rows: list[ParsedRegisterRow]
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class RegisterImportResult:
    import_batch: DrawingRegisterImport
    created_drawings: int
    updated_drawings: int
    created_issues: int
    current_package_bindings: int
    package_snapshots: int
    issues_skipped_as_duplicates: int = 0
    packages_created: int = 0
    files_matched: int = 0
    files_unmatched: int = 0
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    @property
    def total_rows(self) -> int:
        return self.import_batch.total_rows


FIXED_COLUMNS = {
    "sequence_no",
    "discipline",
    "building_no",
    "drawing_no",
    "drawing_title",
    "sheet_no",
    "latest_revision",
    "packages",
    "file_name",
}


def parse_register_workbook(path: Path) -> ParsedRegister:
    workbook = load_workbook(path, read_only=True, data_only=True)
    sheet = workbook.active
    rows = list(sheet.iter_rows(values_only=True))
    if not rows:
        return ParsedRegister(rows=[], warnings=["The register workbook is empty."])

    headers = [normalize_header(value) for value in rows[0]]
    parsed_rows: list[ParsedRegisterRow] = []
    warnings: list[str] = []
    errors: list[str] = []
    for row_number, raw_row in enumerate(rows[1:], start=2):
        values = {headers[index]: raw_row[index] if index < len(raw_row) else None for index in range(len(headers))}
        drawing_no = clean_text(values.get("drawing_no"))
        if not drawing_no:
            if any(clean_text(value) for value in raw_row):
                warnings.append(f"Row {row_number}: drawing_no is empty; row skipped.")
            continue

        try:
            issues = parse_issue_triplets(headers, raw_row)
            latest_revision = clean_text(values.get("latest_revision"))
            if latest_revision and normalize_code(latest_revision) not in {
                issue.issue_revision for issue in issues
            }:
                warnings.append(
                    f"Row {row_number}: latest_revision {latest_revision} was not found in issue history."
                )
            parsed_rows.append(
                ParsedRegisterRow(
                    sequence_no=clean_text(values.get("sequence_no")),
                    discipline=clean_text(values.get("discipline")),
                    building_no=clean_text(values.get("building_no")),
                    drawing_no=normalize_code(drawing_no),
                    drawing_title=clean_text(values.get("drawing_title")) or drawing_no,
                    sheet_no=clean_text(values.get("sheet_no")),
                    latest_revision=latest_revision,
                    packages_raw=clean_text(values.get("packages")),
                    file_name=clean_text(values.get("file_name")),
                    issues=issues,
                )
            )
        except ValueError as exc:
            errors.append(f"Row {row_number}: {exc}")
    return ParsedRegister(rows=parsed_rows, warnings=warnings, errors=errors)


def parse_issue_triplets(headers: list[str], row: tuple[object, ...]) -> list[ParsedIssue]:
    issues: list[ParsedIssue] = []
    issue_order = 1
    index = 0
    while index < len(headers):
        header = headers[index]
        if not is_revision_header(header):
            index += 1
            continue

        revision = clean_text(row[index] if index < len(row) else None)
        issue_date = parse_date(row[index + 1] if index + 1 < len(row) else None)
        purpose = clean_text(row[index + 2] if index + 2 < len(row) else None)
        if not revision and not issue_date and not purpose:
            break
        if revision:
            issues.append(
                ParsedIssue(
                    issue_revision=normalize_code(revision),
                    issue_date=issue_date,
                    issue_purpose=purpose,
                    issue_order=issue_order,
                )
            )
            issue_order += 1
        index += 3
    return issues


def process_register_import(
    db: Session,
    *,
    project_id: int,
    register_path: Path,
    register_name: str,
    register_version: str | None = None,
    imported_by: str | None = None,
    remark: str | None = None,
    existing_import: DrawingRegisterImport | None = None,
    source_file_name: str | None = None,
) -> RegisterImportResult:
    get_project(db, project_id)
    parsed = parse_register_workbook(register_path)
    if existing_import is None:
        import_batch = DrawingRegisterImport(
            project_id=project_id,
            register_name=register_name,
            register_version=register_version,
            imported_by=imported_by,
            file_name=source_file_name or register_path.name,
            file_path=register_path.as_posix(),
            file_hash=calculate_sha256(register_path),
            remark=remark,
        )
        db.add(import_batch)
    else:
        import_batch = existing_import
        import_batch.register_name = register_name
        import_batch.register_version = register_version
        import_batch.imported_by = imported_by
        import_batch.file_name = source_file_name or import_batch.file_name
        import_batch.file_path = register_path.as_posix()
        import_batch.file_hash = calculate_sha256(register_path)
        import_batch.remark = remark
        db.execute(
            delete(DrawingPackageSnapshot).where(
                DrawingPackageSnapshot.register_import_id == import_batch.id
            )
        )
    db.flush()

    created_drawings = 0
    updated_drawings = 0
    created_issues = 0
    issues_skipped_as_duplicates = 0
    packages_created = 0
    current_package_bindings = 0
    package_snapshots = 0
    files_matched = 0
    files_unmatched = 0

    for row in parsed.rows:
        matched_file = find_matching_physical_file(
            search_roots=[register_path.parent],
            excel_file_name=row.file_name,
            drawing_no=row.drawing_no,
        )
        if matched_file is None:
            files_unmatched += 1
        else:
            files_matched += 1

        drawing = db.execute(
            select(Drawing).where(
                Drawing.project_id == project_id,
                func.lower(Drawing.drawing_no) == row.drawing_no.lower(),
            )
        ).scalar_one_or_none()
        if drawing is None:
            drawing = Drawing(
                project_id=project_id,
                drawing_no=row.drawing_no,
                title=row.drawing_title,
                discipline=row.discipline,
                area=row.building_no,
                system=row.sheet_no,
            )
            db.add(drawing)
            db.flush()
            created_drawings += 1
        else:
            drawing.title = row.drawing_title
            drawing.discipline = row.discipline
            drawing.area = row.building_no
            drawing.system = row.sheet_no
            updated_drawings += 1

        issue_by_revision: dict[str, DrawingRevision] = {}
        for issue in row.issues:
            existing = db.execute(
                select(DrawingRevision).where(
                    DrawingRevision.drawing_id == drawing.id,
                    DrawingRevision.issue_revision == issue.issue_revision,
                )
            ).scalar_one_or_none()
            if existing is None:
                existing = DrawingRevision(
                    drawing_id=drawing.id,
                    revision_no=issue.issue_revision,
                    issue_revision=issue.issue_revision,
                    issue_date=issue.issue_date,
                    issue_purpose=issue.issue_purpose,
                    issue_order=issue.issue_order,
                    title_block_summary=issue.issue_purpose,
                    lifecycle_status=lifecycle_from_purpose(issue.issue_purpose),
                    file_name=row.file_name or f"{row.drawing_no}_{issue.issue_revision}",
                    file_path="",
                    file_hash="",
                    change_note=issue.issue_purpose,
                    is_current=False,
                    is_void=False,
                )
                db.add(existing)
                db.flush()
                created_issues += 1
            else:
                issues_skipped_as_duplicates += 1
                existing.issue_date = issue.issue_date
                existing.issue_purpose = issue.issue_purpose
                existing.issue_order = issue.issue_order
                existing.title_block_summary = issue.issue_purpose
            issue_by_revision[issue.issue_revision] = existing

        current_issue = determine_current_issue(row, issue_by_revision)
        if current_issue is not None:
            for issue_record in issue_by_revision.values():
                issue_record.is_current = issue_record.id == current_issue.id
                if not issue_record.is_current and issue_record.lifecycle_status != LifecycleStatus.VOID:
                    issue_record.lifecycle_status = LifecycleStatus.SUPERSEDED
            drawing.current_revision_id = current_issue.id

        snapshot = DrawingPackageSnapshot(
            drawing_id=drawing.id,
            register_import_id=import_batch.id,
            packages_raw=row.packages_raw,
            imported_at=import_batch.imported_at,
        )
        db.add(snapshot)
        package_snapshots += 1

        db.execute(delete(DrawingPackage).where(DrawingPackage.drawing_id == drawing.id))
        for package_name in split_packages(row.packages_raw):
            package, package_created = get_or_create_package(
                db, project_id=project_id, package_name=package_name
            )
            if package_created:
                packages_created += 1
            db.add(DrawingPackage(drawing_id=drawing.id, package_id=package.id))
            current_package_bindings += 1

    import_batch.total_rows = len(parsed.rows)
    import_batch.drawings_created = created_drawings
    import_batch.drawings_updated = updated_drawings
    import_batch.issues_created = created_issues
    import_batch.issues_skipped_as_duplicates = issues_skipped_as_duplicates
    import_batch.packages_created = packages_created
    import_batch.package_snapshots_created = package_snapshots
    import_batch.files_matched = files_matched
    import_batch.files_unmatched = files_unmatched
    import_batch.warnings_json = json.dumps(parsed.warnings, ensure_ascii=False)
    import_batch.errors_json = json.dumps(parsed.errors, ensure_ascii=False)
    db.commit()
    db.refresh(import_batch)
    return RegisterImportResult(
        import_batch=import_batch,
        created_drawings=created_drawings,
        updated_drawings=updated_drawings,
        created_issues=created_issues,
        issues_skipped_as_duplicates=issues_skipped_as_duplicates,
        packages_created=packages_created,
        current_package_bindings=current_package_bindings,
        package_snapshots=package_snapshots,
        files_matched=files_matched,
        files_unmatched=files_unmatched,
        warnings=parsed.warnings,
        errors=parsed.errors,
    )


def determine_current_issue(
    row: ParsedRegisterRow, issues: dict[str, DrawingRevision]
) -> DrawingRevision | None:
    if row.latest_revision:
        current = issues.get(normalize_code(row.latest_revision))
        if current is not None:
            return current
    if not issues:
        return None
    return max(issues.values(), key=lambda issue: issue.issue_order or 0)


def lifecycle_from_purpose(purpose: str | None) -> LifecycleStatus:
    normalized = normalize_code(purpose or "")
    if normalized == "IFC":
        return LifecycleStatus.IFC
    if normalized == "IFR":
        return LifecycleStatus.IFR
    if normalized in {"AS_BUILT", "AS BUILT", "AS-BUILT"}:
        return LifecycleStatus.AS_BUILT
    return LifecycleStatus.IFA


def get_or_create_package(db: Session, *, project_id: int, package_name: str) -> tuple[Package, bool]:
    code = normalize_code(package_name)
    package = db.execute(
        select(Package).where(Package.project_id == project_id, Package.code == code)
    ).scalar_one_or_none()
    if package is not None:
        return package, False
    package = Package(project_id=project_id, name=package_name, code=code, description=None)
    db.add(package)
    db.flush()
    return package, True


def split_packages(packages_raw: str | None) -> list[str]:
    if not packages_raw:
        return []
    normalized = packages_raw.replace("；", ";").replace(",", ";").replace("，", ";")
    return [part.strip() for part in normalized.split(";") if part.strip()]


def find_matching_physical_file(
    *, search_roots: Iterable[Path], excel_file_name: str | None, drawing_no: str
) -> Path | None:
    candidates: list[Path] = []
    for root in search_roots:
        if root.exists():
            candidates.extend(path for path in root.rglob("*") if path.is_file())

    if excel_file_name:
        target = excel_file_name.lower()
        for candidate in candidates:
            if candidate.name.lower() == target:
                return candidate

    drawing_needle = drawing_no.lower()
    for candidate in candidates:
        if drawing_needle in candidate.stem.lower():
            return candidate
    return None


def normalize_header(value: object) -> str:
    text = clean_text(value)
    if text is None:
        return ""
    aliases = {
        "序号": "sequence_no",
        "专业": "discipline",
        "楼栋": "building_no",
        "图号": "drawing_no",
        "图纸编号": "drawing_no",
        "图名": "drawing_title",
        "图纸名称": "drawing_title",
        "张号": "sheet_no",
        "sheet": "sheet_no",
        "最新版": "latest_revision",
        "最新版本": "latest_revision",
        "包段": "packages",
        "包件": "packages",
        "文件名": "file_name",
        "版本": "revision",
        "日期": "date",
        "摘要": "purpose",
    }
    lowered = text.strip().lower()
    if lowered in aliases:
        return aliases[lowered]
    return lowered


def is_revision_header(header: str) -> bool:
    return header.startswith("版本") or header.startswith("revision") or header == "revision"


def clean_text(value: object) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def parse_date(value: object) -> date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = clean_text(value)
    if text is None:
        return None
    for fmt in ("%Y%m%d", "%Y-%m-%d", "%Y/%m/%d"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    raise ValueError(f"Unsupported issue date format: {text}")
