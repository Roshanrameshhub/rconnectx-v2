"""Redis cache with in-memory fallback when Redis is unavailable."""

from __future__ import annotations

import json
import logging
import time
from typing import Any

from app.config.settings import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_memory: dict[str, tuple[float, Any]] = {}
_redis_client = None
_redis_checked = False


def _get_redis():
    global _redis_client, _redis_checked
    if _redis_checked:
        return _redis_client
    _redis_checked = True
    url = getattr(settings, "REDIS_URL", "") or ""
    if not url:
        return None
    try:
        import redis.asyncio as redis

        _redis_client = redis.from_url(url, decode_responses=True)
        return _redis_client
    except Exception as exc:
        logger.warning("Redis unavailable, using in-memory cache: %s", exc)
        return None


async def cache_get(key: str) -> Any | None:
    client = _get_redis()
    if client:
        try:
            raw = await client.get(f"career:{key}")
            if raw:
                return json.loads(raw)
        except Exception as exc:
            logger.debug("Redis get failed: %s", exc)
    entry = _memory.get(key)
    if not entry:
        return None
    expires_at, value = entry
    if time.time() > expires_at:
        _memory.pop(key, None)
        return None
    return value


async def cache_set(key: str, value: Any, ttl: int) -> None:
    client = _get_redis()
    if client:
        try:
            await client.setex(f"career:{key}", ttl, json.dumps(value, default=str))
            return
        except Exception as exc:
            logger.debug("Redis set failed: %s", exc)
    _memory[key] = (time.time() + ttl, value)


async def cache_delete(key: str) -> None:
    client = _get_redis()
    if client:
        try:
            await client.delete(f"career:{key}")
        except Exception:
            pass
    _memory.pop(key, None)
