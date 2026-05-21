"""file inventory validation

Revision ID: 0005_file_inventory_validation
Revises: 0004_register_import_summary
Create Date: 2026-05-21 00:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql


revision: str = "0005_file_inventory_validation"
down_revision: str | None = "0004_register_import_summary"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    file_match_status = postgresql.ENUM(
        "MATCHED",
        "UNMATCHED",
        "DUPLICATE_HASH",
        "AMBIGUOUS",
        "IGNORED",
        name="file_match_status",
        create_type=False,
    )
    file_match_status.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "file_scan_batches",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("scan_name", sa.String(length=255), nullable=False),
        sa.Column("scanned_at", sa.DateTime(), nullable=False),
        sa.Column("scanned_by", sa.String(length=255), nullable=True),
        sa.Column("root_path", sa.String(length=1024), nullable=False),
        sa.Column("file_count", sa.Integer(), nullable=False),
        sa.Column("matched_count", sa.Integer(), nullable=False),
        sa.Column("unmatched_count", sa.Integer(), nullable=False),
        sa.Column("duplicate_hash_count", sa.Integer(), nullable=False),
        sa.Column("remark", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_file_scan_batches_id"), "file_scan_batches", ["id"], unique=False)
    op.create_index(
        op.f("ix_file_scan_batches_project_id"), "file_scan_batches", ["project_id"], unique=False
    )

    op.create_table(
        "drawing_file_inventory",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("scan_batch_id", sa.Integer(), nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("file_path", sa.String(length=1024), nullable=False),
        sa.Column("file_ext", sa.String(length=16), nullable=False),
        sa.Column("file_size", sa.Integer(), nullable=False),
        sa.Column("file_hash", sa.String(length=64), nullable=False),
        sa.Column("detected_drawing_no", sa.String(length=128), nullable=True),
        sa.Column("matched_drawing_id", sa.Integer(), nullable=True),
        sa.Column("matched_revision_id", sa.Integer(), nullable=True),
        sa.Column("match_status", file_match_status, nullable=False),
        sa.ForeignKeyConstraint(["matched_drawing_id"], ["drawings.id"]),
        sa.ForeignKeyConstraint(["matched_revision_id"], ["drawing_revisions.id"]),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"]),
        sa.ForeignKeyConstraint(["scan_batch_id"], ["file_scan_batches.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_drawing_file_inventory_detected_drawing_no"),
        "drawing_file_inventory",
        ["detected_drawing_no"],
        unique=False,
    )
    op.create_index(
        op.f("ix_drawing_file_inventory_file_hash"),
        "drawing_file_inventory",
        ["file_hash"],
        unique=False,
    )
    op.create_index(op.f("ix_drawing_file_inventory_id"), "drawing_file_inventory", ["id"], unique=False)
    op.create_index(
        op.f("ix_drawing_file_inventory_project_id"),
        "drawing_file_inventory",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_drawing_file_inventory_scan_batch_id"),
        "drawing_file_inventory",
        ["scan_batch_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_drawing_file_inventory_scan_batch_id"), table_name="drawing_file_inventory")
    op.drop_index(op.f("ix_drawing_file_inventory_project_id"), table_name="drawing_file_inventory")
    op.drop_index(op.f("ix_drawing_file_inventory_id"), table_name="drawing_file_inventory")
    op.drop_index(op.f("ix_drawing_file_inventory_file_hash"), table_name="drawing_file_inventory")
    op.drop_index(
        op.f("ix_drawing_file_inventory_detected_drawing_no"), table_name="drawing_file_inventory"
    )
    op.drop_table("drawing_file_inventory")
    op.drop_index(op.f("ix_file_scan_batches_project_id"), table_name="file_scan_batches")
    op.drop_index(op.f("ix_file_scan_batches_id"), table_name="file_scan_batches")
    op.drop_table("file_scan_batches")
    sa.Enum(name="file_match_status").drop(op.get_bind(), checkfirst=True)
