"""Add role, is_active, deleted_at to teacher_memberships.

Revision ID: 017_teacher_membership_role
Revises: 016_institution_verification
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "017_teacher_membership_role"
down_revision = "016_institution_verification"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add missing columns to teacher_memberships
    op.add_column("teacher_memberships", sa.Column("role", sa.String(), nullable=False, server_default="OWNER"))
    op.add_column("teacher_memberships", sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"))
    op.add_column("teacher_memberships", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))
    
    # Update existing records to have role = OWNER
    op.execute("UPDATE teacher_memberships SET role = 'OWNER' WHERE role IS NULL")


def downgrade() -> None:
    op.drop_column("teacher_memberships", "deleted_at")
    op.drop_column("teacher_memberships", "is_active")
    op.drop_column("teacher_memberships", "role")
