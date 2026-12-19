# RConnectX – Pre-Handover Security Audit Report

**Project**: RConnectX (`rconnectx-v2`)  
**Receiving Organization**: Rakshan Earth and Space Tech (REST)  
**Audit Date**: 2026-12-19  
**Audit Scope**: All handover documentation, Markdown/TXT/JSON/INI/env/example configuration files, Git-tracked sensitive file inventory, and targeted source-file default/credential checks.

> **Redaction Notice**: No actual secret values, passwords, tokens, API keys, client IDs, or personal email addresses are reproduced in this report.

---

## 1. Files Inspected

**26 documentation, manifest, and configuration files** were scanned:
- **Root handover docs (10)**: `README.md`, `ARCHITECTURE.md`, `API_DOCUMENTATION.md`, `DATABASE_DOCUMENTATION.md`, `DEPLOYMENT_GUIDE.md`, `ENVIRONMENT_VARIABLES.md`, `IP_HANDOVER_INVENTORY.md`, `THIRD_PARTY_NOTICES.md`, `TECHNICAL_HANDOVER_CHECKLIST.md`, `.env.example`
- **Backend docs & configs (9)**: `backend/.env.example`, `backend/README.md`, `backend/alembic.ini`, `backend/alembic/env.py`, `backend/package.json`, `backend/pytest.ini`, `backend/requirements.txt`, `backend/requirements_no_asyncpg.txt`, `backend/runtime.txt`
- **Frontend docs & configs (7)**: `frontend/.env.local.example`, `frontend/.env.production`, `frontend/README.md`, `frontend/components.json`, `frontend/next-env.d.ts`, `frontend/package.json`, `frontend/tsconfig.json`

**Targeted Git & source checks**:
- Full `git ls-files` inventory (`538` tracked files) and `git log --all --full-history` check for `.env*`, `*secret*`, `*.pem`, `*.key`, `*credential*`.
- Targeted credential/default checks on `backend/app/config/settings.py`, `backend/app/core/config.py`, `backend/create_admin.py`, `backend/scripts/promote_super_admin.py`, and `backend/scripts/check_counts2.py`.

---

## 2. Secrets & Sensitive Information Discovered (Redacted)

### A. Confirmed Exposures

| Severity | Type | File Path & Line | Details (Redacted) | Classification |
|---|---|---|---|---|
| **CRITICAL** | Hardcoded admin password | `backend/create_admin.py:7` | Non-placeholder `ADMIN_PASSWORD` literal (`len=17`) committed to Git | Confirmed exposure (source script — not modified per rules; **rotate immediately**) |
| **HIGH** | Personal email addresses in script | `backend/create_admin.py:10`, `backend/create_admin.py:25` | Personal `gmail.com` addresses hardcoded in admin utility script | Confirmed PII exposure (source script) |
| **MEDIUM** | Non-placeholder Google OAuth Client ID | `frontend/.env.local.example:8` | Populated `*.apps.googleusercontent.com` value (`len=72`) in example template | Public identifier (not a client secret), **redacted in this audit** |
| **LOW** | Personal email addresses in docs | `IP_HANDOVER_INVENTORY.md:60–63` | Author emails copied from Git log (`citchennai.net`, `gmail.com`, `users.noreply.github.com`) | Unnecessary PII in docs, **redacted in this audit** |
| **LOW** | Non-placeholder VAPID public key default | `backend/app/config/settings.py:79` | Hardcoded `VAPID_PUBLIC_KEY` default (`len=130`) | Public key (not private key), should be env-driven |
| **LOW** | Local Windows filesystem path | `backend/scripts/check_counts2.py:2` | Contains developer's local Windows user path | Developer PII / non-portable path |

### B. Verified Safe Placeholders (Not Real Credentials)
All entries below were confirmed to be safe placeholders or generic role addresses:
- `.env.example` (lines 18, 20, 26, 29, 32, 33, 42, 70): placeholder DB URL, keys, and `yourdomain.com` emails.
- `backend/.env.example` (lines 2, 3, 6, 17, 19, 25, 26, 29, 52): placeholder DB URL, keys, and generic `rconnectx.com` / `yourdomain.com` emails.
- `backend/alembic.ini`: placeholder `driver://user:pass@localhost/dbname`.
- `backend/app/config/settings.py` (lines 24, 37) and `backend/app/core/config.py` (line 9): placeholder defaults (note: still a **runtime risk** if production fails to override `SECRET_KEY`).
- `backend/scripts/promote_super_admin.py:4`: placeholder `email.com` example.

### C. Clean Checks (None Found in Documentation)
Zero real matches were found in any documentation or config file for:
- OpenAI / OpenRouter keys (`sk-*`)
- Resend API keys (`re_*`)
- GitHub tokens (`ghp_*`, `github_pat_*`)
- Google API keys (`AIza*`)
- AWS access keys (`AKIA*`)
- Supabase service-role / JWT tokens (`eyJ*.*.*`)
- Private key blocks (`-----BEGIN ... PRIVATE KEY-----`)
- Cloudinary URLs with embedded secrets (`cloudinary://...`)
- Live database URLs with real usernames/passwords
- Redis / SMTP credentials

---

## 3. Git-Tracked Sensitive / Non-Ideal Files

From `git ls-files` (`538` total tracked files):

| File Path | Size | Finding |
|---|---:|---|
| `frontend/.env.production` | 96 B | Contains **only** `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_APP_URL` (public URLs, **no secrets**). |
| `frontend/.env.local.example` | 556 B | Contained non-placeholder `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (now replaced with placeholder). |
| `backend/.env.example` | 1.9 KB | Safe placeholders only. |
| `backend/uploads/*` (13 files) | 21 B – 1.2 MB | Legacy uploaded test files (5 `.png`, 5 `.pdf`, 2 `.jpg`, 1 `.docx`) tracked in Git. Review for any accidental PII before sharing. |
| `frontend/tsconfig.tsbuildinfo` | 476 KB | Generated TypeScript build cache (no secrets; should be gitignored). |
| `backend/package.json` | 51 B | Accidental Node `bcrypt` dependency (no secrets). |

**Git history check**: No `.env`, `.env.local`, `.pem`, `.key`, service-account JSON, or `*credential*` files were found anywhere in Git history—only `backend/.env.example`, `frontend/.env.local.example`, and `frontend/.env.production`.

---

## 4. Documentation Corrections Made

Per audit restrictions, **only documentation/example files** were edited; no application source code or Git history was touched:

1. **`frontend/.env.local.example` (line 8)**: Replaced the non-placeholder `NEXT_PUBLIC_GOOGLE_CLIENT_ID` value with `YOUR_GOOGLE_CLIENT_ID`.
2. **`IP_HANDOVER_INVENTORY.md` (lines 58–63)**: Redacted personal and institutional email addresses from the Git contribution summary table while retaining domain hints and commit counts for handover traceability.

---

## 5. Credentials & Access Requiring Rotation

| Priority | Item | Reason |
|---|---|---|
| **Immediate** | Production `SUPER_ADMIN` account password | `backend/create_admin.py:7` contains a hardcoded password literal committed in Git history. Rotate immediately and transfer account ownership to REST. |
| **Recommended** | `SECRET_KEY` (JWT signing key) | Standard handover rotation; invalidates prior sessions. Also eliminates reliance on placeholder defaults. |
| **Recommended** | `RESEND_API_KEY`, `CLOUDINARY_API_SECRET`, `OPENROUTER_API_KEY`, `GNEWS_API_KEY`, `GITHUB_CLIENT_SECRET`, `GOOGLE_CLIENT_SECRET` | Standard ownership transfer rotation (no leaks detected in docs, but transfer/rotate to REST-owned accounts). |
| **Optional** | `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Public key is hardcoded in `settings.py`; rotating purges existing Web Push subscriptions on startup. |

---

## 6. Remaining Security Risks (Out of Scope of Doc-Only Remediation)

1. **Application source script** `backend/create_admin.py` still holds the hardcoded `ADMIN_PASSWORD` and personal Gmail addresses in the working tree and Git history. Move credentials to environment variables/interactive prompt and rotate in production.
2. **Unauthenticated endpoints** (documented in [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)): `/api/upload/*`, `/debug/database`, `/debug/users-count`, `/api/debug-sessions`, `/api/sessions`, and `/api/collaboration`.
3. **Unconditional `DEBUG` logging** in `backend/app/main.py` and lack of rate limiting / security headers.
4. **Repository artifacts**: 13 tracked files in `backend/uploads/` have not been visually/content-audited for PII inside PDFs/images. Confirm before external transfer.
5. **No `LICENSE` file** and unresolved pre-existing "Nexus" branding references.
6. **Note on Git history**: Personal author emails remain in Git commit metadata (expected for Git repositories unless intentionally rewritten).

---

## 7. Final Handover Readiness Status

**Status: CONDITIONAL GO (Docs Safe; Source/Ops Actions Required)**

- **Documentation bundle**: **SAFE TO SHARE** — All handover Markdown files and `.env.example` templates are free of real secrets, credentials, and unnecessary personal emails.
- **Full Git repository**: **HOLD UNTIL**:
  1. The production `SUPER_ADMIN` password referenced in `backend/create_admin.py` is rotated and `create_admin.py` is scrubbed in a reviewed PR (or accepted with written awareness by REST).
  2. The 13 tracked files in `backend/uploads/` are confirmed free of sensitive/personal content.
  3. Unauthenticated debug/upload endpoints are disabled or protected post-transfer.
