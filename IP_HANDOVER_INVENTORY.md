# RConnectX – Intellectual Property Handover Inventory

**Project**: RConnectX (v2)  
**Receiving Organization**: Rakshan Earth and Space Tech (REST)  
**Repository**: `https://github.com/Roshanrameshhub/rconnectx-v2` (local path: `rconnectx-v2/`)  
**Prepared From**: Direct repository audit (commit `e40beb8`, dated `2026-07-30`)

> **Disclaimer**: This document is a technical inventory prepared to assist with IP handover and due diligence. It does **not** constitute legal advice or a legal determination of authorship or ownership. Git commit metadata reflects recorded commit identities only and is not conclusive legal proof of authorship or ownership.

---

## 1. Repository & Project Components Inventory

### 1.1 Backend Application Source Files (`rconnectx-v2/backend/`)
| Category | File Paths | Purpose |
|---|---|---|
| **Entrypoint & Config** | `app/main.py`, `app/config/settings.py`, `app/database.py`, `app/db/base.py`, `app/core/security.py`, `app/dependencies/auth.py`, `app/dependencies/career.py`, `app/constants/verification.py` | FastAPI app bootstrap, CORS, JWT/bcrypt auth, DB engine & runtime DDL patches, RBAC dependencies |
| **API Routers (`app/routes/`)** | `admin.py`, `auth.py`, `bookmarks.py`, `comments.py`, `communities.py`, `connections.py`, `conversations.py`, `dashboard.py`, `files.py`, `github.py`, `meetings.py`, `news.py`, `notifications.py`, `posts.py`, `reactions.py`, `referrals.py`, `reports.py`, `search.py`, `startups.py`, `teams.py`, `topics.py`, `upload.py`, `users.py`, `verification.py`, `workspaces.py`, `debug_database_temp.py` | Core REST API modules (26 files) |
| **Feature Routers (`app/api/`)** | `ai.py`, `bugs.py`, `institution.py`, `school_dashboard.py`, `school_erp.py`, `school_submissions.py`, `schools.py`, `schools_ai.py`, `referrals.py`, `meetings.py` *(unmounted)* | School ERP, institution verification, AI tools, bug tracker, extended referrals |
| **Database Models (`app/models/`)** | 26 modules (`user.py`, `post.py`, `comment.py`, `reaction.py`, `bookmark.py`, `connection.py`, `follow.py`, `message.py`, `notification.py`, `push_token.py`, `community.py`, `team.py`, `workspace.py`, `startup.py`, `meeting.py`, `bug.py`, `referral.py`, `streak.py`, `news_bookmark.py`, `news_interaction.py`, `admin_console.py`, `broadcast.py`, `platform.py`, `school.py`, `career.py`) | SQLAlchemy ORM schema |
| **Pydantic Schemas (`app/schemas/`)** | 23 schema modules matching core/feature domains | Request/response validation |
| **Business Logic & Services (`app/services/`)** | `recommendation_service.py`, `feed_ranking_service.py`, `streak_service.py`, `content_promotion_service.py`, `announcement_service.py`, `broadcast_service.py`, `ecosystem_service.py`, `institution_service.py`, `report_service.py`, `referral_service.py`, `audit_log.py`, `presence_service.py`, `user_activity_service.py`, `school_permissions.py`, `school_audit.py`, `school_notifications.py`, `school_queries.py`, `media_service.py`, `storage_service.py`, `email_service.py`, `push_notification_service.py`, `github_service.py`, `news_service.py`, `ai_bot.py`, `question_generator.py` | Original domain logic, School ERP RBAC, external service wrappers |
| **Career Hub Services (`app/services/career/`)** | 12 modules (`arxiv_service.py`, `dashboard_service.py`, `devto_service.py`, `github_service.py`, `judge0_service.py`, `llm_service.py`, `news_service.py`, `reddit_service.py`, `roadmap_service.py`, `skill_gap_service.py`, `stackexchange_service.py`, `youtube_service.py`) | Unmounted Career Hub backend services |
| **WebSockets & Cache** | `app/websocket/manager.py`, `app/websocket/routes.py`, `app/websocket/meeting_ws.py` *(broken/unmounted)*, `app/cache/redis_cache.py`, `app/cache/ttl.py` | Real-time messaging/presence & optional Redis cache |
| **Utilities & Diagnostics** | `app/utils/` (`country.py`, `helpers.py`, `location.py`, `paths.py`, `user_mapper.py`), `app/diagnostics/database_temp.py`, `app/core/config.py` *(unused)* | Shared helpers & temp DB diagnostics |
| **Migrations & Tests** | `alembic/env.py`, `alembic.ini`, `alembic/versions/` (18 files: `001`–`017`, `019`), `pytest.ini`, `tests/test_api.py`, `tests/test_recommendation_service.py` | Schema migrations and pytest smoke/unit tests |
| **Scripts & Utilities** | 10 root `backend/*.py` scripts + 21 `backend/scripts/*` files | DB inspection, seeding, VAPID generation, Cloudinary migration, ad-hoc verification |
| **Deployment / Runtime Files** | `runtime.txt`, `.python-version`, `requirements.txt`, `requirements_no_asyncpg.txt`, `.env.example` | Python 3.12.10 runtime and dependency manifests |

### 1.2 Frontend Application Source Files (`rconnectx-v2/frontend/`)
| Category | File Paths | Purpose |
|---|---|---|
| **App Router Pages (`app/`)** | 40+ route pages across auth, dashboard, feed, profile, network, messages, sessions, meetings, communities, teams, ecosystem, startups (redirects), AI helper, dictionary, bugs, GitHub, news, school, and admin console (`app/admin/*`) | Next.js 16 user-facing and admin UI |
| **Next.js API Routes (`app/api/`)** | `collaboration/route.ts`, `collaboration/[id]/route.ts`, `sessions/route.ts`, `sessions/google-calendar.ts`, `debug-sessions/route.ts` | Server-side route handlers (in-memory + Google Calendar) |
| **Feature Components (`components/`)** | `admin/`, `auth/`, `community/`, `content/`, `dashboard/`, `ecosystem/`, `feed/`, `layout/`, `messaging/`, `moderation/`, `navigation/`, `network/`, `profile/`, `providers/`, `school/`, `sessions/`, `social/` | Original application UI components |
| **UI Primitives (`components/ui/`)** | 62 files (mostly shadcn/ui / Radix wrappers plus `empty-state.tsx`, `loading-skeleton.tsx`, `media-upload.tsx`, `media-viewer.tsx`, `route-loading.tsx`) | Reusable UI system (contains third-party template code — see Section 3) |
| **State, Services & Lib** | `services/*.ts` (8 files), `lib/` (stores, API config, auth helpers, hooks, mappers, utils), `contexts/SchoolContext.tsx`, `hooks/`, `src/lib/` *(legacy)* | Client API integration, state, hooks, and helpers |
| **PWA & Branding Assets** | `public/sw.js`, `public/rconnectx-icon.{png,svg}`, `public/rconnectx-badge.{png,svg}`, `public/apple-icon.png`, `public/icon*.{png,svg}`, `public/placeholder*.{png,svg,jpg}`, `scripts/generate-rconnectx-icons.py` | Service worker, brand icons, placeholders, icon generation script |
| **Config Files** | `next.config.mjs`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `components.json`, `global.d.ts`, `package.json`, `package-lock.json`, `.env.local.example`, `.env.production` | Build, lint, styling, and dependency configuration |

### 1.3 Legacy & Non-Source Artifacts Tracked in Git
- `backend/uploads/` — 13 uploaded binary/document test files (5 `.png`, 5 `.pdf`, 2 `.jpg`, 1 `.docx`). Ownership/origin of sample assets should be verified before transfer or cleanup.
- `backend/package.json` & `backend/package-lock.json` — accidental Node.js `bcrypt` install.
- `frontend/tsconfig.tsbuildinfo` — 476 KB generated TypeScript build cache.
- Backup files: `frontend/app/feed/page_old.tsx.bak`, `frontend/app/messages/page_old.tsx`, `frontend/app/notifications/page_old.tsx`.
- Legacy documentation: `backend/README.md` ("Nexus Backend API"), `frontend/README.md` (unmodified v0 boilerplate).

---

## 2. Git Contribution History Analysis

Extracted from `rconnectx-v2/.git` (single branch `master`, **no tags**, 51 total commits):

- **First Commit**: `2026-06-29 21:25:52 +0530` (`1d9f888` — *RConnectX - Full Stack Platform*)
- **Latest Commit**: `2026-07-30 13:58:46 +0530` (`e40beb8` — *version 2*)
- **Commits by Month**: June 2026 (`21`), July 2026 (`30`)

| Git Author Identity | Email (Redacted from Public Docs) | Commits | Date Range |
|---|---|---:|---|
| `Roshanrameshhub` | `[redacted — citchennai.net]` | 30 | 2026-06-30 to 2026-07-30 |
| `Roshan R` | `[redacted — citchennai.net]` | 1 | 2026-07-07 |
| `KARTHIK BK` | `[redacted — users.noreply.github.com]` | 19 | 2026-06-30 |
| `Badamaranahalli123` | `[redacted — gmail.com]` | 1 | 2026-06-29 |

**Summary of Recorded Patterns**:
- Two logical contributors appear in the Git history (using two Git identity strings each):
  - **Roshan (`Roshanrameshhub` / `Roshan R`)**: 31 commits (2026-06-30 to 2026-07-30).
  - **Karthik (`KARTHIK BK` / `Badamaranahalli123`)**: 20 commits (2026-06-29 to 2026-06-30), including the initial platform commit `1d9f888`.
- **Important Legal Note**: Git author names and emails are self-declared metadata and **do not** conclusively establish legal authorship, employment/internship IP assignment status, or prior ownership of code imported in the initial commit (`1d9f888`). REST should obtain written IP assignment/confirmation from **all** contributors (including Karthik BK and any prior "Nexus" platform authors if applicable).

---

## 3. Ownership Boundaries

| Category | Examples in Repository | Handover Treatment |
|---|---|---|
| **Original Project Code** | `backend/app/api/*`, `backend/app/routes/*`, `backend/app/services/*`, `backend/app/models/*`, `frontend/app/*`, `frontend/components/{admin,community,dashboard,ecosystem,feed,school,social,...}/*`, `frontend/lib/*`, `frontend/scripts/generate-rconnectx-icons.py` | Candidate for project IP transfer subject to contributor agreements & review of pre-existing/Nexus code |
| **Original Algorithms & Business Logic** | `recommendation_service.py` (`NetworkGraph` role scoring), `feed_ranking_service.py`, `streak_service.py`, `school_permissions.py`, `question_generator.py` | Candidate for project IP transfer |
| **Third-Party Open-Source Components** | All packages in `backend/requirements.txt`, `frontend/package.json`, `backend/package.json` (see [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)) | **Cannot** be assigned as exclusively owned project IP; governed by respective open-source licenses |
| **Scaffolded / Generated UI Code** | `frontend/components/ui/*` (shadcn/ui), `frontend/README.md` (v0 boilerplate — references `v0.app` project) | Derived from open-source/AI-generated scaffolding (MIT/v0 terms); verify terms for generated UI |
| **External Services & APIs** | Vercel, Render, Supabase, Cloudinary, Resend, OpenRouter, Google GSI/Calendar, GitHub API/OAuth, GNews, Dev.to, Jitsi Meet, DictionaryAPI, Datamuse, Judge0, arXiv, Reddit, YouTube, Stack Exchange, NewsAPI, Redis | Governed by third-party Terms of Service; accounts/subscriptions transferred separately |
| **Requires Ownership Verification** | 1) Pre-existing **"Nexus"** branding/code (`backend/README.md`, `app/suspended/page.tsx`, `app/config/settings.py`); 2) Initial commit `1d9f888` contributed by `Badamaranahalli123` / `KARTHIK BK`; 3) `backend/uploads/` (13 tracked media/document files); 4) `frontend/public/placeholder*` assets; 5) Absence of a repository `LICENSE` file | Confirm provenance, permissions, and contributor IP assignments prior to closing transfer |
