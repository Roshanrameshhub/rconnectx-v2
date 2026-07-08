"""
Multi-role post creation diagnostic.
Usage: python scripts/test_post_create_roles.py [--base-url http://localhost:8000/api]
"""
from __future__ import annotations

import argparse
import asyncio
import sys
import uuid
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

ROLES = ["student", "developer", "founder", "mentor", "executive", "investor", "institution"]
POST_TYPES = ["text", "poll", "startup_update", "event"]


async def signup_login(client: httpx.AsyncClient, base: str, role: str) -> tuple[str | None, str]:
    email = f"postdiag_{role}_{uuid.uuid4().hex[:8]}@diag.rconnectx.test"
    password = "TestPass123!"
    name = f"Diag {role.title()}"

    r = await client.post(
        f"{base}/auth/signup",
        json={
            "name": name,
            "email": email,
            "password": password,
            "role": role,
            "country": "India",
        },
    )
    signup_status = r.status_code
    signup_body = r.text[:300]

    # Try login (may fail if email verification required)
    lr = await client.post(f"{base}/auth/login", json={"email": email, "password": password})
    token = None
    if lr.status_code == 200:
        token = lr.json().get("access_token")

    return token, f"signup={signup_status} login={lr.status_code} signup_body={signup_body[:120]}"


async def create_post(
    client: httpx.AsyncClient, base: str, token: str, post_type: str
) -> tuple[int, str]:
    headers = {"Authorization": f"Bearer {token}"}
    payload = {
        "content": f"Diagnostic {post_type} post from script",
        "post_type": post_type,
        "media": [],
    }
    if post_type == "poll":
        payload["poll_details"] = {
            "options": [
                {"id": "a", "text": "Yes"},
                {"id": "b", "text": "No"},
            ]
        }
    r = await client.post(f"{base}/posts", json=payload, headers=headers)
    return r.status_code, r.text[:400]


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://127.0.0.1:8000/api")
    parser.add_argument("--token", help="Use existing bearer token for single-user test")
    parser.add_argument("--post-type", default="text")
    args = parser.parse_args()
    base = args.base_url.rstrip("/")

    async with httpx.AsyncClient(timeout=30.0) as client:
        if args.token:
            status, body = await create_post(client, base, args.token, args.post_type)
            print(f"token user | {args.post_type} | {status} | {body}")
            return

        print(f"Testing against {base}\n")
        for role in ROLES:
            token, auth_info = await signup_login(client, base, role)
            print(f"\n=== {role.upper()} === {auth_info}")
            if not token:
                print("  SKIP: no token (email verification likely required)")
                continue
            for pt in POST_TYPES:
                status, body = await create_post(client, base, token, pt)
                mark = "OK" if status == 201 else "FAIL"
                print(f"  [{mark}] post_type={pt} status={status}")
                if status != 201:
                    print(f"       {body}")


if __name__ == "__main__":
    asyncio.run(main())
