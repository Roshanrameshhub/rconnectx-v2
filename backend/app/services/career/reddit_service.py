"""Reddit API for career discussions."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.cache import cache_get, cache_set
from app.cache.ttl import INDUSTRY_TRENDS
from app.config.settings import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class RedditCareerService:
    async def _token(self) -> str | None:
        if not settings.REDDIT_CLIENT_ID or not settings.REDDIT_CLIENT_SECRET:
            return None
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                res = await client.post(
                    "https://www.reddit.com/api/v1/access_token",
                    auth=(settings.REDDIT_CLIENT_ID, settings.REDDIT_CLIENT_SECRET),
                    data={"grant_type": "client_credentials"},
                    headers={"User-Agent": "RConnectX-CareerHub/1.0"},
                )
                if res.status_code != 200:
                    return None
                return res.json().get("access_token")
        except Exception:
            return None

    async def search_posts(self, query: str, *, limit: int = 15) -> list[dict[str, Any]]:
        cache_key = f"reddit:{query}:{limit}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        token = await self._token()
        if not token:
            return await self._public_fallback(query, limit)
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.get(
                    "https://oauth.reddit.com/search",
                    params={"q": query, "limit": limit, "sort": "relevance", "t": "month"},
                    headers={
                        "Authorization": f"Bearer {token}",
                        "User-Agent": "RConnectX-CareerHub/1.0",
                    },
                )
                if res.status_code != 200:
                    return []
                posts = res.json().get("data", {}).get("children", [])
                normalized = [
                    {
                        "title": p["data"].get("title"),
                        "subreddit": p["data"].get("subreddit"),
                        "score": p["data"].get("score", 0),
                        "comments": p["data"].get("num_comments", 0),
                        "url": f"https://reddit.com{p['data'].get('permalink', '')}",
                    }
                    for p in posts
                ]
                await cache_set(cache_key, normalized, INDUSTRY_TRENDS)
                return normalized
        except Exception as exc:
            logger.warning("Reddit search error: %s", exc)
            return []

    async def _public_fallback(self, query: str, limit: int) -> list[dict[str, Any]]:
        """Public JSON endpoints (limited, no auth)."""
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                res = await client.get(
                    f"https://www.reddit.com/search.json",
                    params={"q": query, "limit": limit},
                    headers={"User-Agent": "RConnectX-CareerHub/1.0"},
                )
                if res.status_code != 200:
                    return []
                posts = res.json().get("data", {}).get("children", [])
                return [
                    {
                        "title": p["data"].get("title"),
                        "subreddit": p["data"].get("subreddit"),
                        "score": p["data"].get("score", 0),
                        "url": f"https://reddit.com{p['data'].get('permalink', '')}",
                    }
                    for p in posts
                ]
        except Exception:
            return []
