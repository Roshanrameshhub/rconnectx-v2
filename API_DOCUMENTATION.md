# RConnectX – API Documentation

Complete inventory of REST API endpoints, WebSocket endpoints, and Next.js Route Handlers verified directly from the source code of `rconnectx-v2`.

- **Backend Base URL**: `http://localhost:8000/api` (dev) / `https://api.rconnectx.com/api` (prod)
- **Interactive OpenAPI Docs**: `/docs` (Swagger UI) and `/redoc` (ReDoc)
- **Auth Scheme**: `Authorization: Bearer <access_token>` (JWT `type="access"`). Optional auth endpoints accept unauthenticated requests.

> **Legend**: `Public` = no auth required · `Opt` = optional auth · `Auth` = valid access JWT · `Admin` = `platform_role == "SUPER_ADMIN"` · `⚠️` = security or bug finding.

---

## 1. Root & System Endpoints

| Method | Path | Auth | Source | Description |
|---|---|---|---|---|
| `GET` | `/` | Public | `app/main.py` | API status & docs metadata |
| `GET` | `/health` | Public | `app/main.py` | Health check (`{"status": "healthy"}`) |
| `GET` | `/uploads/{filename}` | Public | `app/routes/files.py` | Serves local uploads (regex + path traversal validated) |
| `GET` | `/debug/database` | Public ⚠️ | `app/routes/debug_database_temp.py` | TEMP diagnostic — exposes DB host, name, masked URL, cwd, `.env` status |
| `GET` | `/debug/users-count` | Public ⚠️ | `app/routes/debug_database_temp.py` | TEMP diagnostic — exposes total user count |

---

## 2. Authentication (`/api/auth`)
Source: `app/routes/auth.py`

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/signup` | Public | Register account, generate referral code, send verification email |
| `POST` | `/api/auth/login` | Public | Verify bcrypt password & email verification, return access + refresh JWTs |
| `POST` | `/api/auth/refresh` | Public | Exchange refresh JWT for new access + refresh tokens |
| `POST` | `/api/auth/forgot-password` | Public | Generate 1h reset token and email link via Resend |
| `POST` | `/api/auth/reset-password` | Public | Validate reset token and update password |
| `GET` | `/api/auth/verify-email` | Public | Verify account email via token query parameter |
| `POST` | `/api/auth/resend-verification` | Public | Resend verification email |
| `POST` | `/api/auth/logout` | Auth | Stateless logout (no-op; no server-side token blocklist) |
| `POST` | `/api/auth/google` | Public | Verify Google `id_token`, login/create user (`role=developer`) |

---

## 3. Users, Dashboard, Search & Topics

### Users (`/api/users`) — `app/routes/users.py`
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/users/me` | Auth | Current authenticated user profile |
| `GET` | `/api/users/streak` | Auth | Current user login streak & milestones |
| `GET` | `/api/users/presence` | Auth | Presence statuses |
| `GET` | `/api/users/recommendations` | Auth | Recommended users (⚠️ exposes `email` field) |
| `GET` | `/api/users/directory` | Auth | Filterable user directory |
| `GET` | `/api/users/search` | Public | Search users |
| `GET` | `/api/users/{user_id}` | Public | Public user profile |
| `GET` | `/api/users/{user_id}/stats` | Public | User statistics |
| `GET` | `/api/users/{user_id}/posts` | Public | Posts authored by user |
| `GET` | `/api/users/{user_id}/activity` | Public | User activity feed |
| `GET` | `/api/users/{user_id}/mutual-connections` | Auth | Mutual connections with target user |
| `PATCH` | `/api/users/{user_id}` | Auth | Update user profile |
| `POST` | `/api/users/{user_id}/follow` | Auth | Follow user |
| `DELETE` | `/api/users/{user_id}/follow` | Auth | Unfollow user |

### Dashboard (`/api/dashboard`) — `app/routes/dashboard.py`
- `GET /api/dashboard` (Auth) — aggregated dashboard overview
- `POST /api/dashboard/announcements/{announcement_id}/view` (Auth)
- `POST /api/dashboard/announcements/{announcement_id}/click` (Auth)
- `POST /api/dashboard/announcements/{announcement_id}/dismiss` (Auth)

### Search & Topics
- `GET /api/search` (Public) — `app/routes/search.py`
- `GET /api/topics/{slug}` (Public) — `app/routes/topics.py`

---

## 4. Social Feed, Engagement & Networking

### Posts (`/api/posts`) — `app/routes/posts.py`
- `GET /api/posts` (Opt) — ranked feed (`my_posts` sorts chronologically)
- `GET /api/posts/{post_id}` (Opt)
- `POST /api/posts` (Auth) — create post / opportunity / poll
- `POST /api/posts/{post_id}/like` (Auth)
- `POST /api/posts/{post_id}/poll-vote` (Auth)
- `PATCH /api/posts/{post_id}` (Auth)
- `DELETE /api/posts/{post_id}` (Auth)
- `POST /api/posts/{post_id}/comments` (Auth)

### Comments (`/api/comments`) — `app/routes/comments.py`
- `GET /api/comments/posts/{post_id}` (Public)
- `POST /api/comments/{comment_id}/replies` (Auth)
- `GET /api/comments/{comment_id}/replies` (Public)
- `PUT /api/comments/{comment_id}` (Auth)
- `DELETE /api/comments/{comment_id}` (Auth)

### Reactions (`/api/reactions`) — `app/routes/reactions.py`
- `GET /api/reactions/posts/{post_id}` (Public)
- `POST /api/reactions/posts/{post_id}` / `DELETE /api/reactions/posts/{post_id}` (Auth)
- `POST /api/reactions/comments/{comment_id}` / `DELETE /api/reactions/comments/{comment_id}` (Auth)
- `POST /api/reactions/messages/{message_id}` / `DELETE /api/reactions/messages/{message_id}` (Auth)

### Bookmarks & Reposts (`/api/bookmarks`) — `app/routes/bookmarks.py`
- `GET /api/bookmarks`, `POST /api/bookmarks`, `DELETE /api/bookmarks/{post_id}` (Auth)
- `GET /api/bookmarks/reposts/{post_id}` (Public)
- `POST /api/bookmarks/reposts`, `PATCH /api/bookmarks/reposts/{repost_id}`, `DELETE /api/bookmarks/reposts/{repost_id}` (Auth)

### Connections (`/api/connections`) — `app/routes/connections.py` (All Auth)
- `GET /api/connections`, `GET /api/connections/received`, `GET /api/connections/sent`, `GET /api/connections/status/{user_id}`
- `POST /api/connections/request/{user_id}`, `POST /api/connections/accept/{request_id}`, `POST /api/connections/reject/{request_id}`
- `DELETE /api/connections/request/{request_id}`, `DELETE /api/connections/{connection_id}`

---

## 5. Messaging, Notifications & Meetings

### Conversations & Messages (`app/routes/conversations.py`, All Auth)
- `GET /api/conversations`, `POST /api/conversations`
- `GET /api/conversations/{conversation_id}`, `DELETE /api/conversations/{conversation_id}`
- `GET /api/conversations/{conversation_id}/messages`, `POST /api/conversations/{conversation_id}/messages`

### Notifications & Web Push (`/api/notifications`) — `app/routes/notifications.py` (All Auth)
- `GET /api/notifications`, `PATCH /api/notifications/{notification_id}/read`, `PATCH /api/notifications/read-all`
- `POST /api/notifications/push-token`, `DELETE /api/notifications/push-token`, `GET /api/notifications/push-config`

### Meetings (`/api/meetings`) — `app/routes/meetings.py` (All Auth)
- `POST /api/meetings/create`, `POST /api/meetings`, `GET /api/meetings`, `GET /api/meetings/`
- `PATCH /api/meetings/{meeting_id}/{accept|decline|cancel|reschedule|notes}`
> Note: `app/api/meetings.py` (including `GET /debug`) exists in the repo but is **not mounted**.

---

## 6. Communities, Teams, Workspaces & Startups

### Communities (`/api/communities`) — `app/routes/communities.py`
- `GET /api/communities`, `GET /api/communities/{community_id}` (Opt)
- `POST /api/communities`, `POST /api/communities/{community_id}/join`, `POST /api/communities/{community_id}/leave` (Auth)
- Discussions: `GET/POST /api/communities/{community_id}/discussions`, `GET/PATCH/DELETE /api/communities/discussions/{discussion_id}`, `POST .../like`, `POST .../share` (Auth)
- Discussion comments: `GET/POST /api/communities/discussions/{discussion_id}/comments`, `GET/POST /api/communities/discussion-comments/{comment_id}/replies`, `PATCH/DELETE /api/communities/discussion-comments/{comment_id}` (Auth)

### Teams (`/api/teams`) — `app/routes/teams.py`
- `GET /api/teams/{team_id}`, `GET /api/teams/{team_id}/channels` (Public)
- `GET /api/teams`, `POST /api/teams`, `POST /api/teams/{team_id}/invite`, `POST /api/teams/{team_id}/channels` (Auth)

### Workspaces (`app/routes/workspaces.py`, All Auth)
- `GET/POST /api/workspaces`, `GET /api/workspaces/{workspace_id}`, `POST /api/workspaces/{workspace_id}/files`
- `GET/POST /api/tasks`, `PATCH/DELETE /api/tasks/{task_id}`
- `GET/POST /api/milestones`

### Startups (`/api/startups`) — `app/routes/startups.py`
- `GET /api/startups`, `GET /api/startups/{startup_id}`, `GET /api/startups/{startup_id}/positions` (Public)
- `POST /api/startups`, `PATCH /api/startups/{startup_id}`, `POST /api/startups/{startup_id}/positions`, `DELETE /api/startups/positions/{position_id}` (Auth)

---

## 7. Institutions & School ERP

### Institutions (`/api/institutions`) — `app/api/institution.py` (All Auth)
- `POST /api/institutions/register`, `GET /api/institutions/my-institution`, `PATCH /api/institutions/my-institution`, `GET /api/institutions/verification-status`

### School Dashboard (`/api/schools/dashboard`) — `app/api/school_dashboard.py` (Auth)
- `GET /api/schools/dashboard/overview`

### Schools Core (`/api/schools`) — `app/api/schools.py` (All Auth)
- Context: `GET /my-schools`, `GET /search`, `GET /me/context`, `GET /my-teacher-schools`, `GET /my-teaching-classrooms`, `GET /my-classrooms`, `GET /my-classrooms/homework`
- School & Teachers: `POST /create`, `GET /{school_id}`, `POST /{school_id}/teachers/request`, `GET /{school_id}/teachers/requests`, `GET /{school_id}/teachers`, `POST /{school_id}/teachers/{user_id}/approve`, `POST /{school_id}/teachers/{user_id}/reject`, `DELETE /{school_id}/teachers/{user_id}`
- Classrooms: `GET /{school_id}/classrooms`, `POST /{school_id}/classrooms/create`, `GET /classrooms/{classroom_id}`, `POST /classroom/join`
- Homework & Tracking: `GET /{school_id}/homework`, `POST /homework/create`, `GET /homework/{homework_id}`, `GET /{school_id}/students/tracking`, `POST /homework/{homework_id}/track`, `GET /homework/{homework_id}/views`
- Classroom Comms: `GET/POST /classrooms/{classroom_id}/announcements`, `GET/POST /classrooms/{classroom_id}/assignments`

### School ERP Extensions (`/api/schools`) — `app/api/school_erp.py` (All Auth)
- Notifications: `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/mark-all-read`, `POST /notifications/{notification_id}/read`
- Audit/Activity/Search: `GET /{school_id}/audit-logs`, `GET /{school_id}/activity`, `GET /{school_id}/search`, `POST /{school_id}/restore/{entity}/{entity_id}`
- Classroom lifecycle: `POST /classrooms/{classroom_id}/{transfer|archive|restore}`
- Academics: `GET/POST /{school_id}/academic-years`, `POST /{school_id}/academic-years/{year_id}/archive`, `GET/POST /{school_id}/subjects`, `POST /classrooms/{classroom_id}/subjects`
- Governance: `GET/POST /{school_id}/roles`, `POST /{school_id}/transfer-ownership`
- Analytics: `GET /{school_id}/analytics/institution`, `GET /analytics/teacher`, `GET /analytics/student`

### School Submissions (`/api/schools`) — `app/api/school_submissions.py` (All Auth)
- Submit: `POST /homework/{homework_id}/submit`, `POST /assignments/{assignment_id}/submit`
- Student lists: `GET /my-submissions/homework`, `GET /my-submissions/assignments`, `GET /my-classrooms/assignments`
- Teacher lists/grading: `GET /homework/{homework_id}/submissions`, `GET /assignments/{assignment_id}/submissions`, `POST /homework/submissions/{submission_id}/grade`, `POST /assignments/submissions/{submission_id}/grade`, `GET /teacher/pending-grading`

### School AI (`/api/schools/ai`) — `app/api/schools_ai.py` (All Auth)
- `POST /api/schools/ai/generate-questions`
- `POST /api/schools/ai/homework/{homework_id}/questions`
- `POST /api/schools/ai/classroom/{classroom_id}/generate-questions`

---

## 8. Tools, Integrations, Uploads & Moderation

### AI Tools (`/api/ai`) — `app/api/ai.py` (All Auth)
- `POST /api/ai/homework-help` (OpenRouter LLM)
- `POST /api/ai/dictionary/define` (DictionaryAPI + Datamuse)

### Bug Tracker (`/api/bugs`) — `app/api/bugs.py` (All Auth)
- `POST /create`, `GET /`, `GET /my-bugs`, `GET /assigned-to-me`, `GET /{bug_id}`
- `PATCH /{bug_id}/update`, `POST /{bug_id}/{assign|resolve|verify}`

### GitHub (`/api/github`) — `app/routes/github.py`
- Public: `GET /oauth/init`, `GET /repos/{owner}/{repo}`, `GET /trending`, `GET /suggested-contributors`
- Opt: `GET /profile`, `GET /repos`, `GET /contributions`, `GET /activity`, `GET /languages`
- Auth: `POST /oauth/callback`, `DELETE /disconnect`, `GET /status`, `POST /repos/{owner}/{repo}/assistant`

### News (`/api/news`) — `app/routes/news.py`
- Public: `GET /trending`, `/ai`, `/startups`, `/technology`, `/funding`, `/cybersecurity`, `/cloud`, `/saas`, `/devto`, `/trending-topics`, `/search`, `/articles/{article_id}`, `/articles/{article_id}/likes`, `/articles/{article_id}/comments`, `/{category}`
- Auth: `GET /recommendations`, `GET /bookmarks`, `POST/DELETE /articles/{article_id}/like`, `POST /articles/{article_id}/comments`, `POST/DELETE /articles/{article_id}/bookmark`

### Uploads (`/api/upload`) — `app/routes/upload.py`
- `POST /api/upload/images` (⚠️ **No Auth**, max 5MB, validates magic bytes)
- `POST /api/upload/files` (⚠️ **No Auth**, max 15MB, validates magic bytes)

### Verification, Referrals & Reports
- Verification (`app/routes/verification.py`, All Auth): `GET /api/verification/me`, `POST /api/verification`, `GET /api/verification/document`
- Referrals (`app/api/referrals.py`, All Auth): `GET /my-code`, `POST /apply`, `GET /my-stats`, `GET /my-referrals`, `GET /has-code`, `GET /admin/all-referrals` (Admin ⚠️ duplicate `User` join bug), `GET /admin/analytics` (Admin)
- Referrals duplicate (`app/routes/referrals.py`, Auth): `GET /api/referrals/me`
- Reports (`app/routes/reports.py`, Auth): `POST /api/reports`

---

## 9. Super Admin Console (`/api/admin`)
Source: `app/routes/admin.py` — **All 39 endpoints require `SUPER_ADMIN`**.

- Overview & Analytics: `GET /overview`, `GET /analytics`, `GET /audit-logs`, `GET /settings`, `GET /streaks`, `GET /referrals`
- Users: `GET /users`, `GET /users/{user_id}`, `DELETE /users/{user_id}`, `POST /users/{user_id}/{suspend|ban|warn|reactivate}`
- Announcements & Broadcasts: `GET/POST /announcements`, `PATCH/DELETE /announcements/{announcement_id}`, `GET /broadcasts`, `POST /broadcast/{announcement|admin-post|notification}`
- Content & Pinned: `GET /content/posts`, `GET/POST /pinned`, `DELETE /pinned/{post_id}`
- Verification: `GET /verification`, `GET /verification/{request_id}/document`, `POST /verification/{request_id}/{approve|reject}`
- Schools: `GET /schools`, `PATCH /schools/{school_id}/{approve|reject}`
- Moderation Reports: `GET /reports`, `POST /reports/action`, `POST /reports/{report_id}/resolve`
- Sessions: `GET/POST /sessions`, `PATCH/DELETE /sessions/{session_id}`

---

## 10. WebSocket Endpoints
Source: `app/websocket/routes.py`

| Protocol | Path | Query Params | Description |
|---|---|---|---|
| `WS` | `/api/ws/presence` | `token` (JWT) | Real-time presence updates, `heartbeat`/`heartbeat_ack`, `going_offline` (⚠️ double `accept()` bug) |
| `WS` | `/api/ws` | `token` (JWT), `conversation_id` (optional UUID) | Messaging & read receipts (⚠️ double `accept()` bug) |

> `app/websocket/meeting_ws.py` (`WS /ws/meeting/{meeting_id}`) is **unmounted and broken**.

---

## 11. Next.js Route Handlers (Frontend Server)
Located in `rconnectx-v2/frontend/app/api/`. **All are unauthenticated and backed by ephemeral in-memory `globalThis` stores.**

| Method | Path | Source | Notes |
|---|---|---|---|
| `GET`, `POST` | `/api/collaboration` | `app/api/collaboration/route.ts` | In-memory bug/issue collaboration store ⚠️ |
| `GET`, `PATCH` | `/api/collaboration/[id]` | `app/api/collaboration/[id]/route.ts` | Claim issue on in-memory store ⚠️ |
| `GET`, `POST`, `PATCH` | `/api/sessions` | `app/api/sessions/route.ts` | In-memory session store + Google Calendar/Meet (`hangoutMeeting` typo bug ⚠️) |
| `GET` | `/api/debug-sessions` | `app/api/debug-sessions/route.ts` | Unauthenticated diagnostic checking Google env vars & Meet dry-run ⚠️ |
