from sqlalchemy import ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


class DrawingPackage(Base):
    __tablename__ = "drawing_packages"
    __table_args__ = (
        UniqueConstraint("drawing_id", "package_id", name="uq_drawing_package"),
    )

    drawing_id: Mapped[int] = mapped_column(ForeignKey("drawings.id"), primary_key=True)
    package_id: Mapped[int] = mapped_column(ForeignKey("packages.id"), primary_key=True)

    drawing: Mapped["Drawing"] = relationship("Drawing", back_populates="package_links")
    package: Mapped["Package"] = relationship("Package", back_populates="drawing_links")
