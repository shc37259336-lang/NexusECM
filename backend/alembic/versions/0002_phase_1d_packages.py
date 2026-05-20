"""phase 1d packages

Revision ID: 0002_phase_1d
Revises: 0001_phase_1a
Create Date: 2026-05-20
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_phase_1d"
down_revision: Union[str, None] = "0001_phase_1a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "packages",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "code", name="uq_project_package_code"),
    )
    op.create_index(op.f("ix_packages_id"), "packages", ["id"], unique=False)
    op.create_index(op.f("ix_packages_project_id"), "packages", ["project_id"], unique=False)

    op.create_table(
        "drawing_packages",
        sa.Column("drawing_id", sa.Integer(), nullable=False),
        sa.Column("package_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["drawing_id"], ["drawings.id"]),
        sa.ForeignKeyConstraint(["package_id"], ["packages.id"]),
        sa.PrimaryKeyConstraint("drawing_id", "package_id"),
        sa.UniqueConstraint("drawing_id", "package_id", name="uq_drawing_package"),
    )


def downgrade() -> None:
    op.drop_table("drawing_packages")
    op.drop_index(op.f("ix_packages_project_id"), table_name="packages")
    op.drop_index(op.f("ix_packages_id"), table_name="packages")
    op.drop_table("packages")
