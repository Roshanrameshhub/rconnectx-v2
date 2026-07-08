"""HTTP test post creation on production/local API using DB users."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import httpx
from sqlalchemy import select

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.security import create_access_token
from app.database import AsyncSessionLocal
from app.models.user import User, UserRole


async def run() -> None:
    api_base = sys.argv[1] if len(sys.argv) > 1 else "https://api.rconnectx.com/api"
    async with AsyncSessionLocal() as db:
        roles = [UserRole.student, UserRole.developer, UserRole.founder, UserRole.institution]
        async with httpx.AsyncClient(timeout=30.0) as client:
            for role in roles:
                result = await db.execute(
                    select(User).where(User.role == role, User.is_email_verified.is_(True)).limit(1)
                )
                user = result.scalar_one_or_none()
                if not user:
                    print(f"No user for {role.value}")
                    continue
                token = create_access_token(str(user.id))
                headers = {"Authorization": f"Bearer {token}"}
                for post_type in ["text", "startup_update"]:
                    payload = {
                        "content": f"HTTP diag {role.value} {post_type}",
                        "post_type": post_type,
                        "media": [],
                    }
                    r = await client.post(f"{api_base}/posts", json=payload, headers=headers)
                    print(
                        f"{user.email[:30]:30} role={role.value:11} type={post_type:15} "
                        f"status={r.status_code} body={r.text[:120]}"
                    )


if __name__ == "__main__":
    asyncio.run(run())
