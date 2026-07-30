"""arXiv API for recent AI/CS papers."""

from __future__ import annotations

import logging
import xml.etree.ElementTree as ET
from typing import Any

import httpx

from app.cache import cache_get, cache_set
from app.cache.ttl import INDUSTRY_TRENDS

logger = logging.getLogger(__name__)
API = "http://export.arxiv.org/api/query"
ATOM = "{http://www.w3.org/2005/Atom}"


class ArxivCareerService:
    async def search_papers(self, query: str, *, max_results: int = 8) -> list[dict[str, Any]]:
        cache_key = f"arxiv:{query}:{max_results}"
        cached = await cache_get(cache_key)
        if cached is not None:
            return cached
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                res = await client.get(
                    API,
                    params={
                        "search_query": f"all:{query}",
                        "start": 0,
                        "max_results": max_results,
                        "sortBy": "submittedDate",
                        "sortOrder": "descending",
                    },
                )
                if res.status_code != 200:
                    return []
                root = ET.fromstring(res.text)
                papers = []
                for entry in root.findall(f"{ATOM}entry"):
                    title = (entry.find(f"{ATOM}title").text or "").strip().replace("\n", " ")
                    summary = (entry.find(f"{ATOM}summary").text or "").strip()[:300]
                    link = entry.find(f"{ATOM}id")
                    papers.append(
                        {
                            "title": title,
                            "summary": summary,
                            "url": link.text if link is not None else None,
                            "published": (entry.find(f"{ATOM}published").text or "")[:10],
                        }
                    )
                await cache_set(cache_key, papers, INDUSTRY_TRENDS)
                return papers
        except Exception as exc:
            logger.warning("arXiv error: %s", exc)
            return []
