"""Stack Exchange API for Q&A trends."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.cache import cache_get, cache_set
from app.cache.ttl import INDUSTRY_TRENDS
from app.config.settings import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()
API = "https://api.stackexchange.com/2.3"


class StackExchangeCareerService:
    async def trending_tags(self, site: str = "stackoverflow", *, pagesize: int = 20) -> list[dict[str, Any]]:
        cache_key = f"stackexchange:tags:{site}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        params: dict[str, Any] = {
            "order": "desc",
            "sort": "popular",
            "site": site,
            "pagesize": pagesize,
        }
        if settings.STACKEXCHANGE_KEY:
            params["key"] = settings.STACKEXCHANGE_KEY
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.get(f"{API}/tags", params=params)
                if res.status_code != 200:
                    return []
                items = res.json().get("items", [])
                normalized = [
                    {"name": t.get("name"), "count": t.get("count", 0)}
                    for t in items
                ]
                await cache_set(cache_key, normalized, INDUSTRY_TRENDS)
                return normalized
        except Exception as exc:
            logger.warning("StackExchange error: %s", exc)
            return []

    async def search_questions(self, query: str, *, pagesize: int = 10) -> list[dict[str, Any]]:
        params: dict[str, Any] = {
            "order": "desc",
            "sort": "votes",
            "tagged": query.replace(" ", ";"),
            "site": "stackoverflow",
            "pagesize": pagesize,
        }
        if settings.STACKEXCHANGE_KEY:
            params["key"] = settings.STACKEXCHANGE_KEY
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.get(f"{API}/search", params=params)
                if res.status_code != 200:
                    return []
                return [
                    {
                        "title": q.get("title"),
                        "score": q.get("score", 0),
                        "answers": q.get("answer_count", 0),
                        "url": q.get("link"),
                        "tags": q.get("tags", [])[:5],
                    }
                    for q in res.json().get("items", [])
                ]
        except Exception:
            return []
