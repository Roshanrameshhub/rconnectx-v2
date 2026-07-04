"""Seed sample dashboard data when the database is sparse (development only).

Creates demo users, opportunity posts, and sample activity so dashboard widgets
have content to display.

Usage (from backend/ with DATABASE_URL set):
    python scripts/seed_dashboard_data.py
"""
from __future__ import annotations

import asyncio
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import func, select

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.security import get_password_hash
from app.database import AsyncSessionLocal
from app.models.post import Post, PostType
from app.models.user import User, UserRole

DEMO_PASSWORD = "DemoPass123!"
SAMPLE_USERS = [
    {
        "username": "demo_founder",
        "email": "demo.founder@rconnectx.dev",
        "name": "Alex Rivera",
        "role": UserRole.founder,
        "skills": ["Leadership", "Product", "Fundraising"],
        "bio": "Building the next generation of collaboration tools.",
        "country": "United States",
        "company": "Rivera Labs",
    },
    {
        "username": "demo_dev",
        "email": "demo.developer@rconnectx.dev",
        "name": "Priya Sharma",
        "role": UserRole.developer,
        "skills": ["Python", "React", "TypeScript"],
        "bio": "Full-stack engineer passionate about open source.",
        "country": "India",
        "company": "TechNova",
    },
    {
        "username": "demo_investor",
        "email": "demo.investor@rconnectx.dev",
        "name": "Marcus Chen",
        "role": UserRole.investor,
        "skills": ["Venture Capital", "FinTech", "SaaS"],
        "bio": "Early-stage investor focused on B2B SaaS.",
        "country": "Singapore",
        "company": "Horizon Ventures",
    },
    {
        "username": "demo_exec",
        "email": "demo.executive@rconnectx.dev",
        "name": "Sarah Johnson",
        "role": UserRole.executive,
        "skills": ["Strategy", "Operations", "Marketing"],
        "bio": "COO helping startups scale from seed to Series B.",
        "country": "United Kingdom",
        "company": "Scale Partners",
    },
    {
        "username": "demo_mentor",
        "email": "demo.mentor@rconnectx.dev",
        "name": "David Okonkwo",
        "role": UserRole.mentor,
        "skills": ["Career Coaching", "Engineering", "Leadership"],
        "bio": "Mentoring the next generation of tech leaders.",
        "country": "Nigeria",
        "college": "MIT",
    },
]

SAMPLE_OPPORTUNITIES = [
    {
        "content": "We are hiring a senior full-stack engineer to join our core platform team.",
        "details": {
            "title": "Senior Full-Stack Engineer",
            "organization": "Rivera Labs",
            "opportunity_type": "job_opening",
            "location": "Remote",
            "work_mode": "remote",
            "application_link": "https://example.com/apply",
        },
    },
    {
        "content": "Seeking a technical co-founder for an AI-powered edtech startup.",
        "details": {
            "title": "Technical Co-Founder — EdTech AI",
            "organization": "LearnSpark",
            "opportunity_type": "co_founder_search",
            "location": "San Francisco, CA",
            "work_mode": "hybrid",
        },
    },
    {
        "content": "Series A fintech startup looking for strategic angel investors.",
        "details": {
            "title": "Series A Investment Opportunity",
            "organization": "PayFlow",
            "opportunity_type": "investment_opportunity",
            "location": "Global",
            "work_mode": "remote",
        },
    },
]


async def run() -> int:
    async with AsyncSessionLocal() as db:
        total_users = (await db.execute(select(func.count()).select_from(User))).scalar_one()
        opp_count = (
            await db.execute(
                select(func.count()).select_from(Post).where(Post.post_type == PostType.opportunity)
            )
        ).scalar_one()

        if total_users >= 6 and opp_count >= 2:
            print(f"Database already has {total_users} users and {opp_count} opportunities — skipping seed.")
            return 0

        print("Seeding dashboard sample data...")
        hashed = get_password_hash(DEMO_PASSWORD)
        created_users: list[User] = []

        for spec in SAMPLE_USERS:
            existing = (
                await db.execute(select(User).where(User.email == spec["email"]))
            ).scalar_one_or_none()
            if existing:
                created_users.append(existing)
                continue

            user = User(
                id=uuid.uuid4(),
                username=spec["username"],
                email=spec["email"],
                hashed_password=hashed,
                name=spec["name"],
                role=spec["role"],
                skills=spec["skills"],
                bio=spec["bio"],
                country=spec.get("country"),
                college=spec.get("college"),
                company=spec.get("company"),
                is_email_verified=True,
                referral_code=f"REF{spec['username'][:8].upper()}",
            )
            db.add(user)
            created_users.append(user)

        await db.flush()

        for idx, opp in enumerate(SAMPLE_OPPORTUNITIES):
            author = created_users[idx % len(created_users)]
            existing_post = (
                await db.execute(
                    select(Post).where(
                        Post.user_id == author.id,
                        Post.post_type == PostType.opportunity,
                        Post.content == opp["content"],
                    )
                )
            ).scalar_one_or_none()
            if existing_post:
                continue

            db.add(
                Post(
                    id=uuid.uuid4(),
                    user_id=author.id,
                    content=opp["content"],
                    post_type=PostType.opportunity,
                    opportunity_details=opp["details"],
                    created_at=datetime.now(timezone.utc) - timedelta(hours=idx + 1),
                )
            )

        for idx, user in enumerate(created_users[:3]):
            existing_text = (
                await db.execute(
                    select(Post).where(Post.user_id == user.id, Post.post_type == PostType.text).limit(1)
                )
            ).scalar_one_or_none()
            if existing_text:
                continue
            db.add(
                Post(
                    id=uuid.uuid4(),
                    user_id=user.id,
                    content=f"Excited to connect with the RConnectX community! Post #{idx + 1}",
                    post_type=PostType.text,
                    created_at=datetime.now(timezone.utc) - timedelta(minutes=30 * (idx + 1)),
                )
            )

        await db.commit()
        print(f"Seed complete. Demo password for sample accounts: {DEMO_PASSWORD}")
        print("Sample emails:", ", ".join(u["email"] for u in SAMPLE_USERS))
        return 0


def main() -> None:
    raise SystemExit(asyncio.run(run()))


if __name__ == "__main__":
    main()
