"""Centralized School ERP permission service."""

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.school import (
    Classroom,
    ClassroomMember,
    InstitutionRole,
    ROLE_ACADEMIC_COORDINATOR,
    ROLE_ADMIN,
    ROLE_OWNER,
    School,
    TeacherMembership,
    CLASSROOM_STATUS_ACTIVE,
)
from app.models.user import User
from app.services.school_queries import school_active, teacher_membership_active

MEMBERSHIP_REQUESTED = "requested"
MEMBERSHIP_APPROVED = "approved"
MEMBERSHIP_REJECTED = "rejected"

MANAGEMENT_ROLES = {ROLE_OWNER, ROLE_ADMIN}
VIEW_ROLES = {ROLE_OWNER, ROLE_ADMIN, ROLE_ACADEMIC_COORDINATOR}


async def get_school(db: AsyncSession, school_id: UUID, *, include_inactive: bool = False) -> School | None:
    stmt = select(School).where(School.id == school_id)
    if not include_inactive:
        stmt = stmt.where(school_active())
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def get_institution_role(
    db: AsyncSession, school_id: UUID, user_id: UUID
) -> InstitutionRole | None:
    result = await db.execute(
        select(InstitutionRole).where(
            InstitutionRole.school_id == school_id,
            InstitutionRole.user_id == user_id,
            InstitutionRole.is_active.is_(True),
        )
    )
    return result.scalar_one_or_none()


async def is_owner(db: AsyncSession, school_id: UUID, user_id: UUID) -> bool:
    school = await get_school(db, school_id)
    if school and school.admin_id == user_id:
        return True
    role = await get_institution_role(db, school_id, user_id)
    return bool(role and role.role == ROLE_OWNER)


async def is_admin(db: AsyncSession, school_id: UUID, user_id: UUID) -> bool:
    if await is_owner(db, school_id, user_id):
        return True
    role = await get_institution_role(db, school_id, user_id)
    return bool(role and role.role == ROLE_ADMIN)


async def is_coordinator(db: AsyncSession, school_id: UUID, user_id: UUID) -> bool:
    role = await get_institution_role(db, school_id, user_id)
    return bool(role and role.role == ROLE_ACADEMIC_COORDINATOR)


async def is_school_admin(db: AsyncSession, school_id: UUID, user_id: UUID) -> bool:
    """Backward-compatible institution admin check (owner or admin role, or legacy admin_id)."""
    return await is_admin(db, school_id, user_id)


async def can_manage_institution(db: AsyncSession, school_id: UUID, user_id: UUID) -> bool:
    return await is_admin(db, school_id, user_id)


async def can_view_institution_analytics(db: AsyncSession, school_id: UUID, user_id: UUID) -> bool:
    if await is_admin(db, school_id, user_id):
        return True
    return await is_coordinator(db, school_id, user_id)


async def get_teacher_membership(
    db: AsyncSession, school_id: UUID, user_id: UUID, *, include_inactive: bool = False
) -> TeacherMembership | None:
    stmt = select(TeacherMembership).where(
        TeacherMembership.school_id == school_id,
        TeacherMembership.user_id == user_id,
    )
    if not include_inactive:
        stmt = stmt.where(teacher_membership_active())
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def is_approved_teacher(db: AsyncSession, school_id: UUID, user_id: UUID) -> bool:
    membership = await get_teacher_membership(db, school_id, user_id)
    return bool(membership and membership.status == MEMBERSHIP_APPROVED)


async def is_classroom_owner(classroom: Classroom, user_id: UUID) -> bool:
    return classroom.teacher_id == user_id


async def is_student_in_classroom(db: AsyncSession, classroom_id: UUID, user_id: UUID) -> bool:
    result = await db.execute(
        select(ClassroomMember).where(
            ClassroomMember.classroom_id == classroom_id,
            ClassroomMember.student_id == user_id,
        )
    )
    return result.scalar_one_or_none() is not None


async def is_student(db: AsyncSession, user_id: UUID) -> bool:
    result = await db.execute(
        select(ClassroomMember.id).where(ClassroomMember.student_id == user_id).limit(1)
    )
    return result.scalar_one_or_none() is not None


def is_institution_verified(school: School) -> bool:
    return (school.verification_status or "").lower() in ("approved", "verified")


async def require_institution_verified(school: School) -> None:
    if not is_institution_verified(school):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Institution verification is pending. Super Admin must approve your institution first.",
        )


async def can_create_classroom(db: AsyncSession, school: School, user: User) -> bool:
    if not is_institution_verified(school):
        return False
    if await can_manage_institution(db, school.id, user.id):
        return True
    return await is_approved_teacher(db, school.id, user.id)


async def require_school_admin(db: AsyncSession, school_id: UUID, user: User) -> School:
    school = await get_school(db, school_id)
    if not school:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="School not found")
    if not await can_manage_institution(db, school_id, user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Institution admin only")
    return school


async def require_owner(db: AsyncSession, school_id: UUID, user: User) -> School:
    school = await get_school(db, school_id)
    if not school:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="School not found")
    if not await is_owner(db, school_id, user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Institution owner only")
    return school


async def require_approved_teacher_or_admin(
    db: AsyncSession, school_id: UUID, user: User
) -> School:
    school = await get_school(db, school_id)
    if not school:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="School not found")
    if await can_manage_institution(db, school_id, user.id):
        return school
    if await is_approved_teacher(db, school_id, user.id):
        return school
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Approved teacher or institution admin required",
    )


async def get_classroom(
    db: AsyncSession, classroom_id: UUID, *, include_archived: bool = True
) -> Classroom | None:
    stmt = select(Classroom).where(Classroom.id == classroom_id, Classroom.is_active.is_(True))
    if not include_archived:
        stmt = stmt.where(Classroom.status == CLASSROOM_STATUS_ACTIVE)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def can_manage_classroom(
    db: AsyncSession, classroom: Classroom, user: User, *, admin_override: bool = True
) -> bool:
    if classroom.teacher_id == user.id:
        return True
    if admin_override and await can_manage_institution(db, classroom.school_id, user.id):
        return True
    return False


async def require_classroom_manager(
    db: AsyncSession, classroom: Classroom, user: User, *, admin_override: bool = True
) -> None:
    if not await can_manage_classroom(db, classroom, user, admin_override=admin_override):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the classroom owner or institution admin may perform this action",
        )


async def require_operational_classroom(classroom: Classroom) -> None:
    if classroom.status != CLASSROOM_STATUS_ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Classroom is archived and cannot accept new activity",
        )
