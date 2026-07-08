"""Create posts as existing DB users (bypasses login) to verify backend per role."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from sqlalchemy import select, text

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.security import create_access_token
from app.database import AsyncSessionLocal
from app.models.user import User, UserRole
from app.routes.posts import create_post
from app.schemas.post import PostCreate


async def run() -> None:
    async with AsyncSessionLocal() as db:
        for role in [UserRole.student, UserRole.developer, UserRole.founder, UserRole.institution]:
            result = await db.execute(
                select(User)
                .where(User.role == role, User.is_email_verified.is_(True))
                .limit(1)
            )
            user = result.scalar_one_or_none()
            if not user:
                print(f"{role.value}: no verified user found")
                continue

            for post_type in ["text", "poll", "startup_update"]:
                body = PostCreate(content=f"diag {role.value} {post_type}", post_type=post_type)
                if post_type == "poll":
                    from app.schemas.post import PollDetailsInput, PollOptionInput

                    body = PostCreate(
                        content="diag poll?",
                        post_type="poll",
                        poll_details=PollDetailsInput(
                            options=[
                                PollOptionInput(id="1", text="A"),
                                PollOptionInput(id="2", text="B"),
                            ]
                        ),
                    )
                try:
                    # Roll back after each attempt
                    resp = await create_post(body, user, db)
                    await db.rollback()
                    print(f"OK  role={role.value} type={post_type} id={resp['post'].id}")
                except Exception as exc:
                    await db.rollback()
                    print(f"FAIL role={role.value} type={post_type} {type(exc).__name__}: {exc}")


if __name__ == "__main__":
    asyncio.run(run())
