"""Judge0 code execution for Coding Arena."""

from __future__ import annotations

import base64
import logging
from typing import Any

import httpx

from app.config.settings import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# Judge0 language IDs — Python 3
DEFAULT_LANGUAGE_ID = 71


class Judge0Service:
    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if settings.JUDGE0_API_KEY:
            headers["X-RapidAPI-Key"] = settings.JUDGE0_API_KEY
            headers["X-RapidAPI-Host"] = "judge0-ce.p.rapidapi.com"
        return headers

    def _base_url(self) -> str:
        return settings.JUDGE0_API_URL.rstrip("/")

    async def execute(
        self,
        source_code: str,
        *,
        stdin: str = "",
        language_id: int = DEFAULT_LANGUAGE_ID,
        expected_output: str | None = None,
    ) -> dict[str, Any]:
        if not settings.JUDGE0_API_KEY:
            return {
                "success": False,
                "error": "JUDGE0_API_KEY is not configured",
                "stdout": "",
                "stderr": "",
                "time": None,
                "memory": None,
                "status": "unavailable",
            }
        payload: dict[str, Any] = {
            "source_code": base64.b64encode(source_code.encode()).decode(),
            "language_id": language_id,
            "stdin": base64.b64encode(stdin.encode()).decode() if stdin else "",
            "cpu_time_limit": 5,
            "memory_limit": 128000,
        }
        if expected_output is not None:
            payload["expected_output"] = base64.b64encode(expected_output.encode()).decode()
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                create = await client.post(
                    f"{self._base_url()}/submissions?base64_encoded=true&wait=true",
                    json=payload,
                    headers=self._headers(),
                )
                if create.status_code not in (200, 201):
                    return {"success": False, "error": f"Judge0 HTTP {create.status_code}"}
                data = create.json()
                stdout = data.get("stdout") or ""
                stderr = data.get("stderr") or ""
                if stdout:
                    try:
                        stdout = base64.b64decode(stdout).decode()
                    except Exception:
                        pass
                if stderr:
                    try:
                        stderr = base64.b64decode(stderr).decode()
                    except Exception:
                        pass
                status = (data.get("status") or {}).get("description", "Unknown")
                return {
                    "success": status in ("Accepted", "Wrong Answer", "Runtime Error (NZEC)"),
                    "stdout": stdout,
                    "stderr": stderr,
                    "time": data.get("time"),
                    "memory": data.get("memory"),
                    "status": status,
                }
        except Exception as exc:
            logger.warning("Judge0 error: %s", exc)
            return {"success": False, "error": str(exc), "status": "error"}
