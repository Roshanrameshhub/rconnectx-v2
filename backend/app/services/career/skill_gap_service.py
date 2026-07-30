"""AI Skill Gap Analysis."""

from __future__ import annotations

from typing import Any

from app.cache import cache_get, cache_set
from app.cache.ttl import SKILL_GAP
from app.services.career.devto_service import DevToCareerService
from app.services.career.github_service import GitHubCareerService
from app.services.career.llm_service import CareerLLMService
from app.services.career.roadmap_service import RoadmapService
from app.services.career.stackexchange_service import StackExchangeCareerService


class SkillGapService:
    def __init__(self) -> None:
        self.llm = CareerLLMService()
        self.roadmap = RoadmapService()
        self.github = GitHubCareerService()
        self.stack = StackExchangeCareerService()
        self.devto = DevToCareerService()

    async def analyze(self, payload: dict[str, Any]) -> dict[str, Any]:
        current = payload.get("current_role", "")
        desired = payload.get("desired_role", "")
        skills = payload.get("skills", [])
        experience = payload.get("years_experience", 0)
        cache_key = f"skillgap:{desired}:{':'.join(sorted(skills))}:{experience}"
        cached = await cache_get(cache_key)
        if cached:
            return cached

        roadmap_data = await self.roadmap.fetch_roadmap_topics(desired)
        so_tags = await self.stack.trending_tags()
        repos = await self.github.search_repositories(f"{desired} tutorial", per_page=5)
        articles = await self.devto.search_articles(desired.lower().replace(" ", ""), per_page=5)

        evidence = {
            "roadmap_topics": roadmap_data,
            "trending_stack_tags": so_tags[:15],
            "github_learning_repos": repos,
            "devto_articles": articles,
        }

        try:
            result = await self.llm.complete_json(
                system=(
                    "You are a career intelligence analyst. Use ONLY the evidence provided. "
                    "Identify skill gaps between current and desired roles. "
                    "Return JSON with keys: strengths (array), missing_skills (array of objects with "
                    "skill, priority_rank, estimated_weeks, difficulty, future_demand, salary_impact_note, why_it_matters), "
                    "learning_roadmap (array of weekly phases with week, focus, tasks), "
                    "summary (string)."
                ),
                user=(
                    f"Current role: {current}\nDesired role: {desired}\n"
                    f"User skills: {skills}\nYears experience: {experience}\n\n"
                    f"Evidence:\n{evidence}"
                ),
            )
            result["success"] = True
            result["evidence_sources"] = {
                "roadmap": roadmap_data.get("source_url") or roadmap_data.get("slug"),
                "stackoverflow_tags": len(so_tags),
                "github_repos": len(repos),
                "devto_articles": len(articles),
            }
            await cache_set(cache_key, result, SKILL_GAP)
            return result
        except Exception as exc:
            return {
                "success": False,
                "error": str(exc),
                "evidence_sources": evidence,
                "message": "AI analysis unavailable. Configure OPENROUTER_API_KEY.",
            }
