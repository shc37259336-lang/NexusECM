"""register import domain

Revision ID: 0003_register_import
Revises: 0002_phase_1d
Create Date: 2026-05-20
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_register_import"
down_revision: Union[str, None] = "0002_phase_1d"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("drawing_revisions", sa.Column("issue_revision", sa.String(length=64), nullable=True))
    op.add_column("drawing_revisions", sa.Column("issue_purpose", sa.String(length=128), nullable=True))
    op.add_column("drawing_revisions", sa.Column("issue_order", sa.Integer(), nullable=True))
    op.add_column("drawing_revisions", sa.Column("title_block_summary", sa.Text(), nullable=True))
    op.create_index(
        op.f("ix_drawing_revisions_issue_revision"),
        "drawing_revisions",
        ["issue_revision"],
        unique=False,
    )
    op.create_unique_constraint(
        "uq_drawing_issue_revision",
        "drawing_revisions",
        ["drawing_id", "issue_revision"],
    )

    op.execute("UPDATE drawing_revisions SET issue_revision = revision_no WHERE issue_revision IS NULL")
    op.execute("UPDATE drawing_revisions SET issue_purpose = lifecycle_status::text WHERE issue_purpose IS NULL")

    op.create_table(
        "drawing_register_imports",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("register_name", sa.String(length=255), nullable=False),
        sa.Column("register_version", sa.String(length=128), nullable=True),
        sa.Column("imported_at", sa.DateTime(), nullable=False),
        sa.Column("imported_by", sa.String(length=255), nullable=True),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("file_path", sa.String(length=1024), nullable=False),
        sa.Column("file_hash", sa.String(length=64), nullable=False),
        sa.Column("remark", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_drawing_register_imports_id"), "drawing_register_imports", ["id"], unique=False)
    op.create_index(
        op.f("ix_drawing_register_imports_project_id"),
        "drawing_register_imports",
        ["project_id"],
        unique=False,
    )

    op.create_table(
        "drawing_package_snapshots",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("drawing_id", sa.Integer(), nullable=False),
        sa.Column("register_import_id", sa.Integer(), nullable=False),
        sa.Column("packages_raw", sa.String(length=1024), nullable=True),
        sa.Column("imported_at", sa.DateTime(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["drawing_id"], ["drawings.id"]),
        sa.ForeignKeyConstraint(["register_import_id"], ["drawing_register_imports.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_drawing_package_snapshots_drawing_id"),
        "drawing_package_snapshots",
        ["drawing_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_drawing_package_snapshots_id"),
        "drawing_package_snapshots",
        ["id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_drawing_package_snapshots_register_import_id"),
        "drawing_package_snapshots",
        ["register_import_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_drawing_package_snapshots_register_import_id"), table_name="drawing_package_snapshots")
    op.drop_index(op.f("ix_drawing_package_snapshots_id"), table_name="drawing_package_snapshots")
    op.drop_index(op.f("ix_drawing_package_snapshots_drawing_id"), table_name="drawing_package_snapshots")
    op.drop_table("drawing_package_snapshots")
    op.drop_index(op.f("ix_drawing_register_imports_project_id"), table_name="drawing_register_imports")
    op.drop_index(op.f("ix_drawing_register_imports_id"), table_name="drawing_register_imports")
    op.drop_table("drawing_register_imports")
    op.drop_constraint("uq_drawing_issue_revision", "drawing_revisions", type_="unique")
    op.drop_index(op.f("ix_drawing_revisions_issue_revision"), table_name="drawing_revisions")
    op.drop_column("drawing_revisions", "title_block_summary")
    op.drop_column("drawing_revisions", "issue_order")
    op.drop_column("drawing_revisions", "issue_purpose")
    op.drop_column("drawing_revisions", "issue_revision")
