from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base
from app.models.mixins import TimestampMixin, utc_now


class DrawingRegisterImport(TimestampMixin, Base):
    __tablename__ = "drawing_register_imports"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"), nullable=False, index=True)
    register_name: Mapped[str] = mapped_column(String(255), nullable=False)
    register_version: Mapped[str | None] = mapped_column(String(128))
    imported_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now, nullable=False)
    imported_by: Mapped[str | None] = mapped_column(String(255))
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    remark: Mapped[str | None] = mapped_column(Text)
    total_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    drawings_created: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    drawings_updated: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    issues_created: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    issues_skipped_as_duplicates: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    packages_created: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    package_snapshots_created: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    files_matched: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    files_unmatched: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    warnings_json: Mapped[str | None] = mapped_column(Text)
    errors_json: Mapped[str | None] = mapped_column(Text)

    project: Mapped["Project"] = relationship("Project", back_populates="register_imports")
