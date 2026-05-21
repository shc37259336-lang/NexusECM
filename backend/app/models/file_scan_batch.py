from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base
from app.models.mixins import TimestampMixin, utc_now


class FileScanBatch(TimestampMixin, Base):
    __tablename__ = "file_scan_batches"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"), nullable=False, index=True)
    scan_name: Mapped[str] = mapped_column(String(255), nullable=False)
    scanned_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now, nullable=False)
    scanned_by: Mapped[str | None] = mapped_column(String(255))
    root_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    file_count: Mapped[int] = mapped_column(default=0, nullable=False)
    matched_count: Mapped[int] = mapped_column(default=0, nullable=False)
    unmatched_count: Mapped[int] = mapped_column(default=0, nullable=False)
    duplicate_hash_count: Mapped[int] = mapped_column(default=0, nullable=False)
    remark: Mapped[str | None] = mapped_column(Text)

    project: Mapped["Project"] = relationship("Project", back_populates="file_scan_batches")
    inventory: Mapped[list["DrawingFileInventory"]] = relationship(
        "DrawingFileInventory", back_populates="scan_batch", cascade="all, delete-orphan"
    )
