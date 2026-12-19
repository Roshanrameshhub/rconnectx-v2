# RConnectX

**RConnectX** (v2) is a full-stack networking, community, ecosystem, and educational collaboration platform built during an internship at **Rakshan Earth and Space Tech (REST)**. It combines professional networking (multi-role profiles, connections, feed, recommendations), real-time messaging, communities, startup/ecosystem showcases, GitHub and news integrations, AI-assisted study/dictionary tools, a multi-tenant School ERP portal, and a Super Admin governance console.

> **Handover Notice**: This documentation was generated from a direct source-code audit of the `rconnectx-v2` repository to support official technical handover and intellectual property transfer to **Rakshan Earth and Space Tech (REST)**. It supersedes legacy README files (`backend/README.md` referencing the former "Nexus" brand and `frontend/README.md` containing unmodified v0 boilerplate).

---

## Documentation Index

| Document | Purpose |
|---|---|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System architecture, Mermaid diagrams, auth/RBAC, WebSockets, caching, and design patterns |
| [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | Complete REST & WebSocket endpoint reference verified against FastAPI routers and Next.js API routes |
| [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) | SQLAlchemy models, table relationships, enums, Alembic migration history, and runtime schema patches |
| [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) | Production deployment on Vercel, Render, and Supabase PostgreSQL, plus CORS/OAuth/troubleshooting |
| [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) | Complete reference of backend and frontend environment variables (no secret values) |
| [IP_HANDOVER_INVENTORY.md](./IP_HANDOVER_INVENTORY.md) | Module-by-module IP inventory, Git contribution summary, and ownership boundaries |
| [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) | Open-source dependencies, external APIs/SDKs, and license/attribution notes |
| [TECHNICAL_HANDOVER_CHECKLIST.md](./TECHNICAL_HANDOVER_CHECKLIST.md) | Actionable migration and ownership transfer checklist for engineering handover |

---

## 1. Problem Statement & Objectives

Students, developers, founders, mentors, investors, executives, and educational institutions often rely on fragmented tools for networking, community discussions, startup discovery, news curation, real-time messaging, and academic/classroom coordination. RConnectX aims to unify these workflows into a single role-aware platform with:

- Role-based onboarding and smart peer recommendations across ecosystem roles (`founder`, `developer`, `mentor`, `student`, `executive`, `investor`, `institution`).
- Social engagement (posts, polls, opportunities, reposts, bookmarks, reactions, nested comments, and daily login streaks).
- Real-time direct messaging, presence tracking, and Web Push notifications.
- Communities, threaded discussions, teams, workspaces, startups/ecosystem listings, and bug tracking.
- A multi-tenant **School ERP** module for institution verification, teacher membership approvals, classrooms, academic years, subjects, homework/assignments, submissions, grading, and announcements.
- A **Super Admin** console for moderation reports, user management, identity verification, institution approvals, announcements, broadcasts, pinned content, referrals, and analytics.

---

## 2. Key Features & Implementation Status

Statuses below are verified directly against the source code:

| Area | Status | Notes |
|---|---|---|
| Email/password auth, JWT access/refresh, email verification, password reset | **Implemented** | Stateless logout (no server-side token revocation blocklist). |
| Google OAuth Sign-In | **Implemented** | Frontend uses Google Identity Services (`gsi/client`); backend verifies `id_token`. |
| GitHub OAuth & repo analytics/AI assistant | **Implemented** | Connects GitHub account, fetches repos/contributions/languages/trending. |
| Profiles, multi-role signup, follow, connections, recommendations | **Implemented** | Rule-based `NetworkGraph` + role-compatibility scoring in backend. |
| Feed, posts, opportunities, polls, comments, reactions, bookmarks, reposts | **Implemented** | Ranked feed scoring (`feed_ranking_service.py`). |
| Real-time messaging & presence (WebSockets) | **Partially Implemented** | Works single-process in-memory; double `accept()` bug in `routes.py` and no client auto-reconnect. |
| Browser Web Push notifications (VAPID) | **Implemented** | Service worker (`public/sw.js`) + `pywebpush`; requires VAPID keys in prod. |
| Communities, discussions, teams, workspaces | **Implemented** | Workspaces have backend routes; teams/communities have full UI & APIs. |
| Startups / Ecosystem hub | **Implemented** | `/startups/*` frontend routes redirect to `/ecosystem/*`. |
| School ERP (institutions, teachers, classrooms, homework, grading, audit) | **Implemented** | Multi-tenant RBAC (`OWNER`, `ADMIN`, `ACADEMIC_COORDINATOR`, approved teacher, student). |
| Super Admin console | **Implemented** | 39 routes under `/api/admin`; moderation, verification, broadcasts, streaks, settings. |
| Referrals | **Partially Implemented** | Backend has duplicate `/api/referrals` routers; `get_all_referrals` has a duplicate `User` join bug; Google signup skips referral code generation. |
| Meetings & Jitsi embed | **Partially Implemented** | Backend `/api/meetings` persists to DB; Next.js `/api/sessions` uses **in-memory** store + Google Calendar. |
| Collaboration / Bug Tracker | **Partially Implemented** | Backend `/api/bugs` uses DB; frontend `/bugs` uses `services/collaboration-api.ts` backed by **in-memory** Next.js `/api/collaboration` routes. |
| News hub (GNews & Dev.to) | **Implemented** | Backend `/api/news/*` + direct frontend fetches on feed page. |
| AI Homework Help & Dictionary | **Implemented** | Uses OpenRouter (`openai/gpt-3.5-turbo`), DictionaryAPI, and Datamuse. |
| AI School Question Generator | **Implemented** | Backend `/api/schools/ai/*` via OpenRouter with regex fallback. |
| AI Profile / Reply / Writing assistants & RAG upload | **Planned / Stubbed** | Frontend services (`services/ai-*.ts`) throw `*_UNAVAILABLE`. |
| Career Hub (Judge0, arXiv, Reddit, YouTube, StackExchange, roadmaps) | **Partially Implemented** | Models, cache, dependency, and 12 services exist in backend, **no router mounted** in `app/main.py`. |
| Offline PWA / Web App Manifest | **Planned / Not Implemented** | `public/sw.js` handles push notifications only; no offline caching or `manifest.json`. |

---

## 3. Technology Stack

| Layer | Technology | Version (from manifests) |
|---|---|---|
| **Frontend Framework** | Next.js (App Router, Turbopack) | `16.2.6` |
| **UI Library** | React / React DOM | `^19` |
| **Language (Frontend)** | TypeScript | `5.7.3` |
| **Styling** | Tailwind CSS, `tw-animate-css`, shadcn/ui (`new-york`), Radix UI | `^4.2.0` |
| **State & Data Fetching** | Zustand, TanStack React Query, Axios | `^5.0.14`, `^5.100.14`, `^1.16.1` |
| **Forms / Validation** | React Hook Form, Zod | `^7.54.1`, `^3.24.1` |
| **Charts / Motion / Icons** | Recharts, Framer Motion, Lucide React | `2.15.0`, `^12.40.0`, `^0.564.0` |
| **Backend Framework** | FastAPI + Uvicorn | `0.115.6` / `0.34.0` |
| **Language (Backend)** | Python | `3.12.10` |
| **ORM / Migrations** | SQLAlchemy (async) + `asyncpg` + Alembic | `2.0.36` / `0.30.0` / `1.14.0` |
| **Auth / Security** | `python-jose[cryptography]`, `bcrypt`, `passlib[bcrypt]`, `google-auth` | `3.3.0` / `4.0.1` / `1.7.4` / `2.37.0` |
| **Email / Storage / Push** | Resend, Cloudinary, `pywebpush` | `2.6.0` / `1.44.1` / `2.0.1` |
| **Database** | PostgreSQL (Supabase in production) | — |
| **Hosting** | Vercel (Frontend), Render (Backend), Supabase (DB), GitHub (Source) | — |

---

## 4. System Architecture

```mermaid
flowchart LR
    User["Browser / PWA User"] --> Vercel["Vercel\nNext.js 16 Frontend\n(www.rconnectx.com)"]
    Vercel -->|"REST (Axios / fetch)\nBearer JWT"| Render["Render\nFastAPI Backend\n(api.rconnectx.com)"]
    Vercel -->|"WebSocket\n/api/ws & /api/ws/presence"| Render
    Vercel -->|"Local Route Handlers\n/api/sessions & /api/collaboration"| GCal["Google Calendar API\n(Meet creation)"]
    Vercel -.->|"Client-side OAuth / Embed"| ExtFE["Google GSI / Jitsi Meet /\nDev.to / GNews (optional)"]
    Render -->|"asyncpg / SQLAlchemy"| Supabase["Supabase PostgreSQL"]
    Render --> Cloudinary["Cloudinary Media Storage"]
    Render --> Resend["Resend Transactional Email"]
    Render --> WebPush["Web Push (VAPID)"]
    Render --> OpenRouter["OpenRouter LLM API"]
    Render --> GitHub["GitHub OAuth & REST API"]
    Render --> NewsExt["GNews / Dev.to / DictionaryAPI / Datamuse"]
    Render -.->|"Optional"| Redis["Redis Cache\n(in-memory fallback)"]
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed component, sequence, and authentication diagrams.

---

## 5. Repository Structure

The Git repository root is inside `rconnectx-v2/` (within the workspace directory `/home/roshan/Documents/rconnectx/`).

```text
rconnectx-v2/
├── .git/                          # Git repository (branch: master, 51 commits)
├── .gitignore                     # Ignores .env, .env.local, venv/, node_modules/, .next/, *.db
├── backend/                       # FastAPI Python backend
│   ├── alembic/                   # Alembic migration environment & 18 version scripts
│   ├── alembic.ini                # Alembic configuration
│   ├── app/
│   │   ├── api/                   # Feature routers (schools, ERP, AI, bugs, referrals, institutions)
│   │   ├── cache/                 # Redis async cache with in-memory fallback (Career Hub TTLs)
│   │   ├── config/settings.py     # Active Pydantic BaseSettings configuration
│   │   ├── core/                  # JWT/bcrypt security helpers (+ unused duplicate config.py)
│   │   ├── database.py            # Async engine, session factory, runtime DDL schema patches
│   │   ├── db/base.py             # Re-exports Base, get_db, engine, init_db
│   │   ├── dependencies/          # Auth (CurrentUser, SuperAdminUser) & career role deps
│   │   ├── diagnostics/           # Temporary DB startup diagnostic helper
│   │   ├── main.py                # FastAPI entrypoint, CORS, lifespan, router mounting
│   │   ├── models/                # 26 SQLAlchemy model modules
│   │   ├── routes/                # 26 core API route modules (auth, admin, posts, etc.)
│   │   ├── schemas/               # 23 Pydantic request/response schema modules
│   │   ├── services/              # Business logic, external APIs, School ERP & 12 career services
│   │   ├── utils/                 # Country, location, path, helper, and user-mapper utilities
│   │   └── websocket/             # In-memory WebSocket manager & routes (+ broken meeting_ws.py)
│   ├── scripts/                   # 21 maintenance, diagnostic, seed & migration scripts
│   ├── tests/                     # 2 pytest test suites (test_api.py, test_recommendation_service.py)
│   ├── uploads/                   # 13 legacy uploaded files tracked in Git
│   ├── .env.example               # Backend environment variable template
│   ├── .python-version            # Python 3.12.10
│   ├── runtime.txt                # Python 3.12.10 (Render runtime)
│   ├── requirements.txt           # 19 pinned Python dependencies
│   ├── requirements_no_asyncpg.txt# Copy of requirements.txt omitting asyncpg
│   ├── package.json               # Accidental Node.js bcrypt package (unused by Python)
│   └── pytest.ini                 # Pytest config (testpaths = tests)
└── frontend/                      # Next.js 16 (App Router) TypeScript frontend
    ├── app/                       # App Router pages (social, school, admin, tools) & 5 API routes
    ├── components/                # Feature components + 62 UI primitives (components/ui/)
    ├── contexts/                  # SchoolContext provider
    ├── hooks/                     # Root hooks (use-mobile, use-toast)
    ├── lib/                       # API config, auth store/helpers, mappers, hooks, utils
    ├── public/                    # Icons, placeholders, and Web Push service worker (sw.js)
    ├── scripts/                   # generate-rconnectx-icons.py (Pillow icon generator)
    ├── services/                  # Axios/fetch API clients & AI service stubs
    ├── src/lib/                   # Legacy duplicate auth store
    ├── styles/globals.css         # Legacy unused stylesheet
    ├── .env.local.example         # Frontend env template
    ├── .env.production            # Tracked public production API/App URLs
    ├── next.config.mjs            # Next.js config (unoptimized images, Turbopack root)
    ├── tsconfig.json              # Strict TypeScript config (@/* alias)
    └── package.json               # Frontend dependencies & scripts
```

---

## 6. Local Development Setup

### Prerequisites
- **Python 3.12.10** (see `backend/.python-version` and `backend/runtime.txt`)
- **Node.js 20+** and **npm**
- **PostgreSQL 14+** (local instance or Supabase dev database)

### Backend Setup

```bash
cd rconnectx-v2/backend

# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env with your local DATABASE_URL, SECRET_KEY, and optional API keys

# Option A: Start server (auto-runs Base.metadata.create_all + schema patches on startup)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Option B: Initialize tables explicitly
python init_db.py
```

> **Note on Alembic**: Migrations `001_initial.py` and `002_workspace_connections.py` both declare `down_revision = None`. Review [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) before running `alembic upgrade head` on a blank database.

API interactive docs are served at `http://localhost:8000/docs` (Swagger UI) and `http://localhost:8000/redoc`. Health check: `GET http://localhost:8000/health`.

### Frontend Setup

```bash
cd rconnectx-v2/frontend

# Install dependencies
npm install

# Configure environment variables
cp .env.local.example .env.local
# Set NEXT_PUBLIC_API_URL=http://localhost:8000/api
# Set NEXT_PUBLIC_APP_URL=http://localhost:3000
# Set NEXT_PUBLIC_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>

# Start development server
npm run dev
```

Frontend runs at `http://localhost:3000`.

---

## 7. Common Commands

| Task | Directory | Command |
|---|---|---|
| Run backend dev server | `rconnectx-v2/backend` | `uvicorn app.main:app --reload --port 8000` |
| Run backend production server | `rconnectx-v2/backend` | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Run backend tests | `rconnectx-v2/backend` | `pytest` |
| Generate VAPID keys | `rconnectx-v2/backend` | `python scripts/generate_vapid_keys.py` |
| Migrate local uploads to Cloudinary | `rconnectx-v2/backend` | `python scripts/migrate_uploads_to_cloudinary.py` |
| Check Alembic revision | `rconnectx-v2/backend` | `alembic current` |
| Run frontend dev server | `rconnectx-v2/frontend` | `npm run dev` |
| Build frontend for production | `rconnectx-v2/frontend` | `npm run build` |
| Start built frontend | `rconnectx-v2/frontend` | `npm run start` |
| Lint frontend | `rconnectx-v2/frontend` | `npm run lint` |
| Regenerate brand icons | `rconnectx-v2/frontend` | `python scripts/generate-rconnectx-icons.py` |

---

## 8. Testing

- **Backend**: Configured via `backend/pytest.ini` (`testpaths = tests`). Currently includes **2 test files**:
  - `backend/tests/test_api.py` (7 smoke tests with mocked `init_db`)
  - `backend/tests/test_recommendation_service.py` (4 unit tests for recommendation scoring)
  - Run with `cd rconnectx-v2/backend && pytest`.
- **Frontend**: No automated unit/integration/E2E test suite (Jest/Vitest/Playwright) is configured. Only `npm run lint` and `npm run build` (TypeScript check) are available.
- Additional ad-hoc diagnostic scripts live in `backend/test_*.py` and `backend/scripts/test_*.py` (several connect to live DBs—inspect before running).

---

## 9. Environment Variables

See [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) for the complete reference. A safe template with placeholders is provided in `.env.example` (as well as existing `backend/.env.example` and `frontend/.env.local.example`). Never commit real `.env` files or secret values.

---

## 10. Troubleshooting

| Issue | Likely Cause | Resolution |
|---|---|---|
| CORS errors in browser | Frontend origin missing from `CORS_ORIGINS` | Add exact origin (scheme + host + port) to backend `CORS_ORIGINS` comma-separated list. |
| `503` on file upload in prod | Cloudinary env vars unset while `DEBUG=false` | Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Local disk fallback only runs when `DEBUG=true`. |
| Google Sign-In button disabled | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` missing at build time | Set it in Vercel/local env (note: it is absent from `frontend/.env.production`) and rebuild. |
| `alembic upgrade head` fails with multiple heads | Both `001` and `002` have `down_revision=None` | Inspect current `alembic_version` table; resolve branch or use `init_db.py` cautiously on fresh DBs. |
| WebSocket disconnects / fails to accept | Double `websocket.accept()` in `backend/app/websocket/routes.py` | Known bug; remove duplicate `accept()` call and add reconnect backoff in `use-message-socket.ts`. |
| Emails not sending | `RESEND_API_KEY` missing | Configure valid Resend API key and verified `FROM_EMAIL` domain. |
| Push notifications inactive | Missing VAPID keys | Generate keys via `backend/scripts/generate_vapid_keys.py` and configure `VAPID_*` vars. |
| Sessions/collaboration data disappears | Next.js `/api/sessions` & `/api/collaboration` use in-memory `globalThis` stores | Expected current limitation; migrate these routes to the FastAPI PostgreSQL backend. |

---

## 11. Security Considerations & Known Limitations

Key issues discovered during the codebase audit (prioritized for post-handover remediation):

1. **Unauthenticated file upload endpoints**: `POST /api/upload/images` and `POST /api/upload/files` (`backend/app/routes/upload.py`) require no authentication.
2. **Unauthenticated debug endpoints**: `GET /debug/database` and `GET /debug/users-count` (`backend/app/routes/debug_database_temp.py`), plus Next.js `GET /api/debug-sessions`, expose internal environment/DB diagnostics.
3. **Unauthenticated Next.js API routes**: `/api/collaboration`, `/api/collaboration/[id]`, and `/api/sessions` trust client-supplied user IDs and store data in volatile memory.
4. **Forced `DEBUG` logging**: `backend/app/main.py` calls `logging.basicConfig(level=logging.DEBUG)` unconditionally.
5. **No rate limiting or security headers**: FastAPI app has no rate-limiting middleware or CSP/HSTS/X-Frame-Options headers.
6. **Hardcoded/placeholder secret defaults**: `backend/app/config/settings.py` defines placeholder defaults for `SECRET_KEY` and `DATABASE_URL` and a hardcoded `VAPID_PUBLIC_KEY` default without failing fast in production.
7. **Token storage & WebSocket query auth**: JWTs are stored in browser `localStorage` (`auth-storage`) and sent in WebSocket query strings (`?token=...`).
8. **Legacy example file**: `frontend/.env.local.example` contains a non-placeholder Google OAuth client ID value.
9. **Tracked artifacts**: `backend/uploads/` (13 files), `frontend/tsconfig.tsbuildinfo`, and `frontend/.env.production` are committed in Git.

---

## 12. Maintenance & Contribution Guidelines

- Default branch is `master` (not `main`). Use feature branches and pull requests before merging to `master`.
- Remove temporary debug routers (`debug_database_temp.py`, `app/api/debug-sessions`) and legacy backup files (`*_old.tsx`, `*.bak`) only via reviewed PRs.
- Keep environment variable documentation and `.env.example` synchronized with `backend/app/config/settings.py` and frontend `global.d.ts`.
- Run `pytest` (backend) and `npm run lint && npm run build` (frontend) before deploying.

---

## 13. License & Ownership

- **No `LICENSE` file** is currently present in the repository.
- This project was developed during an internship at **Rakshan Earth and Space Tech (REST)** and is being prepared for technical handover and IP ownership transfer to REST.
- See [IP_HANDOVER_INVENTORY.md](./IP_HANDOVER_INVENTORY.md) for Git contribution history and ownership boundary analysis, and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for open-source dependency notices. Legal ownership transfer must be confirmed via signed agreements outside this documentation.
