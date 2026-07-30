"""Career Intelligence Hub access control."""

from typing import Annotated

from fastapi import Depends, HTTPException, status

from app.dependencies.auth import get_current_user
from app.models.user import User, UserRole

CAREER_ALLOWED_ROLES = {
    UserRole.student,
    UserRole.developer,
    UserRole.executive,
}


async def require_career_access(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    role = current_user.role
    if isinstance(role, str):
        try:
            role = UserRole(role)
        except ValueError:
            role = None
    if role not in CAREER_ALLOWED_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Career Intelligence Hub is not available for your account role.",
        )
    return current_user


CareerUser = Annotated[User, Depends(require_career_access)]
