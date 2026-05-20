from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base
from app.models.mixins import TimestampMixin


class Drawing(TimestampMixin, Base):
    __tablename__ = "drawings"
    __table_args__ = (
        UniqueConstraint("project_id", "drawing_no", name="uq_project_drawing_no"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"), nullable=False, index=True)
    drawing_no: Mapped[str] = mapped_column(String(128), nullable=False)
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    discipline: Mapped[str | None] = mapped_column(String(128))
    area: Mapped[str | None] = mapped_column(String(128))
    system: Mapped[str | None] = mapped_column(String(128))
    current_revision_id: Mapped[int | None] = mapped_column(
        ForeignKey("drawing_revisions.id", use_alter=True, name="fk_drawing_current_revision"),
        nullable=True,
    )

    project: Mapped["Project"] = relationship("Project", back_populates="drawings")
    revisions: Mapped[list["DrawingRevision"]] = relationship(
        "DrawingRevision",
        back_populates="drawing",
        cascade="all, delete-orphan",
        foreign_keys="DrawingRevision.drawing_id",
    )
    package_links: Mapped[list["DrawingPackage"]] = relationship(
        "DrawingPackage", back_populates="drawing", cascade="all, delete-orphan"
    )
    package_snapshots: Mapped[list["DrawingPackageSnapshot"]] = relationship(
        "DrawingPackageSnapshot", back_populates="drawing", cascade="all, delete-orphan"
    )
    current_revision: Mapped["DrawingRevision | None"] = relationship(
        "DrawingRevision", foreign_keys=[current_revision_id], post_update=True
    )
