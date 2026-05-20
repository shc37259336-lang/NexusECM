import enum
from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Index, String, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base
from app.models.mixins import TimestampMixin


class LifecycleStatus(str, enum.Enum):
    IFA = "IFA"
    IFR = "IFR"
    IFC = "IFC"
    AS_BUILT = "AS_BUILT"
    SUPERSEDED = "SUPERSEDED"
    VOID = "VOID"


class DrawingRevision(TimestampMixin, Base):
    __tablename__ = "drawing_revisions"
    __table_args__ = (
        UniqueConstraint("drawing_id", "issue_revision", name="uq_drawing_issue_revision"),
        Index(
            "ix_one_current_revision_per_drawing",
            "drawing_id",
            unique=True,
            postgresql_where=text("is_current"),
            sqlite_where=text("is_current"),
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    drawing_id: Mapped[int] = mapped_column(ForeignKey("drawings.id"), nullable=False, index=True)
    revision_no: Mapped[str] = mapped_column(String(64), nullable=False)
    lifecycle_status: Mapped[LifecycleStatus] = mapped_column(
        Enum(LifecycleStatus, name="lifecycle_status"), nullable=False
    )
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    issue_revision: Mapped[str | None] = mapped_column(String(64), index=True)
    issue_date: Mapped[date | None] = mapped_column(Date)
    issue_purpose: Mapped[str | None] = mapped_column(String(128))
    issue_order: Mapped[int | None] = mapped_column()
    title_block_summary: Mapped[str | None] = mapped_column(Text)
    change_note: Mapped[str | None] = mapped_column(Text)
    is_current: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_void: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    void_reason: Mapped[str | None] = mapped_column(Text)
    void_at: Mapped[datetime | None] = mapped_column(DateTime)
    void_by: Mapped[str | None] = mapped_column(String(255))

    drawing: Mapped["Drawing"] = relationship(
        "Drawing", back_populates="revisions", foreign_keys=[drawing_id]
    )
