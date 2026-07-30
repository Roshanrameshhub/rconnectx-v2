"""GitHub API for career insights."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.cache import cache_get, cache_set
from app.cache.ttl import GITHUB
from app.config.settings import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()
API = "https://api.github.com"


class GitHubCareerService:
    def _headers(self) -> dict[str, str]:
        headers = {"Accept": "application/vnd.github+json"}
        if settings.GITHUB_TOKEN:
            headers["Authorization"] = f"Bearer {settings.GITHUB_TOKEN}"
        return headers

    async def search_repositories(self, query: str, *, per_page: int = 10) -> list[dict[str, Any]]:
        cache_key = f"github:repos:{query}:{per_page}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.get(
                    f"{API}/search/repositories",
                    params={"q": query, "sort": "stars", "order": "desc", "per_page": per_page},
                    headers=self._headers(),
                )
                if res.status_code != 200:
                    logger.warning("GitHub search failed: %s", res.status_code)
                    return []
                items = res.json().get("items", [])
                normalized = [
                    {
                        "name": i.get("full_name"),
                        "description": i.get("description"),
                        "stars": i.get("stargazers_count", 0),
                        "language": i.get("language"),
                        "url": i.get("html_url"),
                        "topics": i.get("topics", [])[:5],
                    }
                    for i in items
                ]
                await cache_set(cache_key, normalized, GITHUB)
                return normalized
        except Exception as exc:
            logger.warning("GitHub search error: %s", exc)
            return []

    async def user_stats(self, username: str) -> dict[str, Any]:
        if not username:
            return {}
        cache_key = f"github:user:{username}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                user_res = await client.get(f"{API}/users/{username}", headers=self._headers())
                if user_res.status_code != 200:
                    return {}
                user = user_res.json()
                repos_res = await client.get(
                    f"{API}/users/{username}/repos",
                    params={"sort": "updated", "per_page": 30},
                    headers=self._headers(),
                )
                repos = repos_res.json() if repos_res.status_code == 200 else []
                languages: dict[str, int] = {}
                for r in repos:
                    lang = r.get("language")
                    if lang:
                        languages[lang] = languages.get(lang, 0) + 1
                result = {
                    "username": username,
                    "public_repos": user.get("public_repos", 0),
                    "followers": user.get("followers", 0),
                    "top_languages": sorted(languages, key=languages.get, reverse=True)[:5],
                    "profile_url": user.get("html_url"),
                }
                await cache_set(cache_key, result, GITHUB)
                return result
        except Exception as exc:
            logger.warning("GitHub user stats error: %s", exc)
            return {}
