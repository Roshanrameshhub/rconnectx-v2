# RConnectX – Environment Variables Reference

Complete inventory of environment variables referenced in the `rconnectx-v2` source code. **No real secret values are included.**

---

## 1. Backend Environment Variables (`rconnectx-v2/backend/.env`)

Loaded via Pydantic `BaseSettings` in `backend/app/config/settings.py` (case-sensitive). `DATABASE_URL` is also read directly via `os.environ.get` in `backend/app/diagnostics/database_temp.py`.

### Application & Server
| Variable | Required | Default | Purpose |
|---|---|---|---|
| `APP_NAME` | No | `Nexus API` (legacy default) | FastAPI application title |
| `DEBUG` | No | `false` | Enables SQL echo, localhost CORS regex, verbose errors, local upload fallback |
| `VERSION` | No | `1.0.0` | API version string |
| `API_PREFIX` | No | `/api` | Base URL prefix for API routers |
| `FRONTEND_URL` | **Yes (Prod)** | — | Used for password reset links, email verification links, and OAuth redirects |
| `CORS_ORIGINS` | **Yes (Prod)** | localhost + `rconnectx.com` | Comma-separated allowed CORS origins |

### Database
| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | Placeholder local URI | Async PostgreSQL connection string (`postgresql+asyncpg://...`) |

### Authentication & JWT
| Variable | Required | Default | Purpose |
|---|---|---|---|
| `SECRET_KEY` | **Yes (Prod)** | ⚠️ Placeholder default | Signing key for JWTs (`python -c "import secrets; print(secrets.token_urlsafe(32))"`) |
| `ALGORITHM` | No | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `30` (`60` in `.env.example`) | Access token TTL in minutes |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | `7` | Refresh token TTL in days |

### OAuth Providers
| Variable | Required | Purpose |
|---|---|---|
| `GOOGLE_CLIENT_ID` | For Google Sign-In | Must match frontend `NEXT_PUBLIC_GOOGLE_CLIENT_ID` |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth client secret |
| `GOOGLE_REFRESH_TOKEN` | Optional | Google OAuth refresh token (settings field) |
| `GITHUB_CLIENT_ID` | For GitHub OAuth | GitHub OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | For GitHub OAuth | GitHub OAuth App client secret |
| `GITHUB_REDIRECT_URI` | For GitHub OAuth | Callback URL (e.g., `https://www.rconnectx.com/github/callback`) |

### Email (Resend)
| Variable | Required | Purpose |
|---|---|---|
| `RESEND_API_KEY` | For Email | Resend API key (emails silently no-op returning `False` if unset) |
| `FROM_EMAIL` | For Email | Verified sender address in Resend |

### Media Storage (Cloudinary)
| Variable | Required | Default | Purpose |
|---|---|---|---|
| `CLOUDINARY_CLOUD_NAME` | **Yes (Prod)** | `""` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | **Yes (Prod)** | `""` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | **Yes (Prod)** | `""` | Cloudinary API secret |
| `CLOUDINARY_FOLDER` | No | `rconnectx` | Folder prefix for uploaded assets |

### Web Push (VAPID)
| Variable | Required | Default | Purpose |
|---|---|---|---|
| `VAPID_PUBLIC_KEY` | For Push | ⚠️ Hardcoded default exists | Public VAPID key returned by `/api/notifications/push-config` |
| `VAPID_PRIVATE_KEY` | For Push | `""` | Private VAPID key (single-line PEM with `\n` escapes on Render) |
| `VAPID_CLAIMS_EMAIL` | For Push | `mailto:admin@rconnectx.com` | Contact claim for Web Push |

### AI, News & External APIs
| Variable | Required | Used By | Purpose |
|---|---|---|---|
| `OPENROUTER_API_KEY` | For AI features | `ai_bot.py`, `question_generator.py`, `career/llm_service.py` | OpenRouter LLM API key |
| `OPENAI_API_KEY` | Optional | Settings only / future | OpenAI key (not actively called) |
| `GEMINI_API_KEY` | Optional | Settings only / future | Gemini key (not actively called) |
| `GNEWS_API_KEY` | For GNews | `services/news_service.py` | GNews article aggregation |
| `DEVTO_API_KEY` | Optional | `services/news_service.py`, `career/devto_service.py` | Optional higher rate limit for Dev.to |
| `NEWS_API_KEY` | Optional (Unmounted) | `career/news_service.py` | NewsAPI.org key |

### Career Hub & Caching (Optional / Unmounted Services)
| Variable | Required | Used By | Purpose |
|---|---|---|---|
| `REDIS_URL` | Optional | `app/cache/redis_cache.py` | Async Redis cache (falls back to in-memory dict if unset) |
| `GITHUB_TOKEN` | Optional | `career/github_service.py` | Higher GitHub API rate limits |
| `YOUTUBE_API_KEY` | Optional | `career/youtube_service.py` | YouTube Data API v3 |
| `REDDIT_CLIENT_ID` | Optional | `career/reddit_service.py` | Reddit OAuth client ID |
| `REDDIT_CLIENT_SECRET` | Optional | `career/reddit_service.py` | Reddit OAuth client secret |
| `STACKEXCHANGE_KEY` | Optional | `career/stackexchange_service.py` | Stack Exchange API quota key |
| `JUDGE0_API_KEY` | Optional | `career/judge0_service.py` | Judge0 via RapidAPI |
| `JUDGE0_API_URL` | Optional | `career/judge0_service.py` | Judge0 API base URL |

### Unused Duplicate Config (`backend/app/core/config.py`)
These variables appear only in the **dead/unused** `app/core/config.py` and have no effect at runtime:
- `BACKEND_CORS_ORIGINS`, `OPENROUTER_API_URL`, `WEBSOCKET_URL`.

---

## 2. Frontend Environment Variables (`rconnectx-v2/frontend/.env.local`)

| Variable | Scope | Required | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Client (build-time) | **Yes** | Backend API base URL including `/api` (e.g., `https://api.rconnectx.com/api`) |
| `NEXT_PUBLIC_APP_URL` | Client (build-time) | **Yes** | Deployed frontend origin (used for referrals & Google Calendar OAuth redirect) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Client (build-time) | For Google Sign-In | Google OAuth Web Client ID *(missing from `frontend/.env.production`)* |
| `NEXT_PUBLIC_GNEWS_API_KEY` | Client (build-time) | No (Avoid in prod) | Direct browser call to `gnews.io` on feed page; exposes key publicly if set |
| `GOOGLE_CLIENT_ID` | Server only | For `/api/sessions` Meet | Google OAuth client ID used by Next.js route handler |
| `GOOGLE_CLIENT_SECRET` | Server only | For `/api/sessions` Meet | Google OAuth client secret |
| `GOOGLE_REFRESH_TOKEN` | Server only | For `/api/sessions` Meet | OAuth refresh token for Google Calendar API |
| `GOOGLE_ACCESS_TOKEN` | Server only | For `/api/sessions` Meet | Optional OAuth access token |
| `GOOGLE_REDIRECT_URI` | Server only | For `/api/sessions` Meet | OAuth redirect URI |
| `NODE_ENV` | Runtime | Auto | Standard Node/Next.js mode (`development` / `production`) |

> **Audit Warning**: `frontend/.env.local.example` currently contains a non-placeholder Google OAuth client ID value. Replace it with a placeholder during cleanup. `frontend/.env.production` is tracked in Git and contains only `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_APP_URL` (no secrets).

---

## 3. Safe Placeholder Template

A combined safe placeholder file has been created at `rconnectx-v2/.env.example`. Existing `backend/.env.example` and `frontend/.env.local.example` were left untouched to preserve repository state.
