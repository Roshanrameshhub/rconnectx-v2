"""School multi-teacher membership and homework metadata.

Revision ID: 014_school_teacher_membership
Revises: 013_email_verification
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "014_school_teacher_membership"
down_revision = "013_email_verification"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("schools", sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key("fk_schools_created_by", "schools", "users", ["created_by"], ["id"])
    op.execute("UPDATE schools SET created_by = admin_id WHERE created_by IS NULL")

    op.create_table(
        "teacher_memberships",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("status", sa.String(), nullable=False, server_default="requested"),
        sa.Column("joined_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("approved_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.UniqueConstraint("school_id", "user_id", name="uq_teacher_membership_school_user"),
    )
    op.create_index("ix_teacher_memberships_school_id", "teacher_memberships", ["school_id"])
    op.create_index("ix_teacher_memberships_user_id", "teacher_memberships", ["user_id"])

    op.add_column("homework", sa.Column("school_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("homework", sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key("fk_homework_school_id", "homework", "schools", ["school_id"], ["id"])
    op.create_foreign_key("fk_homework_created_by", "homework", "users", ["created_by"], ["id"])
    op.execute(
        """
        UPDATE homework h
        SET school_id = c.school_id,
            created_by = h.teacher_id
        FROM classrooms c
        WHERE h.classroom_id = c.id
        """
    )

    op.execute(
        """
        INSERT INTO teacher_memberships (id, school_id, user_id, status, joined_at, approved_by, is_active, deleted_at, created_at)
        SELECT gen_random_uuid(), c.school_id, c.teacher_id, 'approved', COALESCE(c.created_at, now()), s.admin_id, TRUE, NULL, now()
        FROM classrooms c
        JOIN schools s ON s.id = c.school_id
        ON CONFLICT ON CONSTRAINT uq_teacher_membership_school_user DO NOTHING
        """
    )

    op.create_table(
        "classroom_announcements",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("classroom_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("classrooms.id"), nullable=False),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("teacher_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("content", sa.Text(), server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_table(
        "classroom_assignments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("classroom_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("classrooms.id"), nullable=False),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("teacher_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("description", sa.Text(), server_default=""),
        sa.Column("due_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_table(
        "classroom_attendance",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("classroom_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("classrooms.id"), nullable=False),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("teacher_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("session_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("notes", sa.Text(), server_default=""),
        sa.Column("present_student_ids", postgresql.JSONB(), server_default="[]"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )


def downgrade() -> None:
    op.drop_table("classroom_attendance")
    op.drop_table("classroom_assignments")
    op.drop_table("classroom_announcements")
    op.drop_constraint("fk_homework_created_by", "homework", type_="foreignkey")
    op.drop_constraint("fk_homework_school_id", "homework", type_="foreignkey")
    op.drop_column("homework", "created_by")
    op.drop_column("homework", "school_id")
    op.drop_index("ix_teacher_memberships_user_id", table_name="teacher_memberships")
    op.drop_index("ix_teacher_memberships_school_id", table_name="teacher_memberships")
    op.drop_table("teacher_memberships")
    op.drop_constraint("fk_schools_created_by", "schools", type_="foreignkey")
    op.drop_column("schools", "created_by")
