"""phase 1a models

Revision ID: 0001_phase_1a
Revises:
Create Date: 2026-05-20
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_phase_1a"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    lifecycle_status = postgresql.ENUM(
        "IFA",
        "IFR",
        "IFC",
        "AS_BUILT",
        "SUPERSEDED",
        "VOID",
        name="lifecycle_status",
        create_type=False,
    )
    lifecycle_status.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "projects",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
    )
    op.create_index(op.f("ix_projects_code"), "projects", ["code"], unique=False)
    op.create_index(op.f("ix_projects_id"), "projects", ["id"], unique=False)

    op.create_table(
        "drawings",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("drawing_no", sa.String(length=128), nullable=False),
        sa.Column("title", sa.String(length=500), nullable=False),
        sa.Column("discipline", sa.String(length=128), nullable=True),
        sa.Column("area", sa.String(length=128), nullable=True),
        sa.Column("system", sa.String(length=128), nullable=True),
        sa.Column("current_revision_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "drawing_no", name="uq_project_drawing_no"),
    )
    op.create_index(op.f("ix_drawings_id"), "drawings", ["id"], unique=False)
    op.create_index(op.f("ix_drawings_project_id"), "drawings", ["project_id"], unique=False)

    op.create_table(
        "drawing_revisions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("drawing_id", sa.Integer(), nullable=False),
        sa.Column("revision_no", sa.String(length=64), nullable=False),
        sa.Column("lifecycle_status", lifecycle_status, nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("file_path", sa.String(length=1024), nullable=False),
        sa.Column("file_hash", sa.String(length=64), nullable=False),
        sa.Column("issue_date", sa.Date(), nullable=True),
        sa.Column("change_note", sa.Text(), nullable=True),
        sa.Column("is_current", sa.Boolean(), nullable=False),
        sa.Column("is_void", sa.Boolean(), nullable=False),
        sa.Column("void_reason", sa.Text(), nullable=True),
        sa.Column("void_at", sa.DateTime(), nullable=True),
        sa.Column("void_by", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["drawing_id"], ["drawings.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_one_current_revision_per_drawing",
        "drawing_revisions",
        ["drawing_id"],
        unique=True,
        postgresql_where=sa.text("is_current"),
    )
    op.create_index(
        op.f("ix_drawing_revisions_drawing_id"),
        "drawing_revisions",
        ["drawing_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_drawing_revisions_file_hash"),
        "drawing_revisions",
        ["file_hash"],
        unique=False,
    )
    op.create_index(op.f("ix_drawing_revisions_id"), "drawing_revisions", ["id"], unique=False)

    op.create_foreign_key(
        "fk_drawing_current_revision",
        "drawings",
        "drawing_revisions",
        ["current_revision_id"],
        ["id"],
    )


def downgrade() -> None:
    op.drop_constraint("fk_drawing_current_revision", "drawings", type_="foreignkey")
    op.drop_index(op.f("ix_drawing_revisions_id"), table_name="drawing_revisions")
    op.drop_index(op.f("ix_drawing_revisions_file_hash"), table_name="drawing_revisions")
    op.drop_index(op.f("ix_drawing_revisions_drawing_id"), table_name="drawing_revisions")
    op.drop_index("ix_one_current_revision_per_drawing", table_name="drawing_revisions")
    op.drop_table("drawing_revisions")
    op.drop_index(op.f("ix_drawings_project_id"), table_name="drawings")
    op.drop_index(op.f("ix_drawings_id"), table_name="drawings")
    op.drop_table("drawings")
    op.drop_index(op.f("ix_projects_id"), table_name="projects")
    op.drop_index(op.f("ix_projects_code"), table_name="projects")
    op.drop_table("projects")
    sa.Enum(name="lifecycle_status").drop(op.get_bind(), checkfirst=True)
