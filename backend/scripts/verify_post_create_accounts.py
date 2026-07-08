"""Verify post creation for 5+ distinct user accounts (direct backend path)."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from sqlalchemy import select

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal
from app.models.user import User
from app.routes.posts import create_post
from app.schemas.post import PostCreate


async def run() -> None:
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(User)
            .where(User.is_email_verified.is_(True))
            .order_by(User.created_at.desc())
            .limit(20)
        )
        users = result.scalars().all()
        seen_roles: set[str] = set()
        tested = 0
        ok = 0
        for user in users:
            role = user.role.value if hasattr(user.role, "value") else str(user.role)
            if role in seen_roles and tested >= 5:
                continue
            seen_roles.add(role)
            body = PostCreate(content=f"verify post {user.email}", post_type="text", media=[])
            try:
                resp = await create_post(body, user, db)
                await db.rollback()
                ok += 1
                print(f"OK  {user.email} role={role} post_id={resp['post'].id}")
            except Exception as exc:
                await db.rollback()
                print(f"FAIL {user.email} role={role} {type(exc).__name__}: {exc}")
            tested += 1
            if tested >= 8:
                break
        print(f"\nSummary: {ok}/{tested} succeeded")


if __name__ == "__main__":
    asyncio.run(run())
