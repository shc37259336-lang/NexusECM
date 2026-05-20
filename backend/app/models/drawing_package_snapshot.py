from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base
from app.models.mixins import TimestampMixin, utc_now


class DrawingPackageSnapshot(TimestampMixin, Base):
    __tablename__ = "drawing_package_snapshots"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    drawing_id: Mapped[int] = mapped_column(ForeignKey("drawings.id"), nullable=False, index=True)
    register_import_id: Mapped[int] = mapped_column(
        ForeignKey("drawing_register_imports.id"), nullable=False, index=True
    )
    packages_raw: Mapped[str | None] = mapped_column(String(1024))
    imported_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now, nullable=False)

    drawing: Mapped["Drawing"] = relationship("Drawing", back_populates="package_snapshots")
    register_import: Mapped["DrawingRegisterImport"] = relationship("DrawingRegisterImport")
