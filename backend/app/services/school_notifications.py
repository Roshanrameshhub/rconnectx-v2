"""School-scoped in-app notifications (ERP module)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.school import SchoolNotification

TYPE_TEACHER_APPROVED = "teacher_request_approved"
TYPE_TEACHER_REJECTED = "teacher_request_rejected"
TYPE_TEACHER_REMOVED = "teacher_removed"
TYPE_HOMEWORK_POSTED = "homework_posted"
TYPE_ASSIGNMENT_CREATED = "assignment_created"
TYPE_ATTENDANCE_PUBLISHED = "attendance_published"
TYPE_ANNOUNCEMENT_CREATED = "announcement_created"


async def notify_user(
    db: AsyncSession,
    *,
    user_id: UUID,
    school_id: UUID,
    notification_type: str,
    title: str,
    message: str,
    metadata: dict[str, Any] | None = None,
) -> None:
    db.add(
        SchoolNotification(
            id=uuid.uuid4(),
            user_id=user_id,
            school_id=school_id,
            notification_type=notification_type,
            title=title,
            message=message,
            notification_metadata=metadata or {},
            is_read=False,
            created_at=datetime.utcnow(),
        )
    )


async def unread_count(db: AsyncSession, user_id: UUID) -> int:
    result = await db.execute(
        select(func.count())
        .select_from(SchoolNotification)
        .where(SchoolNotification.user_id == user_id, SchoolNotification.is_read.is_(False))
    )
    return result.scalar() or 0


async def list_notifications(
    db: AsyncSession, user_id: UUID, *, page: int = 1, limit: int = 20
) -> tuple[list[SchoolNotification], int]:
    base = select(SchoolNotification).where(SchoolNotification.user_id == user_id)
    total = (
        await db.execute(
            select(func.count()).select_from(SchoolNotification).where(
                SchoolNotification.user_id == user_id
            )
        )
    ).scalar() or 0
    offset = max(0, (page - 1) * limit)
    rows = await db.execute(base.order_by(SchoolNotification.created_at.desc()).offset(offset).limit(limit))
    return list(rows.scalars().all()), total


async def mark_all_read(db: AsyncSession, user_id: UUID) -> int:
    result = await db.execute(
        update(SchoolNotification)
        .where(SchoolNotification.user_id == user_id, SchoolNotification.is_read.is_(False))
        .values(is_read=True)
        .returning(SchoolNotification.id)
    )
    return len(result.all())


async def mark_read(db: AsyncSession, user_id: UUID, notification_id: UUID) -> bool:
    row = await db.get(SchoolNotification, notification_id)
    if not row or row.user_id != user_id:
        return False
    row.is_read = True
    return True
