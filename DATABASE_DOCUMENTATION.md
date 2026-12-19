# RConnectX – Database Documentation

This document summarizes the PostgreSQL database schema defined via SQLAlchemy 2.0 async models (`rconnectx-v2/backend/app/models/`) and Alembic migrations (`rconnectx-v2/backend/alembic/versions/`).

- **Engine**: PostgreSQL (`asyncpg` driver) — hosted on **Supabase** in production.
- **ORM**: SQLAlchemy `2.0.36` async (`AsyncSessionLocal`, `expire_on_commit=False`).
- **Base / Session**: `app/database.py` (re-exported from `app/db/base.py`).

---

## 1. Core Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ posts : authors
    users ||--o{ comments : writes
    users ||--o{ connections : requests_or_receives
    users ||--o{ follows : follows
    users ||--o{ messages : sends
    users ||--o{ notifications : receives
    users ||--o{ push_tokens : registers
    users ||--o{ verification_requests : submits
    users ||--o{ user_daily_logins : logs
    users ||--o{ referrals : refers
    users ||--o{ bugs : reports_or_assigned
    users ||--o{ schools : owns_or_administers
    users ||--o{ teacher_memberships : requests
    users ||--o{ classroom_members : enrolls

    posts ||--o{ comments : has
    posts ||--o{ post_likes : receives
    posts ||--o{ poll_votes : records
    posts ||--o{ bookmarks : saved_in
    posts ||--o{ reposts : shared_as

    communities ||--o{ community_discussions : contains
    community_discussions ||--o{ discussion_comments : has
    community_discussions ||--o{ discussion_likes : receives

    conversations ||--o{ messages : contains
    startups ||--o{ startup_positions : lists
    teams ||--o{ team_channels : has
    workspaces ||--o{ tasks : tracks
    workspaces ||--o{ milestones : tracks

    schools ||--o{ institution_roles : grants
    schools ||--o{ academic_years : defines
    schools ||--o{ subjects : defines
    schools ||--o{ teacher_memberships : approves
    schools ||--o{ classrooms : hosts
    classrooms ||--o{ classroom_members : enrolls
    classrooms ||--o{ homework : assigns
    classrooms ||--o{ classroom_assignments : assigns
    homework ||--o{ homework_submissions : collects
    classroom_assignments ||--o{ assignment_submissions : collects
```

---

## 2. Tables by Domain

### Identity, Auth & Platform (`user.py`, `platform.py`, `streak.py`, `push_token.py`, `referral.py`)
| Table | Key Columns & Notes |
|---|---|
| `users` | 40 columns: profile details, `role` (`UserRole`), `platform_role` (`PlatformRole`), OAuth IDs/tokens (`github_access_token`, Google), plaintext `email_verification_token` & `password_reset_token`, streaks, referral fields (`referred_by_id`, `referral_count`), location (`city`, `state`), `role_details` JSON, moderation flags (`is_banned`, `is_suspended`). |
| `user_daily_logins` | Tracks unique UTC login dates per user for streak calculation. |
| `push_tokens` | Stores Web Push `subscription_json` and `subscription_version` (purged on VAPID rotation). |
| `referrals` | Referral relationship tracking (`ReferralStatus` enum). |

### Social Feed & Engagement (`post.py`, `comment.py`, `reaction.py`, `bookmark.py`)
| Table | Key Columns & Notes |
|---|---|
| `posts` | 25 columns: `post_type` (`PostType`), `image_url`, `media`, `opportunity_details`, `poll_details`, pin/official/broadcast metadata. |
| `post_likes` | User likes on posts. |
| `poll_votes` | User votes on post polls. |
| `comments` | Post comments with self-referencing `parent_comment_id` for nesting. |
| `post_reactions`, `comment_reactions`, `message_reactions` | Emoji/type reactions (`ReactionType` enum). |
| `bookmarks` | Saved posts per user. |
| `reposts` | Repost references to original posts. |

### Networking, Messaging & Meetings (`connection.py`, `follow.py`, `message.py`, `notification.py`, `meeting.py`)
| Table | Key Columns & Notes |
|---|---|
| `connections` | Bidirectional connection requests (`ConnectionStatus` enum). |
| `follows` | Unidirectional follower relationships. |
| `conversations` | Direct/group conversation threads. |
| `messages` | Messages with `attachments` and `attachment_meta`. |
| `notifications` | In-app notifications (optional FK to `admin_broadcasts`). |
| `meetings` | 20 columns: includes both `organizer_id`/`invitee_id` and legacy `host_id`/`speaker_id`, plus both `meet_link` and `meeting_link`. (`MeetingStatus` enum.) |
| `meeting_participants` | Participant join table. |
| `qna` | Meeting Q&A items. |

### Communities, Teams, Workspaces & Startups
| Table | Model File | Notes |
|---|---|---|
| `communities`, `community_discussions`, `discussion_likes`, `discussion_comments` | `community.py` | Threaded discussions with self-referencing `parent_comment_id`. |
| `teams`, `team_channels` | `team.py` | Team structures and channels. |
| `workspaces`, `tasks`, `milestones`, `file_attachments` | `workspace.py` | Uses `TaskStatus` and `TaskPriority` enums. |
| `startups`, `startup_positions` | `startup.py` | Startup showcase and open positions. |

### News & Bugs (`news_bookmark.py`, `news_interaction.py`, `bug.py`)
| Table | Notes |
|---|---|
| `news_bookmarks`, `news_likes`, `news_comments` | User interactions with external news articles. |
| `bugs` | 26 columns; FKs `reported_by`, `assigned_to`, `verified_by` → `users`. Enums: `BugStatus`, `BugPriority`, `BugSeverity`, `BugCategory`. |

### Super Admin & Moderation (`admin_console.py`, `broadcast.py`)
| Table | Notes |
|---|---|
| `admin_broadcasts` | Broadcast records linked to announcements, posts, and notifications. |
| `admin_announcements` | Platform announcements (`AnnouncementAudience` enum, FK `admin_broadcasts`). |
| `announcement_dismissals` | Per-user dismissal tracking. |
| `verification_requests` | Identity verification requests + DB-stored document data (`VerificationStatus` enum). |
| `content_reports` | User moderation reports (`ReportStatus`, `ReportType`, `ReportReason` enums). |
| `admin_audit_logs` | Audit trail for admin actions. |

### Multi-Tenant School ERP (`school.py`)
17 tables supporting institutions, classrooms, academics, and tracking:
- `schools` (includes institution verification fields & legacy `admin_id`)
- `institution_roles` (`OWNER`, `ADMIN`, `ACADEMIC_COORDINATOR`)
- `academic_years`, `subjects`
- `teacher_memberships` (`requested`/`approved`/`rejected`, `role`, `is_active`, `deleted_at`)
- `classrooms`, `classroom_transfer_logs`, `classroom_members`, `classroom_attendance`
- `homework`, `homework_views`, `homework_submissions`
- `classroom_announcements`, `classroom_assignments`, `assignment_submissions`
- `school_audit_logs`, `school_notifications`

### Career Hub (Unmounted) (`career.py`)
5 tables exist in models (`career_profiles`, `career_challenges`, `career_challenge_submissions`, `career_resume_analyses`, `career_daily_progress`; enum `ChallengeDifficulty`), though no FastAPI router is currently mounted to expose them.

---

## 3. Alembic Migration History

Located in `rconnectx-v2/backend/alembic/versions/` (18 files; numbering skips `018` only—revision chain from `002` to `019` is continuous):

| File | Revision ID | `down_revision` | Purpose |
|---|---|---|---|
| `001_initial.py` | `001` | `None` ⚠️ | Initial schema |
| `002_workspace_connections.py` | `002` | `None` ⚠️ | Workspace & connection enhancements (**second root**) |
| `003_phase19_advanced_features.py` | `003_phase19_advanced_features` | `'002'` | Phase 19 engagement & messaging |
| `004_super_admin_platform.py` | `004_super_admin_platform` | `'003_phase19_advanced_features'` | `platform_role`, admin console, pinned posts |
| `005_verification_document_storage.py` | `005_verification_document_storage` | `'004_super_admin_platform'` | DB-stored verification docs for Render persistence |
| `006_user_referral_fields.py` | `006_user_referral_fields` | `'005_verification_document_storage'` | `referred_by_id`, `referral_count` |
| `007_content_promotion_announcements.py` | `007_content_promotion` | `'006_user_referral_fields'` | Content promotion & advanced announcements |
| `008_opportunity_posts.py` | `008_opportunity_posts` | `'007_content_promotion'` | Opportunity post fields |
| `009_posttype_opportunity.py` | `009_posttype_opportunity` | `'008_opportunity_posts'` | Add `opportunity` to PostgreSQL `posttype` enum |
| `010_user_location_fields.py` | `010_user_location_fields` | `'009_posttype_opportunity'` | Add `city` and `state` to `users` |
| `011_poll_system.py` | `011_poll_system` | `'010_user_location_fields'` | `poll_details` and `poll_votes` |
| `012_moderation_reports.py` | `012_moderation_reports` | `'011_poll_system'` | Extended moderation & reporting |
| `013_email_verification.py` | `013_email_verification` | `'012_moderation_reports'` | Mandatory email verification columns |
| `014_school_teacher_membership.py` | `014_school_teacher_membership` | `'013_email_verification'` | Multi-teacher membership & homework metadata |
| `015_school_erp.py` | `015_school_erp` | `'014_school_teacher_membership'` | Soft delete, roles, academic years, subjects, audit, notifications |
| `016_institution_verification.py` | `016_institution_verification` | `'015_school_erp'` | Institution verification fields on `schools` |
| `017_teacher_membership_role.py` | `017_teacher_membership_role` | `'016_institution_verification'` | `role`, `is_active`, `deleted_at` on `teacher_memberships` |
| `019_post_image_url_length.py` | `019_post_image_url_length` | `'017_teacher_membership_role'` | Widen `posts.image_url` for long CDN URLs |

### Important Migration Notes
- **Multiple roots**: Both `001_initial.py` and `002_workspace_connections.py` declare `down_revision = None`. Running `alembic upgrade head` on a brand-new database will fail unless resolved or targeted by revision.
- **Runtime DDL patches**: `app/database.py` runs `Base.metadata.create_all` plus `_apply_schema_patches` and `_patch_school_erp_schema` raw SQL statements on **every** application startup. This masks drift between Alembic migrations and the live database schema.
- **Legacy helper**: `backend/fix_alembic.py` hardcodes `UPDATE alembic_version SET version_num = '015_school_erp'`, and `backend/scripts/add_password_reset_columns.sql` is a standalone SQL patch snippet. Do not run these blindly in production.
- **Connection note**: Because `app/database.py` uses `asyncpg`, verify Supabase connection pooler compatibility (transaction mode vs session mode / prepared statements) when migrating or scaling.
