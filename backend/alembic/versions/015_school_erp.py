"""School ERP: soft delete, roles, academic years, subjects, audit, notifications.

Revision ID: 015_school_erp
Revises: 014_school_teacher_membership
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "015_school_erp"
down_revision = "014_school_teacher_membership"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Soft delete columns
    for table in ("schools", "teacher_memberships", "classrooms", "homework", "classroom_announcements", "classroom_assignments", "classroom_attendance"):
        op.add_column(table, sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")))
        op.add_column(table, sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))

    op.add_column("classrooms", sa.Column("status", sa.String(), nullable=False, server_default="ACTIVE"))
    op.add_column("classrooms", sa.Column("academic_year_id", postgresql.UUID(as_uuid=True), nullable=True))

    op.create_table(
        "academic_years",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("is_current", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_archived", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.UniqueConstraint("school_id", "name", name="uq_academic_year_school_name"),
    )
    op.create_index("ix_academic_years_school_id", "academic_years", ["school_id"])

    op.create_foreign_key("fk_classrooms_academic_year_id", "classrooms", "academic_years", ["academic_year_id"], ["id"])

    op.create_table(
        "subjects",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("code", sa.String(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.UniqueConstraint("school_id", "code", name="uq_subject_school_code"),
    )
    op.create_index("ix_subjects_school_id", "subjects", ["school_id"])

    op.create_table(
        "classroom_subjects",
        sa.Column("classroom_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("classrooms.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("subject_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("subjects.id", ondelete="CASCADE"), primary_key=True),
    )

    op.create_table(
        "institution_roles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("role", sa.String(), nullable=False, server_default="OWNER"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.UniqueConstraint("school_id", "user_id", name="uq_institution_role_school_user"),
    )
    op.create_index("ix_institution_roles_school_id", "institution_roles", ["school_id"])
    op.create_index("ix_institution_roles_user_id", "institution_roles", ["user_id"])

    op.execute(
        """
        INSERT INTO institution_roles (id, school_id, user_id, role, is_active, created_at)
        SELECT gen_random_uuid(), s.id, s.admin_id, 'OWNER', true, COALESCE(s.created_at, now())
        FROM schools s
        WHERE s.admin_id IS NOT NULL
        ON CONFLICT ON CONSTRAINT uq_institution_role_school_user DO NOTHING
        """
    )

    op.execute(
        """
        INSERT INTO academic_years (id, school_id, name, is_current, is_archived, is_active, created_at)
        SELECT gen_random_uuid(), s.id,
               to_char(COALESCE(s.created_at, now()), 'YYYY') || '-' || to_char(COALESCE(s.created_at, now()) + interval '1 year', 'YY'),
               true, false, true, now()
        FROM schools s
        """
    )

    op.execute(
        """
        UPDATE classrooms c
        SET academic_year_id = ay.id
        FROM academic_years ay
        WHERE ay.school_id = c.school_id AND ay.is_current = true AND c.academic_year_id IS NULL
        """
    )

    op.add_column("homework", sa.Column("subject_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("classroom_announcements", sa.Column("subject_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("classroom_assignments", sa.Column("subject_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("classroom_attendance", sa.Column("subject_id", postgresql.UUID(as_uuid=True), nullable=True))

    op.create_foreign_key("fk_homework_subject_id", "homework", "subjects", ["subject_id"], ["id"])
    op.create_foreign_key("fk_announcement_subject_id", "classroom_announcements", "subjects", ["subject_id"], ["id"])
    op.create_foreign_key("fk_assignment_subject_id", "classroom_assignments", "subjects", ["subject_id"], ["id"])
    op.create_foreign_key("fk_attendance_subject_id", "classroom_attendance", "subjects", ["subject_id"], ["id"])

    op.create_table(
        "classroom_transfer_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("classroom_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("classrooms.id"), nullable=False),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("from_teacher_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("to_teacher_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("transferred_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_classroom_transfer_logs_classroom_id", "classroom_transfer_logs", ["classroom_id"])

    op.create_table(
        "school_audit_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("action", sa.String(), nullable=False),
        sa.Column("entity", sa.String(), nullable=False),
        sa.Column("entity_id", sa.String(), nullable=True),
        sa.Column("metadata", postgresql.JSONB(), server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_school_audit_logs_school_id", "school_audit_logs", ["school_id"])
    op.create_index("ix_school_audit_logs_user_id", "school_audit_logs", ["user_id"])
    op.create_index("ix_school_audit_logs_action", "school_audit_logs", ["action"])
    op.create_index("ix_school_audit_logs_entity", "school_audit_logs", ["entity"])
    op.create_index("ix_school_audit_logs_created_at", "school_audit_logs", ["created_at"])

    op.create_table(
        "school_notifications",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("school_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("notification_type", sa.String(), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("message", sa.Text(), server_default=""),
        sa.Column("metadata", postgresql.JSONB(), server_default="{}"),
        sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_school_notifications_user_id", "school_notifications", ["user_id"])
    op.create_index("ix_school_notifications_school_id", "school_notifications", ["school_id"])
    op.create_index("ix_school_notifications_is_read", "school_notifications", ["is_read"])
    op.create_index("ix_school_notifications_created_at", "school_notifications", ["created_at"])

    op.create_index("ix_classrooms_school_status", "classrooms", ["school_id", "status"])
    op.create_index("ix_homework_classroom_active", "homework", ["classroom_id", "is_active"])


def downgrade() -> None:
    op.drop_index("ix_homework_classroom_active", table_name="homework")
    op.drop_index("ix_classrooms_school_status", table_name="classrooms")
    op.drop_table("school_notifications")
    op.drop_table("school_audit_logs")
    op.drop_table("classroom_transfer_logs")
    op.drop_constraint("fk_attendance_subject_id", "classroom_attendance", type_="foreignkey")
    op.drop_constraint("fk_assignment_subject_id", "classroom_assignments", type_="foreignkey")
    op.drop_constraint("fk_announcement_subject_id", "classroom_announcements", type_="foreignkey")
    op.drop_constraint("fk_homework_subject_id", "homework", type_="foreignkey")
    op.drop_column("classroom_attendance", "subject_id")
    op.drop_column("classroom_assignments", "subject_id")
    op.drop_column("classroom_announcements", "subject_id")
    op.drop_column("homework", "subject_id")
    op.drop_constraint("fk_classrooms_academic_year_id", "classrooms", type_="foreignkey")
    op.drop_table("institution_roles")
    op.drop_table("classroom_subjects")
    op.drop_table("subjects")
    op.drop_table("academic_years")
    op.drop_column("classrooms", "academic_year_id")
    op.drop_column("classrooms", "status")
    for table in ("classroom_attendance", "classroom_assignments", "classroom_announcements", "homework", "classrooms", "teacher_memberships", "schools"):
        op.drop_column(table, "deleted_at")
        op.drop_column(table, "is_active")
