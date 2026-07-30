"""YouTube Data API for learning resources."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.cache import cache_get, cache_set
from app.cache.ttl import YOUTUBE
from app.config.settings import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()
API = "https://www.googleapis.com/youtube/v3"


class YouTubeCareerService:
    async def search_playlists(self, query: str, *, max_results: int = 8) -> list[dict[str, Any]]:
        if not settings.YOUTUBE_API_KEY:
            return []
        cache_key = f"youtube:pl:{query}:{max_results}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.get(
                    f"{API}/search",
                    params={
                        "part": "snippet",
                        "q": query,
                        "type": "playlist",
                        "maxResults": max_results,
                        "key": settings.YOUTUBE_API_KEY,
                    },
                )
                if res.status_code != 200:
                    return []
                items = res.json().get("items", [])
                normalized = [
                    {
                        "title": i["snippet"]["title"],
                        "description": i["snippet"].get("description", "")[:200],
                        "channel": i["snippet"]["channelTitle"],
                        "url": f"https://www.youtube.com/playlist?list={i['id']['playlistId']}",
                        "thumbnail": i["snippet"]["thumbnails"].get("medium", {}).get("url"),
                    }
                    for i in items
                    if i.get("id", {}).get("playlistId")
                ]
                await cache_set(cache_key, normalized, YOUTUBE)
                return normalized
        except Exception as exc:
            logger.warning("YouTube search error: %s", exc)
            return []
