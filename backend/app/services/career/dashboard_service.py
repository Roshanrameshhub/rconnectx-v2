"""Career dashboard aggregation."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.career import CareerProfile, CareerDailyProgress, CareerResumeAnalysis
from app.models.user import User
from app.services.career.github_service import GitHubCareerService


class CareerDashboardService:
    def __init__(self) -> None:
        self.github = GitHubCareerService()

    async def get_dashboard(self, db: AsyncSession, user: User) -> dict[str, Any]:
        profile = await self._get_or_create_profile(db, user)
        github_stats = {}
        if user.github_username:
            github_stats = await self.github.user_stats(user.github_username)

        latest_resume = await db.execute(
            select(CareerResumeAnalysis)
            .where(CareerResumeAnalysis.user_id == user.id)
            .order_by(CareerResumeAnalysis.created_at.desc())
            .limit(1)
        )
        resume_row = latest_resume.scalar_one_or_none()

        skills = user.skills or []
        years = profile.years_experience if profile else 0
        readiness = self._compute_readiness(skills, years, github_stats, resume_row)

        return {
            "success": True,
            "profile": {
                "current_role": profile.current_role if profile else None,
                "desired_role": profile.desired_role if profile else None,
                "years_experience": years,
                "skill_level": profile.skill_level if profile else "intermediate",
                "skills": skills,
                "available_hours_per_week": profile.available_hours_per_week if profile else 10,
            },
            "scores": {
                "resume_score": resume_row.analysis.get("overall_score") if resume_row else None,
                "ats_score": resume_row.ats_score if resume_row else None,
                "career_readiness": readiness["career_readiness"],
                "job_readiness": readiness["job_readiness"],
                "learning_progress": readiness["learning_progress"],
            },
            "github": github_stats,
            "leetcode": {
                "username": profile.leetcode_username if profile else None,
                "note": "Connect LeetCode username in profile settings for stats",
            },
            "projects_count": github_stats.get("public_repos", 0),
        }

    async def update_profile(
        self, db: AsyncSession, user: User, data: dict[str, Any]
    ) -> CareerProfile:
        profile = await self._get_or_create_profile(db, user)
        for field in (
            "current_role",
            "desired_role",
            "years_experience",
            "skill_level",
            "leetcode_username",
            "available_hours_per_week",
        ):
            if field in data and data[field] is not None:
                setattr(profile, field, data[field])
        await db.flush()
        return profile

    async def _get_or_create_profile(self, db: AsyncSession, user: User) -> CareerProfile:
        result = await db.execute(
            select(CareerProfile).where(CareerProfile.user_id == user.id)
        )
        profile = result.scalar_one_or_none()
        if profile:
            return profile
        profile = CareerProfile(user_id=user.id)
        db.add(profile)
        await db.flush()
        return profile

    def _compute_readiness(
        self, skills: list, years: int, github: dict, resume_row
    ) -> dict[str, int]:
        base = min(100, len(skills) * 5 + years * 8)
        if github.get("public_repos", 0) > 5:
            base += 10
        if resume_row and resume_row.ats_score:
            base = int((base + resume_row.ats_score) / 2)
        base = min(100, max(0, base))
        return {
            "career_readiness": base,
            "job_readiness": max(0, base - 10 + min(years * 3, 15)),
            "learning_progress": min(100, len(skills) * 6),
        }
