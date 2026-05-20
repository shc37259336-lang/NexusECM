import hashlib
import re
import shutil
from pathlib import Path

WINDOWS_RESERVED_NAMES = {
    "CON",
    "PRN",
    "AUX",
    "NUL",
    *(f"COM{i}" for i in range(1, 10)),
    *(f"LPT{i}" for i in range(1, 10)),
}


def calculate_sha256(file_path: Path) -> str:
    digest = hashlib.sha256()
    with file_path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def sanitize_filename(filename: str) -> str:
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", Path(filename).name).strip(" .")
    if not cleaned:
        cleaned = "upload"

    stem = Path(cleaned).stem.upper()
    if stem in WINDOWS_RESERVED_NAMES:
        cleaned = f"_{cleaned}"
    return cleaned


def store_revision_file(
    *,
    source_file_path: Path,
    upload_root: Path,
    project_id: int,
    drawing_no: str,
    revision_no: str,
) -> tuple[str, str]:
    safe_name = sanitize_filename(source_file_path.name)
    target_dir = upload_root / str(project_id) / drawing_no.upper() / revision_no.upper()
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / safe_name
    shutil.copy2(source_file_path, target_path)
    return safe_name, target_path.as_posix()
