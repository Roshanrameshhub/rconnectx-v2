"""Roadmap data from public roadmap.sh JSON API."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.cache import cache_get, cache_set
from app.cache.ttl import ROADMAP

logger = logging.getLogger(__name__)
BASE = "https://roadmap.sh"


class RoadmapService:
    """Fetches official roadmap structure from roadmap.sh."""

    SLUG_MAP = {
        "backend developer": "backend",
        "frontend developer": "frontend",
        "full stack": "full-stack",
        "devops": "devops",
        "ai engineer": "ai-engineer",
        "machine learning": "ai-engineer",
        "data engineer": "data-analyst",
        "cyber security": "cyber-security",
        "software engineer": "software-architect",
        "flutter developer": "flutter",
        "product manager": "product-manager",
        "system design": "system-design",
        "cloud engineer": "devops",
        "ml engineer": "ai-engineer",
    }

    def _slug_for_role(self, role: str) -> str:
        key = role.lower().strip()
        return self.SLUG_MAP.get(key, key.replace(" ", "-"))

    async def fetch_roadmap_topics(self, role: str) -> dict[str, Any]:
        slug = self._slug_for_role(role)
        cache_key = f"roadmap:topics:{slug}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.get(f"{BASE}/{slug}")
                if res.status_code != 200:
                    return {"slug": slug, "topics": [], "source": f"{BASE}/{slug}"}
                # roadmap.sh pages are HTML — extract via best-effort or use project JSON if available
                project_res = await client.get(
                    f"https://raw.githubusercontent.com/kamranahmedse/developer-roadmap/master/src/data/roadmaps/{slug}.json",
                )
                if project_res.status_code == 200:
                    data = project_res.json()
                    await cache_set(cache_key, data, ROADMAP)
                    return data
                result = {
                    "slug": slug,
                    "role": role,
                    "topics": [],
                    "source_url": f"{BASE}/{slug}",
                    "note": "Visit official roadmap for full structure",
                }
                await cache_set(cache_key, result, ROADMAP)
                return result
        except Exception as exc:
            logger.warning("Roadmap fetch error: %s", exc)
            return {"slug": slug, "topics": [], "error": str(exc)}
