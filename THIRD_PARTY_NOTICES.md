# RConnectX – Third-Party Notices

This document lists open-source dependencies, generated UI libraries, and external services referenced by `rconnectx-v2`. Licenses shown below reflect common upstream licensing; exact license texts should be verified from installed package metadata or `pip-licenses` / `license-checker` during compliance review.

> **Important**: None of the third-party libraries, SDKs, or external services listed below can be assigned as exclusively owned RConnectX intellectual property.

---

## 1. Backend Python Dependencies (`backend/requirements.txt`)

| Package | Version | Category | Common Upstream License (verify) |
|---|---|---|---|
| `fastapi` | `0.115.6` | Web framework | MIT |
| `uvicorn[standard]` | `0.34.0` | ASGI server | BSD-3-Clause |
| `sqlalchemy[asyncio]` | `2.0.36` | ORM | MIT |
| `asyncpg` | `0.30.0` | PostgreSQL async driver | Apache-2.0 |
| `alembic` | `1.14.0` | DB migrations | MIT |
| `pydantic` | `2.10.3` | Validation | MIT |
| `pydantic-settings` | `2.6.1` | Settings management | MIT |
| `python-jose[cryptography]` | `3.3.0` | JWT handling | MIT |
| `passlib[bcrypt]` | `1.7.4` | Password hashing wrapper | BSD-3-Clause |
| `bcrypt` | `4.0.1` | Password hashing | Apache-2.0 |
| `python-multipart` | `0.0.20` | Multipart form uploads | Apache-2.0 |
| `httpx` | `0.28.1` | Async HTTP client | BSD-3-Clause |
| `email-validator` | `2.2.0` | Email validation | Unlicense |
| `python-dotenv` | `1.0.1` | `.env` loader | BSD-3-Clause |
| `resend` | `2.6.0` | Transactional email SDK | MIT |
| `cloudinary` | `1.44.1` | Cloud media SDK | MIT |
| `google-auth` | `2.37.0` | Google OAuth verification | Apache-2.0 |
| `pywebpush` | `2.0.1` | Web Push / VAPID | MPL-2.0 *(copyleft — review)* |
| `pytest` | `8.3.4` | Testing | MIT |

> **Flagged Dependency**: `pywebpush` is commonly licensed under **MPL-2.0** (weak file-level copyleft). Confirm compliance before redistribution or modification.  
> **Note**: `backend/package.json` also lists Node package `bcrypt@^6.0.0` (appears accidental and unused by the Python backend).  
> **Note**: `backend/app/cache/redis_cache.py` imports `redis.asyncio` optionally; `redis` is not pinned in `requirements.txt`.

---

## 2. Frontend Dependencies (`frontend/package.json`)

| Category | Packages | Common License (verify) |
|---|---|---|
| **Core Framework** | `next@16.2.6`, `react@^19`, `react-dom@^19`, `@next/font@^14.2.15`, `@vercel/analytics@1.6.1` | MIT (`@vercel/analytics`: Apache-2.0/MIT) |
| **State & HTTP** | `@tanstack/react-query@^5.100.14`, `zustand@^5.0.14`, `axios@^1.16.1` | MIT |
| **Forms & Validation** | `react-hook-form@^7.54.1`, `@hookform/resolvers@^3.9.1`, `zod@^3.24.1` | MIT |
| **UI Primitives** | 27 `@radix-ui/react-*` packages, `cmdk@1.1.1`, `embla-carousel-react@8.6.0`, `input-otp@1.4.2`, `react-day-picker@9.13.2`, `react-resizable-panels@^2.1.7`, `sonner@^1.7.1`, `vaul@^1.1.2`, `lucide-react@^0.564.0`, `geist@^1.7.2`, `next-themes@^0.4.6` | MIT (`lucide-react`: ISC) |
| **Styling & Motion** | `tailwindcss@^4.2.0`, `@tailwindcss/postcss@^4.2.0`, `tw-animate-css@1.3.3`, `class-variance-authority@^0.7.1`, `clsx@^2.1.1`, `tailwind-merge@^3.3.1`, `framer-motion@^12.40.0`, `autoprefixer@^10.4.20`, `postcss@^8.5` | MIT (`class-variance-authority`: Apache-2.0) |
| **Charts, Dates & APIs** | `recharts@2.15.0`, `date-fns@4.1.0`, `googleapis@^173.0.0` | MIT (`googleapis`: Apache-2.0) |
| **Tooling (devDeps)** | `typescript@5.7.3`, `eslint@^9.39.4`, `eslint-config-next@^16.2.7`, `@eslint/eslintrc@^3.3.5`, `@types/*` | Apache-2.0 / MIT |

### UI Scaffolding
- **shadcn/ui** (`components.json`, `components/ui/*`): Copy-pasted open-source React/Radix component templates (MIT).
- **v0.app** (`frontend/README.md`): Initial UI scaffold references a `v0.app` project (`v0-futuristic-startup-ecosystem`).

---

## 3. External APIs, Platforms & Services

| Service | Integration Status | Usage |
|---|---|---|
| **Vercel** | Active (hosting) | Frontend hosting & analytics |
| **Render** | Active (hosting) | Backend API & WebSocket hosting |
| **Supabase PostgreSQL** | Active (database) | Managed PostgreSQL database |
| **Cloudinary** | Active (requires env vars) | Image & document media storage |
| **Resend** | Active (requires env vars) | Verification, reset, welcome & notification emails |
| **Google Identity Services & Calendar API** | Active (OAuth / Calendar) | Sign-In (`gsi/client`) & Meet creation (`/api/sessions`) |
| **GitHub OAuth & REST API** | Active | Account link, repos, activity, trending |
| **OpenRouter** | Active (requires env vars) | LLM proxy (`openai/gpt-3.5-turbo`) for AI helper & question generator |
| **Jitsi Meet** | Active (iframe) | Embedded video meetings (`https://meet.jit.si/{link}`) |
| **GNews & Dev.to** | Active | News aggregation (backend + frontend feed) |
| **DictionaryAPI & Datamuse** | Active (no key) | Word definitions & synonyms |
| **Judge0, arXiv, Reddit, YouTube, Stack Exchange, NewsAPI, roadmap.sh** | Unmounted services only | Present in `backend/app/services/career/*`; no mounted API router |
