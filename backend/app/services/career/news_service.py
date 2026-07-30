"""Hacker News + news APIs for career industry signals."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.cache import cache_get, cache_set
from app.cache.ttl import NEWS
from app.config.settings import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class HackerNewsService:
    async def search_stories(self, query: str, *, hits: int = 12) -> list[dict[str, Any]]:
        cache_key = f"hn:search:{query}:{hits}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.get(
                    "https://hn.algolia.com/api/v1/search",
                    params={"query": query, "tags": "story", "hitsPerPage": hits},
                )
                if res.status_code != 200:
                    return []
                items = res.json().get("hits", [])
                normalized = [
                    {
                        "title": h.get("title"),
                        "points": h.get("points", 0),
                        "comments": h.get("num_comments", 0),
                        "url": h.get("url") or f"https://news.ycombinator.com/item?id={h.get('objectID')}",
                    }
                    for h in items
                ]
                await cache_set(cache_key, normalized, NEWS)
                return normalized
        except Exception as exc:
            logger.warning("HN search error: %s", exc)
            return []


class CareerNewsService:
    async def fetch_tech_news(self, query: str, *, limit: int = 8) -> list[dict[str, Any]]:
        cache_key = f"career:news:{query}:{limit}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        articles: list[dict[str, Any]] = []
        if settings.GNEWS_API_KEY:
            try:
                async with httpx.AsyncClient(timeout=20.0) as client:
                    res = await client.get(
                        "https://gnews.io/api/v4/search",
                        params={"q": query, "lang": "en", "max": limit, "apikey": settings.GNEWS_API_KEY},
                    )
                    if res.status_code == 200:
                        for a in res.json().get("articles", []):
                            articles.append(
                                {
                                    "title": a.get("title"),
                                    "description": a.get("description"),
                                    "url": a.get("url"),
                                    "source": (a.get("source") or {}).get("name"),
                                    "published_at": a.get("publishedAt"),
                                }
                            )
            except Exception as exc:
                logger.warning("GNews error: %s", exc)
        if not articles and settings.NEWS_API_KEY:
            try:
                async with httpx.AsyncClient(timeout=20.0) as client:
                    res = await client.get(
                        "https://newsapi.org/v2/everything",
                        params={"q": query, "pageSize": limit, "apiKey": settings.NEWS_API_KEY},
                    )
                    if res.status_code == 200:
                        for a in res.json().get("articles", []):
                            articles.append(
                                {
                                    "title": a.get("title"),
                                    "description": a.get("description"),
                                    "url": a.get("url"),
                                    "source": (a.get("source") or {}).get("name"),
                                    "published_at": a.get("publishedAt"),
                                }
                            )
            except Exception as exc:
                logger.warning("NewsAPI error: %s", exc)
        if articles:
            await cache_set(cache_key, articles, NEWS)
        return articles
