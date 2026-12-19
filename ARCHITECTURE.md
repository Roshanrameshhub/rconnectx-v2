# RConnectX – System Architecture

This document describes the verified technical architecture of `rconnectx-v2` based on direct source-code inspection.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Browser / PWA"]
        UI["Next.js 16 App Router UI\nReact 19 + Tailwind v4 + shadcn/ui"]
        SW["Service Worker\npublic/sw.js (Web Push)"]
        Store["Zustand Auth & Presence Stores\nlocalStorage: auth-storage"]
    end

    subgraph FrontendHost["Vercel (Next.js Server)"]
        SSR["App Router Pages & Assets"]
        NextAPI["Next.js Route Handlers\n/api/sessions, /api/collaboration,\n/api/debug-sessions (in-memory)"]
    end

    subgraph BackendHost["Render (FastAPI / Uvicorn)"]
        Main["app/main.py\nCORS + Lifespan + Exception Handlers"]
        Routers["API Routers\napp/routes/* & app/api/*"]
        WS["WebSocket Routes\n/api/ws & /api/ws/presence"]
        Services["Business Logic & Services\napp/services/*"]
        Cache["RedisCache\n(optional Redis + in-memory fallback)"]
        Tasks["Lifespan Background Task\nrun_inactivity_checker (60s)"]
    end

    subgraph Data["Data & External Services"]
        PG["Supabase PostgreSQL\nSQLAlchemy 2.0 Async + asyncpg"]
        Cloud["Cloudinary\nPersistent Media"]
        Resend["Resend\nEmail Delivery"]
        VAPID["Web Push / VAPID"]
        OAuth["Google GSI & GitHub OAuth"]
        AI["OpenRouter LLM\nDictionaryAPI / Datamuse"]
        News["GNews / Dev.to"]
        GCal["Google Calendar v3\n(Meet Links)"]
    end

    UI --> SSR
    UI --> NextAPI
    UI --> Store
    UI -->|"HTTPS REST (Bearer JWT)"| Main
    UI -->|"WSS (?token=...)"| WS
    SW <--> VAPID
    NextAPI --> GCal
    Main --> Routers
    Routers --> Services
    WS --> Services
    Tasks --> Services
    Services --> PG
    Services --> Cloud
    Services --> Resend
    Services --> VAPID
    Services --> OAuth
    Services --> AI
    Services --> News
    Services --> Cache
```

---

## 2. Frontend Architecture (`rconnectx-v2/frontend/`)

### Framework & Tooling
- **Next.js `16.2.6`** with App Router and Turbopack (`next.config.mjs` sets `turbopack.root` and `images.unoptimized: true`).
- **React `19`** and **TypeScript `5.7.3`** (`strict: true`, path alias `@/* -> ./*`).
- **Tailwind CSS `4.2.0`** via `@tailwindcss/postcss`, `tw-animate-css`, and **shadcn/ui** (`new-york` style, 62 files in `components/ui/`).
- **Theme**: Light-first Indigo design system (`app/globals.css`) with soft `.dark` fallback and Geist Sans/Mono fonts loaded in `app/layout.tsx`. (`styles/globals.css` is an unused duplicate; `components/theme-provider.tsx` is not mounted.)

### Provider Hierarchy (`components/providers/app-providers.tsx`)
1. `QueryProvider` (`lib/providers/query-provider.ts`) — TanStack React Query v5 client.
2. `AuthProvider` (`lib/providers/auth-provider.tsx`) — hydrates Zustand `auth-storage`, validates session via `GET /api/users/me`.
3. `AuthBootstrapGate` (`components/auth/auth-bootstrap-gate.tsx`) — coordinates initial auth loading state.
4. `RouteTracker` (`components/navigation/route-tracker.tsx`) — tracks route transitions.
5. `Toaster` (`sonner`) — toast notifications.
6. `SchoolProvider` (`contexts/SchoolContext.tsx`) — loaded for school portal context using raw `fetch()`.

### Routing Structure (`app/`)
- **Public & Auth**: `/`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`, `/suspended`, `/referral`.
- **Core Social**: `/dashboard`, `/feed`, `/posts/[id]`, `/saved`, `/search`, `/discover`, `/topics/[slug]`, `/notifications`.
- **Profile & Network**: `/profile`, `/profile/complete`, `/profile/referrals`, `/profile/settings`, `/users/[id]`, `/network`, `/network/requests`, `/connections`.
- **Messaging & Meetings**: `/messages`, `/sessions`, `/meetings`, `/meeting` (Jitsi iframe embed).
- **Communities & Ecosystem**: `/community`, `/communities/new`, `/communities/[id]`, `/communities/discussions/[id]`, `/teams/[id]`, `/ecosystem`, `/ecosystem/new`, `/ecosystem/[id]`. (`/startups/*` redirects to `/ecosystem/*`.)
- **Tools & Integrations**: `/ai-helper`, `/dictionary`, `/bugs`, `/github`, `/github/callback`, `/github/repos/[owner]/[repo]`, `/github/issues/[id]`, `/news`, `/news/articles/[id]`, `/news/bookmarks`, `/news/search`, `/school`.
- **Admin Console**: `/admin` (`overview`, `analytics`, `announcements`, `broadcast`, `content`, `referrals`, `reports`, `schools`, `sessions`, `settings`, `streaks`, `users`, `verification`). (`/admin/pinned` redirects to `/admin/content?tab=pinned`.)
- **Next.js API Routes**: `app/api/collaboration`, `app/api/collaboration/[id]`, `app/api/sessions`, `app/api/debug-sessions` (all in-memory `globalThis` stores, unauthenticated).

### Data Fetching & State Management
- **Canonical Axios Client (`services/api.ts`)**: attaches `Authorization: Bearer <token>`, deduplicates `401` refresh calls via `refreshPromise` (`POST /api/auth/refresh`), and intercepts `403` suspended responses to clear auth and redirect to `/suspended`.
- **Feature Clients**: `services/github-api.ts`, `services/news-api.ts`, `services/collaboration-api.ts` (hits local `/api/collaboration`), `services/ai-hub.ts` (`POST /api/ai/homework-help` + `localStorage` chat history).
- **School Client (`lib/school/api.ts`)**: uses raw `fetch()`, bypassing Axios refresh/suspended interceptors.
- **Zustand Stores**:
  - `lib/store.ts` — canonical `useAuthStore` persisted to `localStorage` (`auth-storage`).
  - `lib/presence-store.ts` — online/last-seen presence map.
  - *Legacy duplicates (same storage key)*: `lib/config/store.ts`, `src/lib/store.ts`.

---

## 3. Backend Architecture (`rconnectx-v2/backend/`)

### Layered Design
- **Entrypoint (`app/main.py`)**: FastAPI app with CORS middleware, global exception handlers (`SQLAlchemyError`, `Exception`), unconditional `logging.DEBUG` setup, and async lifespan hook.
- **Configuration (`app/config/settings.py`)**: Pydantic `BaseSettings` loaded from `backend/.env` (`@lru_cache`). Note: `app/core/config.py` is an unused duplicate.
- **Database (`app/database.py`, `app/db/base.py`)**: Async SQLAlchemy 2.0 engine (`asyncpg`, `pool_pre_ping=True`, `expire_on_commit=False`). Runs `Base.metadata.create_all` and raw SQL schema patches (`_apply_schema_patches`, `_patch_school_erp_schema`) on every startup.
- **Routers**:
  - `app/routes/` — 26 core route modules (aggregated via `app/routes/__init__.py`, except `files.py` and `debug_database_temp.py` mounted directly at root, and `meetings.py` mounted in `main.py`).
  - `app/api/` — specialized feature routers (`institution`, `school_dashboard`, `school_erp`, `school_submissions`, `schools`, `schools_ai`, `ai`, `bugs`, `referrals`). `app/api/meetings.py` is unmounted.
- **Services (`app/services/`)**: Domain logic isolated from route handlers, including recommendation engine, feed ranking, streaks, email, Cloudinary storage, Web Push, GitHub, news, AI bot, question generator, School ERP permissions/audit/notifications/queries, and 12 unmounted Career Hub services (`app/services/career/*`).
- **Models & Schemas**: 26 SQLAlchemy model modules (`app/models/`) and 23 Pydantic schema modules (`app/schemas/`).

### Lifespan Startup Sequence
1. Logs DB diagnostics via temporary `app/diagnostics/database_temp.py`.
2. Executes `await init_db()` (DDL creation + idempotent column/enum patches).
3. Executes `purge_stale_push_subscriptions(session)` against current VAPID version.
4. Spawns background task `run_inactivity_checker()` (`app/services/presence_service.py`), polling every 60 seconds to mark users offline after 300 seconds of inactivity.

---

## 4. Authentication & Authorization Flow

```mermaid
sequenceDiagram
    participant U as Browser / Frontend
    participant FE as AuthProvider / Axios
    participant BE as FastAPI Backend
    participant DB as PostgreSQL

    U->>FE: Login (Email/Pass or Google ID token)
    FE->>BE: POST /api/auth/login or /api/auth/google
    BE->>DB: Verify bcrypt hash or Google id_token + email verified
    DB-->>BE: User record (check not banned/suspended)
    BE-->>FE: access_token (JWT, 30-60m) + refresh_token (JWT, 7d) + user
    FE->>FE: Persist in localStorage ("auth-storage")

    Note over FE,BE: Authenticated Request
    FE->>BE: Request + Authorization: Bearer <access_token>
    BE->>BE: HTTPBearer -> get_current_user (check type="access", banned/suspended)
    alt Token Expired (401)
        BE-->>FE: 401 Unauthorized
        FE->>BE: POST /api/auth/refresh (single-flight lock)
        BE-->>FE: New access_token + refresh_token
        FE->>BE: Retry original request
    else Account Suspended (403)
        BE-->>FE: 403 Forbidden ("suspended")
        FE->>FE: Clear auth-storage & redirect /suspended
    end
```

### Role & Permission Hierarchy
- **Account Roles (`UserRole`)**: `founder`, `developer`, `mentor`, `student`, `executive`, `investor`, `institution`.
- **Platform Roles (`PlatformRole`)**: `USER`, `SUPER_ADMIN` (enforced on `/api/admin/*` via `require_super_admin` and referral admin routes).
- **School ERP RBAC (`app/services/school_permissions.py`)**:
  - Institution-level roles via `institution_roles`: `OWNER` (also checks legacy `schools.admin_id`), `ADMIN`, `ACADEMIC_COORDINATOR`.
  - Institution must be `approved`/`verified` by `SUPER_ADMIN` before classrooms can be created.
  - Teachers require `approved` `teacher_memberships` status.
  - Students join classrooms via `classroom_members`.
- **Career Hub Roles (`app/dependencies/career.py`)**: `{student, developer, executive}` (defined, router unmounted).
- **Frontend Protection**: Client-side only via `useProtectedRoute()` and `useSuperAdminRoute()`; there is no Next.js `middleware.ts`. Backend enforces all real authorization checks (except the unauthenticated routes noted below).

---

## 5. WebSocket & Real-Time Architecture

- **Manager (`app/websocket/manager.py`)**: In-memory dictionaries tracking `active_connections` (by `conversation_id`), `user_connections` (by `user_id`), `presence_connections` (1 per user), and `last_heartbeat`.
- **Scaling Constraint**: Single-process only. Multiple backend workers or horizontal replicas will **not** share presence or broadcast messages across instances (no Redis pub/sub).
- **Endpoints (`app/websocket/routes.py`, mounted under `/api`)**:
  - `WS /api/ws/presence?token=<jwt>` — broadcasts `presence_update`, supports `heartbeat` / `heartbeat_ack` and `going_offline`.
  - `WS /api/ws?token=<jwt>&conversation_id=<uuid?>` — verifies conversation membership, sends `message`, `read`, `presence_update`, and `ack`.
- **Known Bugs**:
  1. Both handlers call `await websocket.accept()` before `manager.connect_*()`, which calls `await websocket.accept()` a second time.
  2. `lib/hooks/use-message-socket.ts` has no automatic reconnect logic on close/error.
  3. JWTs are passed in query strings (`?token=...`), risking exposure in proxy logs.
  4. `app/websocket/meeting_ws.py` is unmounted and broken (missing imports, sync SQLAlchemy `Session`, type mismatches).

---

## 6. Key Algorithms & Business Logic

### Feed Ranking (`app/services/feed_ranking_service.py`)
- Pulls up to 800 recent posts (excluding `my_posts` scope, which sorts chronologically).
- Composite score:
  - Engagement: `min(likes + 2 * comments + reactions, 50)`
  - Recency bonus: `25` (≤24h), decaying down to `5` (≤7d), else `2`
  - Connection boost: `+100` if author is connected
  - Relationship score from `recommendation_service.score_relationship_recommendation()`
  - Deterministic tie-breaker: MD5 hash prefix of `post.id`

### Peer Recommendations (`app/services/recommendation_service.py`)
- Builds an in-memory `NetworkGraph` (1st-degree, 2nd-degree, pending requests, referral peers).
- Scores role-pair compatibility (e.g., `founder` ↔ `investor` = 85, `developer` ↔ `founder` = 82, `student` ↔ `mentor` = 80).
- Adds stage, funding, industry, skill-gap, mentorship, skill overlap (`+5`/skill capped at `20`), location similarity, same college (`+10`), and same company (`+8`).

### Daily Login Streaks (`app/services/streak_service.py`)
- UTC-day tracking persisted in `user_daily_logins`.
- Increments when `last_active_date == yesterday`, resets to `1` otherwise.
- Milestone thresholds: `[3, 7, 14, 30, 60, 100, 180, 365]`.

### Caching (`app/cache/redis_cache.py`)
- Async Redis client (`redis.asyncio`, prefix `career:`) with transparent fallback to an in-memory Python dictionary when `REDIS_URL` is unset or Redis is unreachable.
- TTL definitions in `app/cache/ttl.py` (1 hour to 7 days), intended primarily for Career Hub services.
