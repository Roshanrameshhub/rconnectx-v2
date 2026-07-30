"""Dev.to API for developer articles."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.cache import cache_get, cache_set
from app.cache.ttl import NEWS
from app.config.settings import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()
API = "https://dev.to/api"


class DevToCareerService:
    def _headers(self) -> dict[str, str]:
        headers = {"Accept": "application/json"}
        if settings.DEVTO_API_KEY:
            headers["api-key"] = settings.DEVTO_API_KEY
        return headers

    async def search_articles(self, tag: str, *, per_page: int = 10) -> list[dict[str, Any]]:
        cache_key = f"devto:{tag}:{per_page}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.get(
                    f"{API}/articles",
                    params={"tag": tag, "per_page": per_page},
                    headers=self._headers(),
                )
                if res.status_code != 200:
                    return []
                articles = res.json()
                normalized = [
                    {
                        "title": a.get("title"),
                        "description": a.get("description"),
                        "url": a.get("url"),
                        "tags": a.get("tag_list", [])[:5],
                        "reactions": a.get("positive_reactions_count", 0),
                        "comments": a.get("comments_count", 0),
                        "published_at": a.get("published_at"),
                    }
                    for a in articles
                ]
                await cache_set(cache_key, normalized, NEWS)
                return normalized
        except Exception as exc:
            logger.warning("Dev.to error: %s", exc)
            return []
