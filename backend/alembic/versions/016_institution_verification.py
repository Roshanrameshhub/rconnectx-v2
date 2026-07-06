"""Add institution verification fields to schools table.

Revision ID: 016_institution_verification
Revises: 015_school_erp
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "016_institution_verification"
down_revision = "015_school_erp"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("schools", sa.Column("institution_type", sa.String(), nullable=True))
    op.add_column("schools", sa.Column("principal_name", sa.String(), nullable=True))
    op.add_column("schools", sa.Column("institution_email", sa.String(), nullable=True))
    op.add_column("schools", sa.Column("phone_number", sa.String(), nullable=True))
    op.add_column("schools", sa.Column("website", sa.String(), nullable=True))
    op.add_column("schools", sa.Column("government_registration_number", sa.String(), nullable=True))
    op.add_column("schools", sa.Column("institution_logo", sa.String(), nullable=True))
    op.add_column("schools", sa.Column("verification_documents", postgresql.JSONB(), nullable=True, server_default="[]"))
    op.add_column("schools", sa.Column("rejection_reason", sa.Text(), nullable=True))
    op.add_column("schools", sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("schools", sa.Column("verified_by", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key("fk_schools_verified_by", "schools", "users", ["verified_by"], ["id"])


def downgrade() -> None:
    op.drop_constraint("fk_schools_verified_by", "schools", type_="foreignkey")
    op.drop_column("schools", "verified_by")
    op.drop_column("schools", "verified_at")
    op.drop_column("schools", "rejection_reason")
    op.drop_column("schools", "verification_documents")
    op.drop_column("schools", "institution_logo")
    op.drop_column("schools", "government_registration_number")
    op.drop_column("schools", "website")
    op.drop_column("schools", "phone_number")
    op.drop_column("schools", "institution_email")
    op.drop_column("schools", "principal_name")
    op.drop_column("schools", "institution_type")
