from app.models.user import User, UserRole
from app.schemas.user import UserPublic, UserResponse

VALID_PUBLIC_ROLES = {
    "founder",
    "developer",
    "mentor",
    "student",
    "executive",
    "investor",
    "institution",
}


def _safe_role_value(user: User) -> str:
    raw = user.role.value if hasattr(user.role, "value") else str(user.role)
    return raw if raw in VALID_PUBLIC_ROLES else "developer"


def to_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        bio=user.bio,
        skills=user.skills or [],
        avatar=user.profile_image,
        role=_safe_role_value(user),
        platform_role=getattr(user, "platform_role", None) or "USER",
        is_verified=bool(getattr(user, "is_verified", False)),
        last_active_at=getattr(user, "last_active_at", None),
        current_streak=int(getattr(user, "login_streak_current", 0) or 0),
        longest_streak=int(getattr(user, "login_streak_longest", 0) or 0),
        last_active_date=getattr(user, "last_active_date", None),
        streak_started_at=getattr(user, "streak_started_at", None),
        github_username=user.github_username,
        country=user.country,
        city=getattr(user, "city", None),
        state=getattr(user, "state", None),
        college=user.college,
        company=user.company,
        role_details=user.role_details,
    )


def to_user_public(user: User, include_email: bool = False) -> UserPublic:
    return UserPublic(
        id=user.id,
        name=user.name,
        email=user.email if include_email else None,
        bio=user.bio,
        skills=user.skills or [],
        avatar=user.profile_image,
        role=_safe_role_value(user),
        is_verified=bool(getattr(user, "is_verified", False)),
        github_username=user.github_username,
        created_at=user.created_at,
        country=user.country,
        city=getattr(user, "city", None),
        state=getattr(user, "state", None),
        college=user.college,
        company=user.company,
        role_details=user.role_details,
        is_online=bool(getattr(user, "is_online", False)),
        last_seen_at=getattr(user, "last_seen_at", None),
    )
