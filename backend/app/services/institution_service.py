"""Institution bootstrap service for signup workflow."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.school import AcademicYear, InstitutionRole, ROLE_OWNER, School
from app.models.user import User


def _current_academic_year_label(now: datetime | None = None) -> str:
    current = now or datetime.utcnow()
    return f"{current.year}-{str(current.year + 1)[-2:]}"


async def create_institution_for_user(
    db: AsyncSession,
    user: User,
    *,
    name: str,
    address: str = "",
    description: str = "",
) -> School:
    normalized_name = name.strip()
    if not normalized_name:
        raise ValueError("Institution name is required")

    existing_school = await db.execute(
        select(School).where(School.admin_id == user.id, School.is_active.is_(True))
    )
    if existing_school.scalar_one_or_none():
        raise ValueError("You already manage an institution")

    duplicate = await db.execute(
        select(School).where(School.name.ilike(normalized_name), School.is_active.is_(True))
    )
    if duplicate.scalar_one_or_none():
        raise ValueError("An institution with this name already exists")

    school = School(
        id=uuid.uuid4(),
        name=normalized_name,
        description=description.strip(),
        address=address.strip(),
        admin_id=user.id,
        created_by=user.id,
        verification_status="pending",
        created_at=datetime.utcnow(),
    )
    db.add(school)
    await db.flush()

    db.add(
        InstitutionRole(
            id=uuid.uuid4(),
            school_id=school.id,
            user_id=user.id,
            role=ROLE_OWNER,
            created_at=datetime.utcnow(),
        )
    )
    db.add(
        AcademicYear(
            id=uuid.uuid4(),
            school_id=school.id,
            name=_current_academic_year_label(),
            is_current=True,
            is_archived=False,
            created_at=datetime.utcnow(),
        )
    )

    return school
