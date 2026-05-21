from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base
from app.models.mixins import TimestampMixin


class Project(TimestampMixin, Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    code: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text)

    drawings: Mapped[list["Drawing"]] = relationship(
        "Drawing", back_populates="project", cascade="all, delete-orphan"
    )
    packages: Mapped[list["Package"]] = relationship(
        "Package", back_populates="project", cascade="all, delete-orphan"
    )
    register_imports: Mapped[list["DrawingRegisterImport"]] = relationship(
        "DrawingRegisterImport", back_populates="project", cascade="all, delete-orphan"
    )
    file_scan_batches: Mapped[list["FileScanBatch"]] = relationship(
        "FileScanBatch", back_populates="project", cascade="all, delete-orphan"
    )
