import enum

from sqlalchemy import Enum, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


class FileMatchStatus(str, enum.Enum):
    MATCHED = "MATCHED"
    UNMATCHED = "UNMATCHED"
    DUPLICATE_HASH = "DUPLICATE_HASH"
    AMBIGUOUS = "AMBIGUOUS"
    IGNORED = "IGNORED"


class DrawingFileInventory(Base):
    __tablename__ = "drawing_file_inventory"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"), nullable=False, index=True)
    scan_batch_id: Mapped[int] = mapped_column(
        ForeignKey("file_scan_batches.id"), nullable=False, index=True
    )
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    file_ext: Mapped[str] = mapped_column(String(16), nullable=False)
    file_size: Mapped[int] = mapped_column(nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    detected_drawing_no: Mapped[str | None] = mapped_column(String(128), index=True)
    matched_drawing_id: Mapped[int | None] = mapped_column(ForeignKey("drawings.id"))
    matched_revision_id: Mapped[int | None] = mapped_column(ForeignKey("drawing_revisions.id"))
    match_status: Mapped[FileMatchStatus] = mapped_column(
        Enum(FileMatchStatus, name="file_match_status"), nullable=False
    )

    scan_batch: Mapped["FileScanBatch"] = relationship("FileScanBatch", back_populates="inventory")
    matched_drawing: Mapped["Drawing | None"] = relationship("Drawing")
    matched_revision: Mapped["DrawingRevision | None"] = relationship("DrawingRevision")
