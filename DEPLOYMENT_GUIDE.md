# RConnectX – Deployment Guide

This guide documents the production deployment architecture of **RConnectX** based on repository evidence and the stated hosting infrastructure.

> **Verification Note**: No IaC or platform manifest files (`vercel.json`, `render.yaml`, `Dockerfile`, `docker-compose*`, `.github/workflows`, `Procfile`) exist in the repository. Exact dashboard settings (build commands, start commands, env vars, DNS records) must be verified directly inside the Vercel, Render, and Supabase dashboards during handover.

---

## 1. Hosting Infrastructure Overview

| Component | Platform | Production URL (from repo) | Source / Config Evidence |
|---|---|---|---|
| **Frontend** | Vercel | `https://www.rconnectx.com` | `frontend/.env.production`, `frontend/app/layout.tsx` (`@vercel/analytics`), `frontend/lib/config/api.ts` |
| **Backend** | Render | `https://api.rconnectx.com` | `backend/runtime.txt` (`python-3.12.10`), `backend/.python-version`, `backend/.env.example` comments |
| **Database** | Supabase PostgreSQL | *(External managed DB)* | Stated by developer; verify active `DATABASE_URL` in Render (note: `backend/.env.example` comment still mentions Render PostgreSQL) |
| **Source Code** | GitHub | `https://github.com/Roshanrameshhub/rconnectx-v2` | `git remote -v` (branch: `master`) |
| **Media Storage** | Cloudinary | *(External CDN)* | `backend/app/services/storage_service.py` |
| **Transactional Email** | Resend | *(External API)* | `backend/app/services/email_service.py` |

---

## 2. Frontend Deployment (Vercel)

1. **Connect GitHub Repository**: Point Vercel project to `rconnectx-v2`, branch `master`.
2. **Root Directory**: `frontend`
3. **Framework Preset**: Next.js (detected automatically via `next@16.2.6`).
4. **Build & Start Commands** (from `frontend/package.json`):
   - Install Command: `npm install`
   - Build Command: `npm run build`
   - Start Command: `npm run start`
5. **Required Environment Variables in Vercel** (see [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md)):
   - `NEXT_PUBLIC_API_URL=https://api.rconnectx.com/api`
   - `NEXT_PUBLIC_APP_URL=https://www.rconnectx.com`
   - `NEXT_PUBLIC_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>` *(missing from `frontend/.env.production`; must be set in Vercel)*
   - Google Calendar vars (only if using Next.js `/api/sessions` Meet creation): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_ACCESS_TOKEN`, `GOOGLE_REDIRECT_URI`
6. **Important Notes**:
   - `NEXT_PUBLIC_*` variables are baked into the client bundle at **build time**—trigger a redeploy after changing them.
   - `frontend/.env.production` is committed to Git and defines `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_APP_URL`. Avoid committing secrets there.
   - Avoid setting `NEXT_PUBLIC_GNEWS_API_KEY` in production (it exposes the key to browsers). Route news through backend `/api/news/*`.

---

## 3. Backend Deployment (Render)

1. **Connect GitHub Repository**: Point Render Web Service to `rconnectx-v2`, branch `master`.
2. **Root Directory**: `backend`
3. **Runtime**: Python `3.12.10` (specified in `backend/runtime.txt` and `backend/.python-version`).
4. **Build Command**:
   ```bash
   pip install -r requirements.txt
   ```
5. **Start Command** (standard Uvicorn command for FastAPI):
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port $PORT
   ```
   *(Verify exact start command configured in Render dashboard.)*
6. **Health Check Path**: `/health` (returns `{"status": "healthy"}`).
7. **Persistent Storage**:
   - Render's local filesystem is ephemeral. `CLOUDINARY_*` **must** be configured in production; otherwise uploads return HTTP `503` when `DEBUG=false`.
   - Verification documents are already stored in PostgreSQL (since migration `005_verification_document_storage.py`).
8. **Single-Worker Constraint**:
   - WebSocket connection state (`app/websocket/manager.py`) and fallback caching (`app/cache/redis_cache.py`) are in-memory. Running multiple Render instances or Uvicorn workers without Redis pub/sub will split presence and WebSocket message delivery.

---

## 4. Database Configuration (Supabase PostgreSQL)

- **Driver**: `postgresql+asyncpg://...` (`asyncpg==0.30.0`).
- **Connection String**: Set `DATABASE_URL` in Render using Supabase's PostgreSQL URI with the `postgresql+asyncpg://` scheme.
- **Pooler Considerations**: When using Supabase's connection pooler (PgBouncer transaction mode), verify compatibility with `asyncpg` prepared statements and SSL requirements (`?ssl=require` if needed).
- **Schema Initialization & Migrations**:
  - On every startup, `app/main.py` runs `init_db()` (`Base.metadata.create_all` + raw SQL patches in `app/database.py`).
  - **Known Alembic Issue**: Both `001_initial.py` and `002_workspace_connections.py` have `down_revision = None`. Verify the live `alembic_version` table before running `alembic upgrade head` during migration.
- **Backup & Restore**: Take a full `pg_dump` (or Supabase backup snapshot) before transferring or modifying the database.

---

## 5. CORS Configuration

Configured in `backend/app/main.py` via `settings.cors_origins_list`:

- Production `CORS_ORIGINS` (comma-separated):
  ```text
  https://www.rconnectx.com,https://rconnectx.com
  ```
- Localhost regex (`r"https?://(localhost|127\.0\.0\.1)(:\d+)?"`) is only enabled when `DEBUG=true`.
- `allow_credentials=True`, `allow_methods=["*"]`, `allow_headers=["*"]`, `expose_headers=["*"]`.
- If the production domain changes during handover, update `CORS_ORIGINS` and `FRONTEND_URL` on Render immediately.

---

## 6. OAuth Callback Configuration

### Google OAuth (Sign-In)
- Google Identity Services (`gsi/client`) runs on the frontend and posts `id_token` to `POST /api/auth/google`.
- Add production & handover domains to **Authorized JavaScript origins** in Google Cloud Console:
  - `https://www.rconnectx.com`
  - `https://rconnectx.com`
  - `http://localhost:3000` (development)
- Ensure `GOOGLE_CLIENT_ID` (backend) and `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (frontend) match the same OAuth client.

### GitHub OAuth (Account Link & Repo Hub)
- Configure GitHub OAuth App **Authorization callback URL** to match `GITHUB_REDIRECT_URI`:
  - `https://www.rconnectx.com/github/callback`
  - `http://localhost:3000/github/callback` (development)

### Google Calendar OAuth (Next.js `/api/sessions`)
- Only needed if using the in-memory Next.js `/api/sessions` Google Meet creation feature.
- Verify `GOOGLE_REDIRECT_URI` and refresh token ownership in Google Cloud Console.

---

## 7. Domain & DNS Configuration

Discoverable references in the repository:
- Frontend domain: `www.rconnectx.com` and apex `rconnectx.com`
- Backend API subdomain: `api.rconnectx.com`
- **Not discoverable from Git**: Domain registrar, DNS provider (e.g., Cloudflare/Namecheap/GoDaddy), TLS certificate settings, and email DNS records (SPF/DKIM/DMARC for Resend `FROM_EMAIL`). These must be documented and transferred via the handover checklist.

---

## 8. Development vs Production Differences

| Setting | Development | Production |
|---|---|---|
| `DEBUG` | `true` | `false` |
| `CORS_ORIGINS` | Includes `http://localhost:3000`, regex enabled | Exact HTTPS production domains only |
| File Uploads | Falls back to local `backend/uploads/` | Requires Cloudinary (`503` if missing) |
| Backend Logging | `DEBUG` level | **Still `DEBUG`** due to hardcoded `logging.basicConfig(level=logging.DEBUG)` in `app/main.py` |
| Analytics | Disabled | `@vercel/analytics` enabled (`NODE_ENV === 'production'`) |
| API Fallback URL | `http://localhost:8000/api` | `https://api.rconnectx.com/api` |

---

## 9. Deployment Dependencies & Pre-Migration Warnings

1. **No CI/CD pipeline**: Deployments appear to be direct Git-to-Vercel / Git-to-Render auto-deploys from `master`.
2. **Database drift risk**: `app/database.py` patches schema at startup outside Alembic, and Alembic has two roots (`001` & `002`). Always export a schema+data backup before migrating.
3. **Unauthenticated endpoints exposed**: Remove or protect `/debug/database`, `/debug/users-count`, `/api/debug-sessions`, `/api/upload/*`, `/api/sessions`, and `/api/collaboration` promptly after handover.
4. **Legacy local uploads**: 13 files exist in `backend/uploads/` (tracked in Git). Confirm whether any production records still reference `/uploads/...` URLs; if so, migrate via `backend/scripts/migrate_uploads_to_cloudinary.py`.
5. **VAPID key rotation**: Changing `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` triggers `purge_stale_push_subscriptions()` on backend startup and prompts users to re-subscribe.
