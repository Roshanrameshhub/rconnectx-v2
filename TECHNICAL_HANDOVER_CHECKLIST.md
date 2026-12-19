# RConnectX – Technical Handover Checklist

Actionable checklist for transferring **RConnectX** (`rconnectx-v2`) ownership and operations to **Rakshan Earth and Space Tech (REST)**.

Status options: `Pending` | `Completed` | `Not Applicable`

---

## 1. Source Code & GitHub Repository Transfer

| Done | Task | Status | Notes / Owner |
| :---: |---|---|---|
| [ ] | Transfer GitHub repo `Roshanrameshhub/rconnectx-v2` to REST GitHub Organization | Pending | Preserve full commit history (`51` commits) |
| [ ] | Verify default branch (`master`), branch protection rules, and collaborators | Pending | Only `master` branch currently exists; no tags |
| [ ] | Decide whether to create an archival release tag (e.g., `v2.0.0-handover`) | Pending | Optional baseline tag |
| [ ] | Confirm written IP assignment / contribution confirmation from all contributors | Pending | Git log shows Roshan (`31`) and Karthik BK (`20`) |
| [ ] | Clarify provenance of pre-existing **"Nexus"** branding/code | Pending | Seen in `backend/README.md`, `app/suspended/page.tsx`, `settings.py` |
| [ ] | Add an official `LICENSE` file (proprietary REST notice) | Pending | No `LICENSE` currently exists |
| [ ] | Clean up tracked artifacts (`frontend/tsconfig.tsbuildinfo`, `backend/package.json`, `backend/uploads/`, `*_old.tsx`, `*.bak`) | Pending | Post-transfer PR recommended |

## 2. Hosting Platform Migrations (Vercel & Render)

| Done | Task | Status | Notes / Owner |
| :---: |---|---|---|
| [ ] | Transfer **Vercel** project (`frontend`) to REST team account | Pending | Root dir: `frontend`, branch: `master` |
| [ ] | Verify Vercel build/start commands (`npm run build` / `npm run start`) | Pending | Confirm `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set in Vercel |
| [ ] | Verify Vercel Analytics & custom domain binding (`www.rconnectx.com`, `rconnectx.com`) | Pending | — |
| [ ] | Transfer **Render** web service (`backend`) to REST workspace | Pending | Root dir: `backend`, Python `3.12.10` |
| [ ] | Document and verify Render build (`pip install -r requirements.txt`) and start commands (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`) | Pending | Health check: `/health` |
| [ ] | Transfer billing / remove former personal payment methods on Vercel & Render | Pending | — |

## 3. Database Migration & Backup (Supabase PostgreSQL)

| Done | Task | Status | Notes / Owner |
| :---: |---|---|---|
| [ ] | Transfer **Supabase** project ownership (or migrate DB) to REST org | Pending | Confirm exact Supabase project vs Render DB references |
| [ ] | Perform full `pg_dump` backup (schema + data) and store securely | Pending | Verify restoration into a staging DB |
| [ ] | Confirm active `alembic_version` in production PostgreSQL | Pending | Note: `001` & `002` both have `down_revision=None` |
| [ ] | Document Supabase backup schedule, retention, and recovery procedure | Pending | — |
| [ ] | Transfer Supabase billing & revoke former admin access | Pending | — |

## 4. Environment Variables & Secrets Rotation

| Done | Task | Status | Notes / Owner |
| :---: |---|---|---|
| [ ] | Securely transfer all backend env vars (see [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md)) via password manager / secret vault | Pending | Never send via chat/email/Git |
| [ ] | Rotate `SECRET_KEY` (and confirm no default placeholder is active in prod) | Pending | Invalidates existing JWT sessions |
| [ ] | Rotate `RESEND_API_KEY`, `CLOUDINARY_API_SECRET`, `OPENROUTER_API_KEY`, `GNEWS_API_KEY` | Pending | Confirm billing & org ownership |
| [ ] | Replace populated Google OAuth client ID in `frontend/.env.local.example` with a placeholder | Pending | Audit finding |
| [ ] | Verify/rotate `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` | Pending | Changing keys purges push subscriptions on startup |
| [ ] | Confirm `NEXT_PUBLIC_GNEWS_API_KEY` is **not** exposed in production frontend | Pending | Use backend `/api/news/*` |

## 5. OAuth, Domain & DNS Configuration

| Done | Task | Status | Notes / Owner |
| :---: |---|---|---|
| [ ] | Transfer or recreate **Google Cloud Console** OAuth client (Sign-In + Calendar) under REST org | Pending | Check Authorized JS origins & redirect URIs |
| [ ] | Transfer or recreate **GitHub OAuth App** under REST org | Pending | Callback: `https://www.rconnectx.com/github/callback` |
| [ ] | Transfer domain registrar ownership for `rconnectx.com` | Pending | Not discoverable from repository |
| [ ] | Document & transfer DNS zone records (`www`, apex, `api` CNAME/A, Resend SPF/DKIM/DMARC) | Pending | Not discoverable from repository |
| [ ] | Verify SSL/TLS certificates for frontend and backend domains | Pending | — |

## 6. External API Integrations & Storage

| Done | Task | Status | Notes / Owner |
| :---: |---|---|---|
| [ ] | Transfer **Cloudinary** account/folder (`rconnectx`) and verify billing | Pending | Required for prod uploads |
| [ ] | Audit whether any DB records still reference legacy `/uploads/...` paths | Pending | Use `scripts/migrate_uploads_to_cloudinary.py` if needed |
| [ ] | Transfer **Resend** account & verify `FROM_EMAIL` domain DNS | Pending | — |
| [ ] | Transfer **OpenRouter** API account/billing (AI Helper & Question Generator) | Pending | — |
| [ ] | Confirm whether **Redis** (`REDIS_URL`) or Career Hub APIs are provisioned in production | Pending | Optional / unmounted in code |

## 7. Security Remediation & Production Verification

| Done | Task | Status | Notes / Owner |
| :---: |---|---|---|
| [ ] | Remove or protect temporary debug endpoints (`/debug/database`, `/debug/users-count`, `/api/debug-sessions`) | Pending | Critical security finding |
| [ ] | Require authentication on `POST /api/upload/images` and `POST /api/upload/files` | Pending | Critical security finding |
| [ ] | Add authentication & DB persistence to Next.js `/api/sessions` and `/api/collaboration` (or migrate to FastAPI) | Pending | Currently unauthenticated & in-memory |
| [ ] | Change unconditional `logging.DEBUG` in `backend/app/main.py` to honor `settings.DEBUG` | Pending | — |
| [ ] | Add rate limiting and HTTP security headers (CSP, HSTS, X-Content-Type-Options) | Pending | — |
| [ ] | Fix duplicate `websocket.accept()` bug in `backend/app/websocket/routes.py` | Pending | — |
| [ ] | Fix duplicate `User` join bug in `backend/app/api/referrals.py` (`get_all_referrals`) | Pending | — |
| [ ] | Fix `hangoutMeeting` → `hangoutsMeet` typo in `frontend/app/api/sessions/route.ts` | Pending | If keeping Next.js Meet route |
| [ ] | Verify production smoke tests: signup, email verification, login, Google Sign-In, posts, uploads, messaging, School ERP, Admin console | Pending | — |
| [ ] | Rotate/transfer `SUPER_ADMIN` account credentials in production DB | Pending | Remove former intern admin access once verified |
| [ ] | Complete final sign-off meeting with REST engineering team | Pending | — |
