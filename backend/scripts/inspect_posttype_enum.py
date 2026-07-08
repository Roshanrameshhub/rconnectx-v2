"""Check posttype enum values and role distribution in the database."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from sqlalchemy import text

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import engine


async def run() -> None:
    async with engine.connect() as conn:
        print("=== posttype enum labels ===")
        rows = await conn.execute(
            text(
                """
                SELECT e.enumlabel
                FROM pg_type t
                JOIN pg_enum e ON t.oid = e.enumtypid
                WHERE t.typname = 'posttype'
                ORDER BY e.enumsortorder
                """
            )
        )
        labels = [r[0] for r in rows.all()]
        if labels:
            print(labels)
        else:
            print("(no posttype enum — column may be VARCHAR)")

        print("\n=== posts.post_type column type ===")
        col = await conn.execute(
            text(
                """
                SELECT data_type, udt_name
                FROM information_schema.columns
                WHERE table_name = 'posts' AND column_name = 'post_type'
                """
            )
        )
        print(col.fetchone())

        print("\n=== user roles (top) ===")
        roles = await conn.execute(
            text("SELECT role::text, count(*) FROM users GROUP BY role::text ORDER BY count(*) DESC LIMIT 15")
        )
        for row in roles.all():
            print(row)

        print("\n=== recent posts (5) ===")
        recent = await conn.execute(
            text(
                """
                SELECT p.id, p.post_type::text, u.role::text, left(p.content, 40), p.created_at
                FROM posts p
                JOIN users u ON u.id = p.user_id
                ORDER BY p.created_at DESC
                LIMIT 5
                """
            )
        )
        for row in recent.all():
            print(row)


if __name__ == "__main__":
    asyncio.run(run())
