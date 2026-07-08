"""Widen posts.image_url for long CDN URLs.

Revision ID: 019_post_image_url_length
Revises: 017_teacher_membership_role
Create Date: 2026-07-08
"""
from alembic import op

revision = "019_post_image_url_length"
down_revision = "017_teacher_membership_role"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE posts
        ALTER COLUMN image_url TYPE VARCHAR(2048)
        USING left(image_url, 2048)
        """
    )


def downgrade() -> None:
    op.execute(
        """
        ALTER TABLE posts
        ALTER COLUMN image_url TYPE VARCHAR(500)
        USING left(image_url, 500)
        """
    )
