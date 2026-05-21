"""register import summary

Revision ID: 0004_register_import_summary
Revises: 0003_register_import
Create Date: 2026-05-21 00:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "0004_register_import_summary"
down_revision: str | None = "0003_register_import"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "drawing_register_imports",
        sa.Column("total_rows", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "drawing_register_imports",
        sa.Column("drawings_created", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "drawing_register_imports",
        sa.Column("drawings_updated", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "drawing_register_imports",
        sa.Column("issues_created", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "drawing_register_imports",
        sa.Column("issues_skipped_as_duplicates", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "drawing_register_imports",
        sa.Column("packages_created", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "drawing_register_imports",
        sa.Column("package_snapshots_created", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "drawing_register_imports",
        sa.Column("files_matched", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "drawing_register_imports",
        sa.Column("files_unmatched", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column("drawing_register_imports", sa.Column("warnings_json", sa.Text(), nullable=True))
    op.add_column("drawing_register_imports", sa.Column("errors_json", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("drawing_register_imports", "errors_json")
    op.drop_column("drawing_register_imports", "warnings_json")
    op.drop_column("drawing_register_imports", "files_unmatched")
    op.drop_column("drawing_register_imports", "files_matched")
    op.drop_column("drawing_register_imports", "package_snapshots_created")
    op.drop_column("drawing_register_imports", "packages_created")
    op.drop_column("drawing_register_imports", "issues_skipped_as_duplicates")
    op.drop_column("drawing_register_imports", "issues_created")
    op.drop_column("drawing_register_imports", "drawings_updated")
    op.drop_column("drawing_register_imports", "drawings_created")
    op.drop_column("drawing_register_imports", "total_rows")
